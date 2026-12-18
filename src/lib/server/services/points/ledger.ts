import { and, eq } from 'drizzle-orm';
import { pointLedger } from '../../db/schema';
import type { DbOrTx } from '../audit';
import { splitAutoVerify, sumBalance, type Balance, type Bracket } from './calc';

export type LedgerRole = 'reporter' | 'cleaner' | 'verifier' | 'redemption';
export type LedgerState = 'pending' | 'available' | 'revoked';

/**
 * Mesin poin dua fase (PRD §2.4 poin 2): poin selalu lahir `pending`,
 * cair ke `available` hanya saat `VERIFIED_CLEAN` (atau sebagian saat auto-verify),
 * dibatalkan lewat `revoked`.
 *
 * Semua fungsi menerima `tx` opsional agar bisa dirangkai dalam satu transaksi
 * dengan transisi status laporan (satu keputusan = satu transaksi).
 */

/** Catat poin `pending` untuk satu peran pada satu laporan. */
export async function createPending(
	tx: DbOrTx,
	params: {
		userId: number;
		reportId: number | null;
		role: Exclude<LedgerRole, 'redemption'>;
		points: number;
		reason?: string;
	}
): Promise<void> {
	await tx.insert(pointLedger).values({
		userId: params.userId,
		reportId: params.reportId,
		role: params.role,
		points: params.points,
		state: 'pending',
		reason: params.reason ?? null
	});
}

/**
 * Cairkan semua poin `pending` suatu laporan ke `available`
 * (dipakai saat `VERIFIED_CLEAN` oleh verifikator manusia).
 */
export async function releasePendingForReport(tx: DbOrTx, reportId: number): Promise<void> {
	await tx
		.update(pointLedger)
		.set({ state: 'available', resolvedAt: new Date() })
		.where(and(eq(pointLedger.reportId, reportId), eq(pointLedger.state, 'pending')));
}

/**
 * Batalkan poin `pending` suatu laporan → `revoked`.
 * - `INVALID`: semua poin pending laporan (pelapor) dibatalkan.
 * - `REJECTED_AFTER`: cukup poin pembersih (`role = 'cleaner'`) yang dibatalkan,
 *   poin pelapor tetap `pending`.
 */
export async function revokePendingForReport(
	tx: DbOrTx,
	reportId: number,
	opts?: { role?: LedgerRole }
): Promise<void> {
	const filters = [eq(pointLedger.reportId, reportId), eq(pointLedger.state, 'pending')];
	if (opts?.role) filters.push(eq(pointLedger.role, opts.role));
	await tx
		.update(pointLedger)
		.set({ state: 'revoked', resolvedAt: new Date() })
		.where(and(...filters));
}

/**
 * Auto-verify (PRD §2.2): poin pembersih cair sebagian (`auto_verify_point_ratio`),
 * sisanya tetap `pending` sampai keputusan sampling admin.
 * Setiap baris pending `cleaner` dipecah jadi baris `available` (porsi cair)
 * dan baris `pending` sisanya.
 */
export async function releaseCleanerPartialForReport(
	tx: DbOrTx,
	reportId: number,
	ratio: number
): Promise<void> {
	const rows = await tx
		.select()
		.from(pointLedger)
		.where(
			and(
				eq(pointLedger.reportId, reportId),
				eq(pointLedger.role, 'cleaner'),
				eq(pointLedger.state, 'pending')
			)
		);

	for (const row of rows) {
		const { released, remaining } = splitAutoVerify(row.points, ratio);
		if (released > 0) {
			await tx
				.update(pointLedger)
				.set({ state: 'available', points: released, resolvedAt: new Date() })
				.where(eq(pointLedger.id, row.id));
		}
		if (remaining > 0) {
			await tx.insert(pointLedger).values({
				userId: row.userId,
				reportId: row.reportId,
				role: 'cleaner',
				points: remaining,
				state: 'pending',
				reason: 'sisa auto-verify menunggu sampling admin'
			});
		} else if (released === 0) {
			// rasio 0 → biarkan tetap pending
			continue;
		}
	}
}

/**
 * Keputusan sampling admin atas laporan `auto_verified`:
 * - `approved` → sisa poin pending cair semua;
 * - `manipulated` → sisa poin pending di-revoke.
 */
export async function resolveRemainingForSampling(
	tx: DbOrTx,
	reportId: number,
	decision: 'approved' | 'manipulated'
): Promise<void> {
	await tx
		.update(pointLedger)
		.set({ state: decision === 'approved' ? 'available' : 'revoked', resolvedAt: new Date() })
		.where(and(eq(pointLedger.reportId, reportId), eq(pointLedger.state, 'pending')));
}

/** Debit redeem: baris `redemption` dengan `points` negatif (state `available`). */
export async function recordRedemption(
	tx: DbOrTx,
	params: { userId: number; pointsSpent: number; reason?: string }
): Promise<void> {
	await tx.insert(pointLedger).values({
		userId: params.userId,
		reportId: null,
		role: 'redemption',
		points: -Math.abs(params.pointsSpent),
		state: 'available',
		reason: params.reason ?? 'redeem voucher'
	});
}

/** Saldo user dari ledger: `available` adalah sumber kebenaran (termasuk baris redemption negatif). */
export async function getBalance(tx: DbOrTx, userId: number): Promise<Balance> {
	const rows = await tx
		.select({ points: pointLedger.points, state: pointLedger.state })
		.from(pointLedger)
		.where(eq(pointLedger.userId, userId));
	return sumBalance(rows as Array<{ points: number; state: LedgerState }>);
}

/** Saldo `available` saja (dipakai cek kelayakan redeem). */
export async function getAvailablePoints(tx: DbOrTx, userId: number): Promise<number> {
	return (await getBalance(tx, userId)).available;
}

/** Helper poin pembersih dari bracket final + config (biar caller tidak import calc). */
export { cleanerPoints } from './calc';
export type { Bracket };
