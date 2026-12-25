import { and, eq, lt } from 'drizzle-orm';
import { db } from '../../db/index';
import { reports } from '../../db/schema';
import { DomainError } from '../../errors';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { canClaim, type Actor, type ReportStatus } from './state';

const HOUR_MS = 60 * 60 * 1000;

/**
 * Claim eksklusif laporan VALID (PRD §2.2, §2.4 poin 6) — race-safe lewat
 * conditional update `WHERE status = 'valid'`.
 * Menolak: laporan sendiri, laporan yang sudah diklaim, duplikat non-utama.
 */
export async function claimReport(
	actor: Actor,
	reportId: number
): Promise<{ reportId: number; claimedExpiresAt: Date }> {
	const timeoutHours = await getConfig('claim_timeout_hours');
	const now = new Date();

	return db.transaction(async (tx) => {
		const [report] = await tx.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

		if (report.relationType === 'duplicate' && report.duplicateOfId != null) {
			throw new DomainError(
				'duplicate_not_claimable',
				'Laporan duplikat non-utama tidak bisa diklaim.',
				409
			);
		}

		const guard = canClaim({
			report: {
				status: report.status as ReportStatus,
				reporterId: report.reporterId,
				claimedBy: report.claimedBy
			},
			actor
		});
		if (!guard.ok) throw new DomainError(guard.code, guard.message, 409);

		const claimedExpiresAt = new Date(now.getTime() + timeoutHours * HOUR_MS);
		const updated = await tx
			.update(reports)
			.set({
				status: 'claimed',
				claimedBy: actor.id,
				claimedAt: now,
				claimedExpiresAt,
				updatedAt: now
			})
			.where(and(eq(reports.id, reportId), eq(reports.status, 'valid')))
			.returning({ id: reports.id });

		if (updated.length === 0) {
			// kalah race dengan claim lain
			throw new DomainError('already_claimed', 'Laporan sudah diklaim orang lain. Cari laporan lain.', 409);
		}

		await writeAudit(tx, {
			actorId: actor.id,
			action: 'CLAIM_REPORT',
			entity: 'report',
			entityId: String(reportId),
			before: { status: report.status },
			after: { status: 'claimed', claimedExpiresAt }
		});

		return { reportId, claimedExpiresAt };
	});
}

/**
 * Fungsi job: claim yang lewat `claimed_expires_at` kembali ke `VALID`.
 * Penjadwalan cron menyusul di Fase 7; bisa dipanggil manual sekarang.
 */
export async function releaseExpiredClaims(now: Date = new Date()): Promise<number> {
	const updated = await db
		.update(reports)
		.set({
			status: 'valid',
			claimedBy: null,
			claimedAt: null,
			claimedExpiresAt: null,
			updatedAt: now
		})
		.where(and(eq(reports.status, 'claimed'), lt(reports.claimedExpiresAt, now)))
		.returning({ id: reports.id });
	return updated.length;
}
