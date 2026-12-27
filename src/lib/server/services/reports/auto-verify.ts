import { and, eq, isNull, ne } from 'drizzle-orm';
import { db } from '../../db/index';
import {
	pointLedger,
	reportPhotos,
	reports,
	users,
	verifications
} from '../../db/schema';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { distanceMeters } from '../geo/distance';
import { clampReputation, cleanerPoints } from '../points/calc';
import { createPending, releaseCleanerPartialForReport } from '../points/ledger';

const HOUR_MS = 60 * 60 * 1000;

export interface AutoVerifySummary {
	checked: number;
	verified: number;
	skipped: number;
}

interface AutoVerifyConfig {
	autoVerifyHours: number;
	minReputation: number;
	ratio: number;
	reputationDeltaClean: number;
	photoRadiusM: number;
	maxSpanHours: number;
	cleanerPoints: {
		point_cleaner_ringan: number;
		point_cleaner_sedang: number;
		point_cleaner_berat: number;
	};
}

/**
 * Auto-verify bersyarat (PRD §2.2, §2.4 poin 12):
 * laporan `overdue_verification` yang lewat `auto_verify_hours` dievaluasi; bila SEMUA syarat
 * terpenuhi → `verified_clean` + `auto_verified = true`:
 * - `auto_verify_enabled` aktif;
 * - foto before pembersih & after ada, in-app (tercatat server), semua dalam radius laporan;
 * - selisih waktu before→after wajar (≤ `auto_verify_max_span_hours`);
 * - reputasi pembersih ≥ `auto_verify_min_reputation`;
 * - tidak ada `REJECTED_AFTER` pada laporan;
 * - punya bracket final/kandidat dan bukan `needs_manual_bracket` tanpa bracket final.
 *
 * Poin pelapor cair penuh, poin pembersih cair `auto_verify_point_ratio` (70%),
 * sisanya tetap pending menunggu sampling admin. Tidak ada poin verifikator (tanpa manusia).
 */
export async function evaluateAutoVerifications(now: Date = new Date()): Promise<AutoVerifySummary> {
	const enabled = await getConfig('auto_verify_enabled');
	if (!enabled) return { checked: 0, verified: 0, skipped: 0 };

	const [
		autoVerifyHours,
		minReputation,
		ratio,
		reputationDeltaClean,
		photoRadiusM,
		maxSpanHours,
		ringan,
		sedang,
		berat
	] = await Promise.all([
		getConfig('auto_verify_hours'),
		getConfig('auto_verify_min_reputation'),
		getConfig('auto_verify_point_ratio'),
		getConfig('reputation_delta_clean'),
		getConfig('photo_radius_m'),
		getConfig('auto_verify_max_span_hours'),
		getConfig('point_cleaner_ringan'),
		getConfig('point_cleaner_sedang'),
		getConfig('point_cleaner_berat')
	]);

	const cfg: AutoVerifyConfig = {
		autoVerifyHours: Number(autoVerifyHours),
		minReputation: Number(minReputation),
		ratio: Number(ratio),
		reputationDeltaClean: Number(reputationDeltaClean),
		photoRadiusM: Number(photoRadiusM),
		maxSpanHours: Number(maxSpanHours),
		cleanerPoints: {
			point_cleaner_ringan: ringan,
			point_cleaner_sedang: sedang,
			point_cleaner_berat: berat
		}
	};
	const cutoff = new Date(now.getTime() - cfg.autoVerifyHours * HOUR_MS);

	const candidates = await db
		.select()
		.from(reports)
		.where(eq(reports.status, 'overdue_verification'));

	let verified = 0;
	let skipped = 0;
	for (const report of candidates) {
		const base = report.overdueAt ?? report.cleanedAt;
		if (!base || base.getTime() > cutoff.getTime()) continue;
		const ok = await autoVerifyOne(report, cfg, now);
		if (ok) verified++;
		else skipped++;
	}
	return { checked: verified + skipped, verified, skipped };
}

type ReportRow = typeof reports.$inferSelect;

