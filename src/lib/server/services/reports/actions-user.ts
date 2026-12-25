import { and, eq, inArray } from 'drizzle-orm';
import { db } from '../../db/index';
import { reports } from '../../db/schema';
import { DomainError } from '../../errors';
import { getConfig } from '../config';
import { distanceMeters } from '../geo/distance';
import { canClaim, type Actor, type ReportStatus } from './state';
import { claimReport } from './claim';
import { verifyReport } from './verify';
import { explainUserVerifyEligibility } from './verify-eligibility';

export { explainUserVerifyEligibility };

/**
 * Klaim laporan dari sisi user (01-role-user §6): delegasi ke `claimReport` (race-safe)
 * + guard tambahan laporan milik sendiri. Mengembalikan batas waktu claim.
 */
export async function claimReportAsUser(
	actor: Actor,
	reportId: number
): Promise<{ reportId: number; claimedExpiresAt: Date }> {
	const [report] = await db
		.select({
			status: reports.status,
			reporterId: reports.reporterId,
			claimedBy: reports.claimedBy
		})
		.from(reports)
		.where(eq(reports.id, reportId))
		.limit(1);
	if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

	const guard = canClaim({
		report: {
			status: report.status as ReportStatus,
			reporterId: report.reporterId,
			claimedBy: report.claimedBy
		},
		actor
	});
	if (!guard.ok) throw new DomainError(guard.code, guard.message, 409);

	return claimReport(actor, reportId);
}

export interface UserVerifyInput {
	result: 'clean' | 'rejected_after';
	bracketFinal?: 'ringan' | 'sedang' | 'berat' | null;
	note?: string;
	/** GPS check-in saat membuka aksi verifikasi (wajib untuk user biasa). */
	checkin: { lat: number; lng: number };
}


/**
 * Verifikasi oleh user (PRD §2.2, 01-role-user §7).
 * Check-in GPS wajib: jarak check-in ≤ `verifier_checkin_radius_m`, jarak ≤ `verifier_max_distance_m`,
 * reputasi ≥ `verifier_min_reputation`, bukan pelapor/pembersih — guard ada di `verifyReport` (`canVerify`).
 */
export async function verifyReportAsUser(
	actor: Actor,
	reportId: number,
	input: UserVerifyInput
): Promise<{ status: ReportStatus; result: 'clean' | 'rejected_after' }> {
	const [checkinRadius, maxDistance, minReputation] = await Promise.all([
		getConfig('verifier_checkin_radius_m'),
		getConfig('verifier_max_distance_m'),
		getConfig('verifier_min_reputation')
	]);

	const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
	if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

	if (
		report.claimedBy === actor.id &&
		report.reporterId !== actor.id
	) {
		throw new DomainError(
			'self_verify_forbidden',
			'Pembersih tidak boleh memverifikasi laporannya sendiri.',
			403
		);
	}

	const distanceM = distanceMeters(input.checkin, { lat: report.lat, lng: report.lng });
	const eligibility = explainUserVerifyEligibility({
		report: {
			status: report.status as ReportStatus,
			reporterId: report.reporterId,
			claimedBy: report.claimedBy
		},
		actor,
		distanceM,
		checkinConfig: { checkinRadiusM: checkinRadius, maxDistanceM: maxDistance, minReputation }
	});
	if (!eligibility.ok) throw new DomainError('not_eligible', eligibility.message, 403);

	const out = await verifyReport(actor, reportId, {
		result: input.result,
		bracketFinal: input.bracketFinal ?? null,
		note: input.note,
		coords: input.checkin,
		distanceM
	});
	return { status: out.status, result: out.result };
}

/** Tugas aktif user (claim milik sendiri) untuk profil / detail. */
export async function listMyClaimedTasks(userId: number) {
	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			claimedAt: reports.claimedAt,
			claimedExpiresAt: reports.claimedExpiresAt,
			lat: reports.lat,
			lng: reports.lng
		})
		.from(reports)
		.where(
			and(
				eq(reports.claimedBy, userId),
				inArray(reports.status, ['claimed', 'cleaned', 'overdue_verification'])
			)
		);
	return rows;
}

/** Claim yang kedaluwarsa dikembalikan sebelum user melihat daftar (fallback ringan tanpa cron). */
export async function releaseExpiredClaimsLite(userId: number): Promise<void> {
	const rows = await db
		.select({ id: reports.id, claimedExpiresAt: reports.claimedExpiresAt })
		.from(reports)
		.where(and(eq(reports.claimedBy, userId), eq(reports.status, 'claimed')));
	const now = Date.now();
	const expired = rows.filter((r) => r.claimedExpiresAt && r.claimedExpiresAt.getTime() < now);
	for (const r of expired) {
		await db
			.update(reports)
			.set({ status: 'valid', claimedBy: null, claimedAt: null, claimedExpiresAt: null, updatedAt: new Date() })
			.where(and(eq(reports.id, r.id), eq(reports.status, 'claimed')));
	}
}
