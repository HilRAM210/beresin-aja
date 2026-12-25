import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { pointLedger, redemptions, reports, users, verifications, vouchers } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { writeAudit } from '#lib/server/services/audit';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ url }) => {
	requireRole('admin');
	const q = url.searchParams.get('q')?.trim() ?? '';
	const detailId = Number(url.searchParams.get('id'));

	const where = [] as any[];
	if (q) where.push(or(ilike(users.name, `%${q}%`), ilike(users.email, `%${q}%`)));

	const rows = await db
		.select({
			id: users.id,
			name: users.name,
			email: users.email,
			role: users.role,
			reputation: users.reputation,
			isBlocked: users.isBlocked,
			createdAt: users.createdAt
		})
		.from(users)
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(users.createdAt))
		.limit(200);

	const reportCounts = await db.select({ userId: reports.reporterId, total: count() }).from(reports).groupBy(reports.reporterId);
	const reportMap = new Map(reportCounts.map((r) => [r.userId, Number(r.total)]));

	const points = await db
		.select({
			userId: pointLedger.userId,
			available: sql<number>`coalesce(sum(case when ${pointLedger.state} = 'available' then ${pointLedger.points} else 0 end), 0)`,
			pending: sql<number>`coalesce(sum(case when ${pointLedger.state} = 'pending' then ${pointLedger.points} else 0 end), 0)`
		})
		.from(pointLedger)
		.groupBy(pointLedger.userId);
	const pointMap = new Map(points.map((p) => [p.userId, { available: Number(p.available), pending: Number(p.pending) }]));

	let detail: any = null;
	if (detailId) {
		const [u] = await db.select().from(users).where(eq(users.id, detailId)).limit(1);
		if (u) {
			const userReports = await db
				.select({ id: reports.id, title: reports.title, status: reports.status, createdAt: reports.createdAt })
				.from(reports)
				.where(eq(reports.reporterId, detailId))
				.orderBy(desc(reports.createdAt))
				.limit(20);
			const ledger = await db
				.select()
				.from(pointLedger)
				.where(eq(pointLedger.userId, detailId))
				.orderBy(desc(pointLedger.createdAt))
				.limit(30);
			const userVerifications = await db
				.select({ id: verifications.id, reportId: verifications.reportId, result: verifications.result, createdAt: verifications.createdAt, autoVerified: verifications.autoVerified })
				.from(verifications)
				.where(eq(verifications.verifierId, detailId))
				.orderBy(desc(verifications.createdAt))
				.limit(20);
			const userRedemptions = await db
				.select({
					id: redemptions.id,
					voucherName: vouchers.name,
					pointsSpent: redemptions.pointsSpent,
					createdAt: redemptions.createdAt
				})
				.from(redemptions)
				.innerJoin(vouchers, eq(redemptions.voucherId, vouchers.id))
				.where(eq(redemptions.userId, detailId))
				.orderBy(desc(redemptions.createdAt))
				.limit(20);
			detail = { user: u, reports: userReports, ledger, verifications: userVerifications, redemptions: userRedemptions };
		}
	}

	return {
		q,
		detailId: detailId || null,
		detail,
		users: rows.map((r) => ({
			...r,
			reportCount: reportMap.get(r.id) ?? 0,
			points: pointMap.get(r.id) ?? { available: 0, pending: 0 }
		}))
	};
};

export const actions: Actions = {
	toggleBlock: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const id = Number(form.get('id'));
		const reason = clean(form.get('reason'));
		const intent = clean(form.get('intent'));
		if (!id || !reason) return fail(400, { message: 'Akun dan alasan wajib diisi.' });
		const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
		if (!target) return fail(404, { message: 'Akun tidak ditemukan.' });
		// Niat eksplisit dari tombol ("block" / "unblock"); bila tidak dikirim, perilaku lama (membalik).
		const nextBlocked = intent === 'block' ? true : intent === 'unblock' ? false : !target.isBlocked;
		if (target.role === 'admin' && nextBlocked) {
			const [activeAdmins] = await db.select({ total: count() }).from(users).where(and(eq(users.role, 'admin'), eq(users.isBlocked, false)));
			if (Number(activeAdmins.total) <= 1) return fail(400, { message: 'Tidak bisa memblokir admin terakhir yang aktif.' });
			if (target.id === actor.id) return fail(400, { message: 'Tidak bisa memblokir akun sendiri.' });
		}
		await db.transaction(async (tx) => {
			await tx.update(users).set({ isBlocked: nextBlocked, updatedAt: new Date() }).where(eq(users.id, id));
			await writeAudit(tx, {
				actorId: actor.id,
				action: nextBlocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
				entity: 'user',
				entityId: String(id),
				before: { isBlocked: target.isBlocked, name: target.name, email: target.email, role: target.role },
				after: { isBlocked: nextBlocked, name: target.name, email: target.email, role: target.role, reason }
			});
		});
		return { ok: true, message: nextBlocked ? 'Akun diblokir.' : 'Pemblokiran akun dicabut.' };
	},

	adjustReputation: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const id = Number(form.get('id'));
		const delta = Number(form.get('delta'));
		const reason = clean(form.get('reason'));
		if (!id || !Number.isFinite(delta) || delta === 0 || !reason) {
			return fail(400, { message: 'Akun, perubahan reputasi selain 0, dan alasan wajib diisi.' });
		}
		if (Math.abs(delta) > 100) return fail(400, { message: 'Perubahan reputasi harus antara -100 dan 100.' });
		const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
		if (!target) return fail(404, { message: 'Akun tidak ditemukan.' });
		const nextRep = Math.max(0, Math.min(100, target.reputation + delta));
		await db.transaction(async (tx) => {
			await tx.update(users).set({ reputation: nextRep, updatedAt: new Date() }).where(eq(users.id, id));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_REPUTATION',
				entity: 'user',
				entityId: String(id),
				before: { reputation: target.reputation },
				after: { reputation: nextRep, delta, reason }
			});
		});
		return { ok: true, message: 'Reputasi pengguna diperbarui.' };
	}
};
