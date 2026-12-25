import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { count, desc, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { redemptions, voucherCodes, vouchers } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { getConfig } from '#lib/server/services/config';
import { writeAudit } from '#lib/server/services/audit';
import { formatNumber } from '#lib/utils/format';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) { return String(v ?? '').trim(); }

export const load: PageServerLoad = async () => {
	requireRole('admin');
	const codeExpiryDays = Number(await getConfig('voucher_code_expiry_days'));
	const list = await db.select().from(vouchers).orderBy(desc(vouchers.createdAt));
	const stockRows = await db
		.select({ voucherId: voucherCodes.voucherId, state: voucherCodes.state, total: count() })
		.from(voucherCodes)
		.groupBy(voucherCodes.voucherId, voucherCodes.state);
	const stockMap = new Map<number, { total: number; tersedia: number; tertukar: number; expired: number; disabled: number }>();
	for (const r of stockRows) {
		const entry = stockMap.get(r.voucherId) ?? { total: 0, tersedia: 0, tertukar: 0, expired: 0, disabled: 0 };
		const n = Number(r.total);
		entry.total += n;
		(entry as any)[r.state] = n;
		stockMap.set(r.voucherId, entry);
	}
	return {
		codeExpiryDays,
		vouchers: list.map((v) => ({ ...v, stock: stockMap.get(v.id) ?? { total: 0, tersedia: 0, tertukar: 0, expired: 0, disabled: 0 } }))
	};
};

export const actions: Actions = {
	createVoucher: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-voucher-create', actor.id, 30, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const name = clean(form.get('name'));
		const kind = clean(form.get('kind'));
		const pointCost = Number(form.get('pointCost'));
		if (!name || !kind || !Number.isFinite(pointCost) || pointCost <= 0) {
			return fail(400, { message: 'Nama, jenis, dan harga poin wajib diisi dengan benar.' });
		}
		await db.transaction(async (tx) => {
			const [created] = await tx.insert(vouchers).values({ name, kind, pointCost, isActive: true }).returning();
			await writeAudit(tx, { actorId: actor.id, action: 'CREATE_VOUCHER', entity: 'voucher', entityId: String(created.id), before: null, after: created });
		});
		return { ok: true, message: 'Voucher baru tersimpan.' };
	},

	toggleVoucher: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-voucher-toggle', actor.id, 60, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const id = Number(form.get('id'));
		const [before] = await db.select().from(vouchers).where(eq(vouchers.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Voucher tidak ditemukan.' });
		await db.transaction(async (tx) => {
			const [after] = await tx.update(vouchers).set({ isActive: !before.isActive }).where(eq(vouchers.id, id)).returning();
			await writeAudit(tx, { actorId: actor.id, action: 'VOUCHER_DISABLE', entity: 'voucher', entityId: String(id), before, after });
		});
		return { ok: true, message: before.isActive ? 'Voucher dinonaktifkan.' : 'Voucher diaktifkan.' };
	},

	updateVoucher: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-voucher-update', actor.id, 30, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const id = Number(form.get('id'));
		const name = clean(form.get('name'));
		const kind = clean(form.get('kind'));
		const pointCost = Number(form.get('pointCost'));
		if (!id || !name || !kind || !Number.isFinite(pointCost) || pointCost <= 0) {
			return fail(400, { message: 'Nama, jenis, dan harga poin wajib diisi dengan benar.' });
		}
		const [before] = await db.select().from(vouchers).where(eq(vouchers.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Voucher tidak ditemukan.' });
		await db.transaction(async (tx) => {
			const [after] = await tx
				.update(vouchers)
				.set({ name, kind, pointCost })
				.where(eq(vouchers.id, id))
				.returning();
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_VOUCHER',
				entity: 'voucher',
				entityId: String(id),
				before,
				after
			});
		});
		return { ok: true, message: 'Perubahan voucher tersimpan.' };
	},

	deleteVoucher: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-voucher-delete', actor.id, 20, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const id = Number(form.get('id'));
		if (!id) return fail(400, { message: 'Voucher wajib dipilih.' });
		const [before] = await db.select().from(vouchers).where(eq(vouchers.id, id)).limit(1);
		if (!before) return fail(404, { message: 'Voucher tidak ditemukan.' });

		// Riwayat penukaran tidak boleh hilang: voucher yang sudah pernah ditukar
		// tidak bisa dihapus (silakan nonaktifkan).
		const [redeemed] = await db
			.select({ total: count() })
			.from(redemptions)
			.where(eq(redemptions.voucherId, id));
		if (Number(redeemed.total) > 0) {
			return fail(400, {
				message: 'Voucher sudah pernah ditukar dan tidak bisa dihapus. Nonaktifkan saja supaya riwayat penukaran tetap tersimpan.'
			});
		}

		await db.transaction(async (tx) => {
			// Kode voucher ikut terhapus (FK cascade).
			await tx.delete(vouchers).where(eq(vouchers.id, id));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'DELETE_VOUCHER',
				entity: 'voucher',
				entityId: String(id),
				before,
				after: null
			});
		});
		return { ok: true, message: 'Voucher dihapus.' };
	},

	addCodes: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-voucher-codes', actor.id, 20, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const voucherId = Number(form.get('voucherId'));
		const raw = clean(form.get('codes'));
		if (!voucherId || !raw) return fail(400, { message: 'Voucher dan daftar kode wajib diisi.' });
		const codes = Array.from(new Set(raw.split(/\r?\n/).map((s) => s.trim()).filter(Boolean)));
		if (codes.length === 0) return fail(400, { message: 'Tidak ada kode yang bisa ditambahkan.' });

		const [voucher] = await db.select().from(vouchers).where(eq(vouchers.id, voucherId)).limit(1);
		if (!voucher) return fail(404, { message: 'Voucher tidak ditemukan.' });

		// check duplicates against DB
		const existing = await db.select({ code: voucherCodes.code }).from(voucherCodes);
		const existingSet = new Set(existing.map((r) => r.code));
		const dup = codes.filter((c) => existingSet.has(c));
		if (dup.length > 0) return fail(400, { message: `Seluruh penambahan dibatalkan. Kode duplikat ditolak: ${dup.slice(0, 5).join(', ')}${dup.length > 5 ? '...' : ''}` });

		await db.transaction(async (tx) => {
			await tx.insert(voucherCodes).values(codes.map((code) => ({ voucherId, code, state: 'tersedia' as const })));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'ADD_VOUCHER_STOCK',
				entity: 'voucher',
				entityId: String(voucherId),
				before: null,
				after: { voucherId, voucherName: voucher.name, addedCount: codes.length, sample: codes.slice(0, 5) }
			});
		});
		return { ok: true, message: `${formatNumber(codes.length)} kode ditambahkan.` };
	}
};