async function autoVerifyOne(
	report: ReportRow,
	cfg: AutoVerifyConfig,
	now: Date
): Promise<boolean> {
	if (!report.claimedBy || !report.cleanedAt) return false;
	const cleanedAt = report.cleanedAt;
	// needs_manual_bracket tanpa bracket final = tidak boleh auto-verify (PRD §3)
	if (report.needsManualBracket && !report.bracketFinal && !report.bracketCleaner) return false;

	const finalBracket = report.bracketFinal ?? report.bracketCleaner ?? report.bracketAi;
	if (!finalBracket) return false;

	// --- foto syarat bukti ---
	const photos = await db
		.select()
		.from(reportPhotos)
		.where(
			and(
				eq(reportPhotos.reportId, report.id),
				ne(reportPhotos.stage, 'before_reporter'),
				isNull(reportPhotos.voidedAt)
			)
		);
	const before = photos.filter((p) => p.stage === 'before_cleaner');
	const after = photos.filter((p) => p.stage === 'after');
	if (before.length === 0 || after.length === 0) return false;
	if (photos.some((p) => p.isHidden)) return false;

	const reportPoint = { lat: report.lat, lng: report.lng };
	for (const p of [...before, ...after]) {
		if (p.lat == null || p.lng == null) return false;
		if (distanceMeters({ lat: p.lat, lng: p.lng }, reportPoint) > cfg.photoRadiusM) return false;
	}

	const minBefore = Math.min(...before.map((p) => p.capturedAt.getTime()));
	const maxAfter = Math.max(...after.map((p) => p.capturedAt.getTime()));
	const spanMs = maxAfter - minBefore;
	if (spanMs <= 0 || spanMs > cfg.maxSpanHours * HOUR_MS) return false;

	// --- reputasi pembersih ---
	const [cleaner] = await db
		.select({ id: users.id, reputation: users.reputation })
		.from(users)
		.where(eq(users.id, report.claimedBy))
		.limit(1);
	if (!cleaner || cleaner.reputation < cfg.minReputation) return false;

	// --- tidak ada REJECTED_AFTER pada percobaan aktif (setelah cleanedAt terbaru) ---
	// Penolakan dari percobaan lama (sebelum rework) tidak memblokir auto-verify percobaan baru.
	const rejectionRows = await db
		.select({ createdAt: verifications.createdAt })
		.from(verifications)
		.where(and(eq(verifications.reportId, report.id), eq(verifications.result, 'rejected_after')));
	if (rejectionRows.some((v) => v.createdAt.getTime() > cleanedAt.getTime())) return false;
	const previousRejections = rejectionRows.length;

	const totalPoints = cleanerPoints(finalBracket, cfg.cleanerPoints);

	return db.transaction(async (tx) => {
		// conditional update mencegah race dengan verifikator manusia
		const updated = await tx
			.update(reports)
			.set({
				status: 'verified_clean',
				autoVerified: true,
				verifiedAt: now,
				verifiedBy: null,
				bracketFinal: finalBracket,
				updatedAt: now
			})
			.where(and(eq(reports.id, report.id), eq(reports.status, 'overdue_verification')))
			.returning({ id: reports.id });
		if (updated.length === 0) return false;

		// verifications.verifier_id non-null → pakai pembersih + flag autoVerified (tanpa verifikator manusia)
		await tx.insert(verifications).values({
			reportId: report.id,
			verifierId: report.claimedBy!,
			result: 'clean',
			bracketFinal: finalBracket,
			autoVerified: true,
			note: 'Auto-verify sistem: semua syarat terpenuhi (tanpa verifikator manusia)'
		});

		// sesuaikan poin pending pembersih dengan bracket final
		const cleanerRows = await tx
			.select({ id: pointLedger.id })
			.from(pointLedger)
			.where(
				and(
					eq(pointLedger.reportId, report.id),
					eq(pointLedger.role, 'cleaner'),
					eq(pointLedger.state, 'pending')
				)
			);
		if (cleanerRows.length > 0) {
			await tx
				.update(pointLedger)
				.set({ points: totalPoints })
				.where(
					and(
						eq(pointLedger.reportId, report.id),
						eq(pointLedger.role, 'cleaner'),
						eq(pointLedger.state, 'pending')
					)
				);
		} else {
			await createPending(tx, {
				userId: report.claimedBy!,
				reportId: report.id,
				role: 'cleaner',
				points: totalPoints,
				reason: 'poin pembersih (auto-verify)'
			});
		}

		// poin non-pembersih (pelapor) cair penuh; pembersih hanya sebagian (ratio)
		await tx
			.update(pointLedger)
			.set({ state: 'available', resolvedAt: now })
			.where(
				and(
					eq(pointLedger.reportId, report.id),
					eq(pointLedger.state, 'pending'),
					ne(pointLedger.role, 'cleaner')
				)
			);
		await releaseCleanerPartialForReport(tx, report.id, cfg.ratio);

		// reputasi pelapor naik (laporan mencapai verified_clean)
		const [reporter] = await tx
			.select({ id: users.id, reputation: users.reputation })
			.from(users)
			.where(eq(users.id, report.reporterId))
			.limit(1);
		if (reporter) {
			await tx
				.update(users)
				.set({
					reputation: clampReputation(reporter.reputation, cfg.reputationDeltaClean),
					updatedAt: now
				})
				.where(eq(users.id, reporter.id));
		}

		await writeAudit(tx, {
			actorId: null,
			action: 'AUTO_VERIFY_DECISION',
			entity: 'report',
			entityId: String(report.id),
			before: { status: 'overdue_verification', bracketFinal: report.bracketFinal },
			after: {
				status: 'verified_clean',
				autoVerified: true,
				bracketFinal: finalBracket,
				pointRatio: cfg.ratio,
				cleanerPoints: totalPoints,
				previousRejections,
				conditions: {
					cleanerReputation: cleaner.reputation,
					minReputation: cfg.minReputation,
					beforePhotos: before.length,
					afterPhotos: after.length,
					photoRadiusM: cfg.photoRadiusM,
					spanHours: Math.round((spanMs / HOUR_MS) * 100) / 100,
					maxSpanHours: cfg.maxSpanHours
				},
				note: 'sisa poin pembersih pending menunggu sampling admin'
			}
		});

		return true;
	});
}
