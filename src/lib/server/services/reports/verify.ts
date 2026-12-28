import { and, eq, inArray, isNull } from 'drizzle-orm';
import { db } from '../../db/index';
import { pointLedger, reportPhotos, reports, users, verifications } from '../../db/schema';
import { DomainError } from '../../errors';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { clampReputation, cleanerPoints, type Bracket } from '../points/calc';
import {
	createPending,
	releasePendingForReport,
	revokePendingForReport
} from '../points/ledger';
import { validateFinalBracket } from './bracket';
import { canVerify, assertTransition, type Actor, type ReportStatus } from './state';

export interface VerifyInput {
	result: 'clean' | 'rejected_after';
	bracketFinal?: Bracket | null;
	note?: string;
	/** GPS check-in verifikator user (wajib untuk user biasa; petugas bebas). */
	coords?: { lat: number; lng: number } | null;
	/** Jarak verifier ke titik laporan (meter) — dipakai guard verifikator user. */
	distanceM?: number | null;
}

export interface VerifyOutput {
	status: ReportStatus;
	result: VerifyInput['result'];
	selfVerify: boolean;
}

/**
 * Keputusan verifikasi hybrid (PRD §2.2): `VERIFIED_CLEAN` atau `REJECTED_AFTER`.
 *
 * Satu transaksi DB:
 * - `clean`: validasi bracket final + cap → update poin pembersih sesuai bracket final →
 *   insert verifications → status `verified_clean` → cairkan semua poin pending →
 *   poin verifikator → reputasi pelapor naik → audit `VERIFY_REPORT`.
 * - `rejected_after`: insert verifications → laporan kembali `valid` (kolom claim/cleaned
 *   dibersihkan, foto & riwayat verifikasi tetap) → poin pembersih di-revoke →
 *   reputasi pembersih turun → audit `VERIFY_REPORT`.
 *
 * Pengecualian petugas: petugas yang membersihkan boleh memverifikasi laporannya sendiri
 * (`selfVerify = true`), tetap tidak boleh bila ia pelapor (guard `canVerify`).
 */
