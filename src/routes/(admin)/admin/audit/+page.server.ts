import { and, desc, eq, gte, ilike, lte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { auditLog, users } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	requireRole('admin');
	const action = url.searchParams.get('action')?.trim() ?? '';
	const entity = url.searchParams.get('entity')?.trim() ?? '';
	const actor = url.searchParams.get('actor')?.trim() ?? '';
	const from = url.searchParams.get('from')?.trim() ?? '';
	const to = url.searchParams.get('to')?.trim() ?? '';

	const where = [] as any[];
	if (action) where.push(eq(auditLog.action, action));
	if (entity) where.push(eq(auditLog.entity, entity));
	if (actor) where.push(ilike(users.name, `%${actor}%`));
	if (from) {
		const d = new Date(from);
		if (!Number.isNaN(d.valueOf())) where.push(gte(auditLog.createdAt, d));
	}
	if (to) {
		const d = new Date(to);
		if (!Number.isNaN(d.valueOf())) {
			d.setHours(23, 59, 59, 999);
			where.push(lte(auditLog.createdAt, d));
		}
	}

	const rows = await db
		.select({
			id: auditLog.id,
			createdAt: auditLog.createdAt,
			action: auditLog.action,
			entity: auditLog.entity,
			entityId: auditLog.entityId,
			before: auditLog.before,
			after: auditLog.after,
			actorId: auditLog.actorId,
			actorName: users.name,
			actorEmail: users.email
		})
		.from(auditLog)
		.leftJoin(users, eq(auditLog.actorId, users.id))
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(auditLog.createdAt))
		.limit(200);

	const actionOptions = await db
		.selectDistinct({ action: auditLog.action })
		.from(auditLog)
		.orderBy(auditLog.action)
		.limit(200);

	const entityOptions = await db
		.selectDistinct({ entity: auditLog.entity })
		.from(auditLog)
		.orderBy(auditLog.entity)
		.limit(200);

	return {
		rows,
		actionOptions: actionOptions.map((r) => r.action),
		entityOptions: entityOptions.map((r) => r.entity),
		filters: { action, entity, actor, from, to }
	};
};
