import { and, count, eq, sql } from 'drizzle-orm';
import { db } from '../../db/index';
import { redemptions, voucherCodes, vouchers } from '../../db/schema';
import { DomainError } from '../../errors';
import { recordRedemption } from '../points/ledger';
import { getAvailablePoints } from '../points/ledger';

/**
 * Katalog voucher aktif + stok tersedia (PRD §2.2, 01-role-user §8.2).
 * Catatan: subquery berkorelasi `count(*) ... vouchers.id` di Drizzle merender `"id"` tanpa prefix
 * (di-resolve ke voucher_codes.id) → stok selalu 0. Jadi pakai leftJoin + groupBy.
 */
export async function listVoucherCatalog() {
	const rows = await db
		.select({
			id: vouchers.id,
			name: vouchers.name,
			kind: vouchers.kind,
			pointCost: vouchers.pointCost,
			isActive: vouchers.isActive,
			stock: count(voucherCodes.id)
		})
		.from(vouchers)
		.leftJoin(
			voucherCodes,
			and(eq(voucherCodes.voucherId, vouchers.id), eq(voucherCodes.state, 'tersedia'))
		)
		.where(eq(vouchers.isActive, true))
		.groupBy(vouchers.id, vouchers.name, vouchers.kind, vouchers.pointCost, vouchers.isActive)
		.orderBy(vouchers.pointCost);
	return rows.map((r) => ({ ...r, stock: Number(r.stock) }));
}

/** Riwayat penukaran user + kode voucher. */
export async function listUserRedemptions(userId: number) {
	return db
		.select({
			id: redemptions.id,
			pointsSpent: redemptions.pointsSpent,
			createdAt: redemptions.createdAt,
			voucherName: vouchers.name,
			voucherKind: vouchers.kind,
			code: voucherCodes.code
		})
		.from(redemptions)
		.innerJoin(vouchers, eq(redemptions.voucherId, vouchers.id))
		.innerJoin(voucherCodes, eq(redemptions.voucherCodeId, voucherCodes.id))
		.where(eq(redemptions.userId, userId))
		.orderBy(sql`${redemptions.createdAt} desc`);
}

export interface RedeemResult {
	redemptionId: number;
	voucherName: string;
	code: string;
	pointsSpent: number;
	remainingBalance: number;
}

/**
 * Redeem atomik (PRD §2.2, 00-overview §9.6):
 * 1. kunci 1 baris `voucher_codes` tersedia (FOR UPDATE SKIP LOCKED) → `tertukar`;
 * 2. debit poin `available` lewat baris ledger `redemption` negatif;
 * 3. insert `redemptions` (unique 1 kode = 1 redemption).
 *
 * Semua dalam 1 transaksi DB; gagal = rollback penuh ("Poin tidak cukup" / "Stok habis").
 */
export async function redeemVoucher(
	actor: { id: number; isBlocked?: boolean },
	voucherId: number
): Promise<RedeemResult> {
	// ponytail: voucher_code_expiry_days belum dipakai — cron expiry kode menyusul Fase 7
	return db.transaction(async (tx) => {
		const [voucher] = await tx
			.select()
			.from(vouchers)
			.where(and(eq(vouchers.id, voucherId), eq(vouchers.isActive, true)))
			.limit(1);
		if (!voucher) {
			throw new DomainError('voucher_not_found', 'Voucher tidak ditemukan atau sudah nonaktif.', 404);
		}

		// Saldo available (termasuk baris redemption negatif) — kunci baris user agar serial
		await tx.execute(
			sql`select id from users where id = ${actor.id} for update`
		);
		const available = await getAvailablePoints(tx, actor.id);
		if (available < voucher.pointCost) {
			throw new DomainError(
				'insufficient_points',
				`Poin tidak cukup. Saldo tersedia ${available} poin, harga voucher ${voucher.pointCost} poin.`,
				422
			);
		}

		// Kunci 1 kode tersedia (SKIP LOCKED → 2 user rebutan kode terakhir: yang kalah dapat "Stok habis")
		const [codeRow] = await tx
			.select()
			.from(voucherCodes)
			.where(and(eq(voucherCodes.voucherId, voucherId), eq(voucherCodes.state, 'tersedia')))
			.orderBy(voucherCodes.id)
			.limit(1)
			.for('update', { skipLocked: true });
		if (!codeRow) {
			throw new DomainError('out_of_stock', 'Stok voucher habis.', 422);
		}

		await tx
			.update(voucherCodes)
			.set({ state: 'tertukar', redeemedBy: actor.id, redeemedAt: new Date() })
			.where(and(eq(voucherCodes.id, codeRow.id), eq(voucherCodes.state, 'tersedia')));

		await recordRedemption(tx, {
			userId: actor.id,
			pointsSpent: voucher.pointCost,
			reason: `redeem ${voucher.name}`
		});

		const [row] = await tx
			.insert(redemptions)
			.values({
				userId: actor.id,
				voucherId: voucher.id,
				voucherCodeId: codeRow.id,
				pointsSpent: voucher.pointCost
			})
			.returning({ id: redemptions.id });

		const remainingBalance = available - voucher.pointCost;
		return {
			redemptionId: row.id,
			voucherName: voucher.name,
			code: codeRow.code,
			pointsSpent: voucher.pointCost,
			remainingBalance
		};
	});
}
