import { and, eq, inArray, lt } from 'drizzle-orm';
import { db } from '../../db/index';
import { reports, voucherCodes } from '../../db/schema';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { revokePendingForReport } from '../points/ledger';
import { isSlaOverdue } from './sla';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

/**
 * P8 — fungsi job untuk alur petugas (PRD §2.2, §4.4).
 * Semua menerima parameter `now` supaya mudah diuji dengan waktu simulasi.
 */

/**
 * Auto-approve triage setelah SLA (opsional, toggle `auto_approve_after_sla_enabled`):
 * laporan `reported` yang lewat `sla_deadline` (default `sla_triage_hours` = 12 jam) dan
 * **tidak** butuh bracket manual (`needs_manual_bracket = false`) otomatis menjadi `valid`
 * sehingga langsung bisa diklaim. Laporan AI-gagal (`needs_manual_bracket = true`) tetap
 * menunggu aksi manual petugas.
 */
export async function autoApproveOverdueTriage(now: Date = new Date()): Promise<number> {
	const enabled = await getConfig('auto_approve_after_sla_enabled');
	if (!enabled) return 0;

	const slaHours = Number(await getConfig('sla_triage_hours'));
	const rows = await db
		.select({
			id: reports.id,
			status: reports.status,
			createdAt: reports.createdAt,
			slaDeadline: reports.slaDeadline
		})
		.from(reports)
		.where(and(eq(reports.status, 'reported'), eq(reports.needsManualBracket, false)));

	let count = 0;
	for (const row of rows) {
		const overdue = isSlaOverdue(
			{
				status: 'reported',
				slaDeadline: row.slaDeadline,
				createdAt: row.createdAt
			},
			now,
			slaHours
		);
		if (!overdue) continue;

		await db.transaction(async (tx) => {
			const updated = await tx
				.update(reports)
				.set({
					status: 'valid',
					triagedBy: null,
					triagedAt: now,
					updatedAt: now
				})
				.where(
					and(
						eq(reports.id, row.id),
						eq(reports.status, 'reported'),
						eq(reports.needsManualBracket, false)
					)
				)
				.returning({ id: reports.id });
			if (updated.length === 0) return;

			await writeAudit(tx, {
				actorId: null,
				action: 'AUTO_TRIAGE_SLA',
				entity: 'report',
				entityId: String(row.id),
				before: {
					status: 'reported',
					slaDeadline: row.slaDeadline?.toISOString() ?? null
				},
				after: {
					status: 'valid',
					auto: true,
					reason: `lewat batas pemeriksaan (${slaHours} jam) tanpa triage petugas`
				}
			});
			count++;
		});
	}
	return count;
}

/**
 * `cleaned` yang melewati `verification_overdue_hours` (default 72 jam) →
 * `overdue_verification` + set `overdue_at`. Laporan masuk antrian prioritas petugas.
 */
export async function markOverdueReports(now: Date = new Date()): Promise<number> {
	const overdueHours = Number(await getConfig('verification_overdue_hours'));
	const cutoff = new Date(now.getTime() - overdueHours * HOUR_MS);

	const rows = await db
		.select({ id: reports.id, cleanedAt: reports.cleanedAt })
		.from(reports)
		.where(and(eq(reports.status, 'cleaned'), lt(reports.cleanedAt, cutoff)));

	let count = 0;
	for (const row of rows) {
		await db.transaction(async (tx) => {
			const updated = await tx
				.update(reports)
				.set({ status: 'overdue_verification', overdueAt: now, updatedAt: now })
				.where(and(eq(reports.id, row.id), eq(reports.status, 'cleaned')))
				.returning({ id: reports.id });
			if (updated.length === 0) return;
			await writeAudit(tx, {
				actorId: null,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(row.id),
				before: { status: 'cleaned', cleanedAt: row.cleanedAt?.toISOString() ?? null },
				after: {
					status: 'overdue_verification',
					overdueAt: now.toISOString(),
					reason: `lewat verification_overdue_hours (${overdueHours} jam)`
				}
			});
			count++;
		});
	}
	return count;
}

/**
 * Laporan `reported`/`valid` tanpa aktivitas melewati `report_expiry_days` (default 14 hari) →
 * `expired`; poin pending pelapor di-revoke.
 */
export async function expireStaleReports(now: Date = new Date()): Promise<number> {
	const days = Number(await getConfig('report_expiry_days'));
	if (days <= 0) return 0;
	const cutoff = new Date(now.getTime() - days * DAY_MS);

	const rows = await db
		.select({ id: reports.id, status: reports.status })
		.from(reports)
		.where(and(inArray(reports.status, ['reported', 'valid']), lt(reports.updatedAt, cutoff)));

	let count = 0;
	for (const row of rows) {
		await db.transaction(async (tx) => {
			const updated = await tx
				.update(reports)
				.set({ status: 'expired', updatedAt: now })
				.where(and(eq(reports.id, row.id), eq(reports.status, row.status)))
				.returning({ id: reports.id });
			if (updated.length === 0) return;

			await revokePendingForReport(tx, row.id, { role: 'reporter' });
			await writeAudit(tx, {
				actorId: null,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(row.id),
				before: { status: row.status },
				after: { status: 'expired', reason: `tidak ada aktivitas > ${days} hari` }
			});
			count++;
		});
	}
	return count;
}

/**
 * Kode voucher `tersedia` yang melewati `voucher_code_expiry_days` → `expired`.
 * Nilai 0 = tidak pernah kedaluwarsa (fitur nonaktif).
 */
export async function expireVoucherCodes(now: Date = new Date()): Promise<number> {
	const days = Number(await getConfig('voucher_code_expiry_days'));
	if (days <= 0) return 0;
	const cutoff = new Date(now.getTime() - days * DAY_MS);
	const updated = await db
		.update(voucherCodes)
		.set({ state: 'expired' })
		.where(and(eq(voucherCodes.state, 'tersedia'), lt(voucherCodes.createdAt, cutoff)))
		.returning({ id: voucherCodes.id });
	return updated.length;
}
