import { redirect } from '@sveltejs/kit';
import { and, count, desc, eq, ilike, or, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { pointLedger, reports, users } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	requireRole('admin');
	const q = url.searchParams.get('q')?.trim() ?? '';

	// Kompatibilitas URL lama (?id=N): alihkan ke halaman detail.
	const idParam = url.searchParams.get('id');
	if (idParam && /^\d+$/.test(idParam)) {
		redirect(303, `/admin/pengguna/${idParam}`);
	}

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

	const reportCounts = await db
		.select({ userId: reports.reporterId, total: count() })
		.from(reports)
		.groupBy(reports.reporterId);
	const reportMap = new Map(reportCounts.map((r) => [r.userId, Number(r.total)]));

	const points = await db
		.select({
			userId: pointLedger.userId,
			available: sql<number>`coalesce(sum(case when ${pointLedger.state} = 'available' then ${pointLedger.points} else 0 end), 0)`,
			pending: sql<number>`coalesce(sum(case when ${pointLedger.state} = 'pending' then ${pointLedger.points} else 0 end), 0)`
		})
		.from(pointLedger)
		.groupBy(pointLedger.userId);
	const pointMap = new Map(
		points.map((p) => [p.userId, { available: Number(p.available), pending: Number(p.pending) }])
	);

	return {
		q,
		users: rows.map((r) => ({
			...r,
			reportCount: reportMap.get(r.id) ?? 0,
			points: pointMap.get(r.id) ?? { available: 0, pending: 0 }
		}))
	};
};