export async function verifyReport(
	actor: Actor,
	reportId: number,
	input: VerifyInput
): Promise<VerifyOutput> {
	if (input.result !== 'clean' && input.result !== 'rejected_after') {
		throw new DomainError('invalid_result', 'Keputusan verifikasi tidak dikenal.', 400);
	}

	// Ambil config di luar transaksi (cache)
	const [
		checkinRadius,
		maxDistance,
		minReputation,
		reputationDeltaClean,
		reputationDeltaRejected,
		pointVerifier,
		bracketCapStep,
		cfgRingan,
		cfgSedang,
		cfgBerat
	] = await Promise.all([
		getConfig('verifier_checkin_radius_m'),
		getConfig('verifier_max_distance_m'),
		getConfig('verifier_min_reputation'),
		getConfig('reputation_delta_clean'),
		getConfig('reputation_delta_rejected_after'),
		getConfig('point_verifier'),
		getConfig('bracket_cap_step'),
		getConfig('point_cleaner_ringan'),
		getConfig('point_cleaner_sedang'),
		getConfig('point_cleaner_berat')
	]);

	const now = new Date();

	return db.transaction(async (tx) => {
		const [report] = await tx.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

		const guard = canVerify({
			report: {
				status: report.status as ReportStatus,
				reporterId: report.reporterId,
				claimedBy: report.claimedBy
			},
			verifier: actor,
			distanceM: input.distanceM ?? null,
			config: {
				verifier_checkin_radius_m: checkinRadius,
				verifier_max_distance_m: maxDistance,
				verifier_min_reputation: minReputation
			}
		});
		if (!guard.ok) throw new DomainError(guard.code, guard.message, 403);

		const selfVerify = guard.selfVerify;
		const note = input.note?.trim() || null;
		const coords = input.coords ?? null;

		if (input.result === 'clean') {
			const bracketCheck = validateFinalBracket({
				bracketAi: report.bracketAi,
				bracketCleaner: report.bracketCleaner,
				bracketFinal: input.bracketFinal ?? null,
				needsManualBracket: report.needsManualBracket,
				capStep: bracketCapStep
			});
			if (!bracketCheck.ok) throw new DomainError('invalid_bracket', bracketCheck.message, 422);

			const next = assertTransition(report.status as ReportStatus, 'verify_clean');
			const finalBracket = bracketCheck.bracket;
			const cleanerTotal = cleanerPoints(finalBracket, {
				point_cleaner_ringan: cfgRingan,
				point_cleaner_sedang: cfgSedang,
				point_cleaner_berat: cfgBerat
			});

			// Sesuaikan poin pending pembersih dengan bracket final
			const cleanerRows = await tx
				.select({ id: pointLedger.id })
				.from(pointLedger)
				.where(
					and(
						eq(pointLedger.reportId, reportId),
						eq(pointLedger.role, 'cleaner'),
						eq(pointLedger.state, 'pending')
					)
				);
			if (cleanerRows.length > 0) {
				await tx
					.update(pointLedger)
					.set({ points: cleanerTotal })
					.where(
						and(
							eq(pointLedger.reportId, reportId),
							eq(pointLedger.role, 'cleaner'),
							eq(pointLedger.state, 'pending')
						)
					);
			} else if (report.claimedBy) {
				// toleransi bila ledger pembersih belum tercatat
				await createPending(tx, {
					userId: report.claimedBy,
					reportId,
					role: 'cleaner',
					points: cleanerTotal,
					reason: 'poin pembersih (dibuat saat verifikasi)'
				});
			}

			await tx.insert(verifications).values({
				reportId,
				verifierId: actor.id,
				result: 'clean',
				bracketFinal: finalBracket,
				verifierLat: coords?.lat ?? null,
				verifierLng: coords?.lng ?? null,
				autoVerified: false,
				note
			});

			// Conditional update anti race: hanya satu verifikasi yang menang.
			// Kalah race → 0 row → throw di dalam transaksi me-rollback insert & ledger di atas.
			const updatedClean = await tx
				.update(reports)
				.set({
					status: next,
					verifiedBy: actor.id,
					verifiedAt: now,
					bracketFinal: finalBracket,
					updatedAt: now
				})
				.where(
					and(
						eq(reports.id, reportId),
						inArray(reports.status, ['cleaned', 'overdue_verification'])
					)
				)
				.returning({ id: reports.id });
			if (updatedClean.length === 0) {
				throw new DomainError(
					'already_verified',
					'Laporan sudah diverifikasi orang lain. Muat ulang halaman.',
					409
				);
			}

			// Poin verifikator tercatat terpisah di ledger (walau aktor sama dengan pembersih)
			await createPending(tx, {
				userId: actor.id,
				reportId,
				role: 'verifier',
				points: pointVerifier,
				reason: 'poin verifikator'
			});

			// Semua poin pending laporan cair (pelapor, pembersih, verifikator)
			await releasePendingForReport(tx, reportId);

			// Reputasi pelapor naik
			const [reporter] = await tx
				.select({ id: users.id, reputation: users.reputation })
				.from(users)
				.where(eq(users.id, report.reporterId))
				.limit(1);
			if (reporter) {
				await tx
					.update(users)
					.set({ reputation: clampReputation(reporter.reputation, reputationDeltaClean), updatedAt: now })
					.where(eq(users.id, reporter.id));
			}

			await writeAudit(tx, {
				actorId: actor.id,
				action: 'VERIFY_REPORT',
				entity: 'report',
				entityId: String(reportId),
				before: { status: report.status, bracketFinal: report.bracketFinal, claimedBy: report.claimedBy },
				after: {
					status: next,
					result: 'clean',
					bracketFinal: finalBracket,
					selfVerify,
					note
				}
			});

			return { status: next, result: 'clean', selfVerify };
		}

		// rejected_after
		const next = assertTransition(report.status as ReportStatus, 'verify_reject');
		await tx.insert(verifications).values({
			reportId,
			verifierId: actor.id,
			result: 'rejected_after',
			bracketFinal: input.bracketFinal ?? null,
			verifierLat: coords?.lat ?? null,
			verifierLng: coords?.lng ?? null,
			autoVerified: false,
			note
		});

		// Laporan kembali ke VALID; kolom claim/cleaned dibersihkan.
		// Bukti foto pembersih percobaan ini diarsipkan (voided_at) agar percobaan
		// berikutnya mulai dari nol; riwayat verifikasi & foto lama tetap tersimpan.
		// Conditional update anti race (sama seperti branch clean di atas).
		const updatedRejected = await tx
			.update(reports)
			.set({
				status: next,
				claimedBy: null,
				claimedAt: null,
				claimedExpiresAt: null,
				cleanedAt: null,
				overdueAt: null,
				verificationDueAt: null,
				bracketFinal: null,
				bracketCleaner: null,
				verifiedBy: null,
				verifiedAt: null,
				updatedAt: now
			})
			.where(
				and(
					eq(reports.id, reportId),
					inArray(reports.status, ['cleaned', 'overdue_verification'])
				)
			)
			.returning({ id: reports.id });
		if (updatedRejected.length === 0) {
			throw new DomainError(
				'already_verified',
				'Laporan sudah diverifikasi orang lain. Muat ulang halaman.',
				409
			);
		}

		const archived = await tx
			.update(reportPhotos)
			.set({ voidedAt: now })
			.where(
				and(
					eq(reportPhotos.reportId, reportId),
					inArray(reportPhotos.stage, ['before_cleaner', 'after']),
					isNull(reportPhotos.voidedAt)
				)
			)
			.returning({ id: reportPhotos.id });

		// Poin pending pembersih dibatalkan; poin pelapor tetap pending
		await revokePendingForReport(tx, reportId, { role: 'cleaner' });

		if (report.claimedBy) {
			const [cleaner] = await tx
				.select({ id: users.id, reputation: users.reputation })
				.from(users)
				.where(eq(users.id, report.claimedBy))
				.limit(1);
			if (cleaner) {
				await tx
					.update(users)
					.set({
						reputation: clampReputation(cleaner.reputation, reputationDeltaRejected),
						updatedAt: now
					})
					.where(eq(users.id, cleaner.id));
			}
		}

		await writeAudit(tx, {
			actorId: actor.id,
			action: 'VERIFY_REPORT',
			entity: 'report',
			entityId: String(reportId),
			before: { status: report.status, claimedBy: report.claimedBy },
			after: {
				status: next,
				result: 'rejected_after',
				selfVerify,
				note,
				archivedPhotos: archived.length
			}
		});

		return { status: next, result: 'rejected_after', selfVerify };
	});
}
