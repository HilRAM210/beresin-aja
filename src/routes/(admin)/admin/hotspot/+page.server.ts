import { and, count, desc, eq, gte, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { reports } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { getConfig } from '#lib/server/services/config';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	requireRole('admin');
	const threshold = Number(await getConfig('hotspot_threshold'));
	const periodDays = Number(await getConfig('hotspot_period_days'));
	const radiusM = Number(await getConfig('hotspot_radius_m'));
	const since = new Date(Date.now() - periodDays * 24 * 60 * 60 * 1000);

	// Hotspot sumber: laporan recurrence dalam periode, dikelompokkan per titik terkait.
	const rows = await db
		.select({
			relatedReportId: reports.relatedReportId,
			placeLabel: reports.placeLabel,
			lat: reports.lat,
			lng: reports.lng,
			total: count(),
			lastSeen: sql<Date>`max(${reports.createdAt})`,
			firstSeen: sql<Date>`min(${reports.createdAt})`
		})
		.from(reports)
		.where(and(eq(reports.relationType, 'recurrence'), gte(reports.createdAt, since)))
		.groupBy(reports.relatedReportId, reports.placeLabel, reports.lat, reports.lng)
		.orderBy(desc(sql`count(*)`));

	const hotspots = rows
		.filter((r) => Number(r.total) >= threshold)
		.map((r) => ({
			...r,
			total: Number(r.total),
			lastSeen: r.lastSeen,
			firstSeen: r.firstSeen
		}));

	const relatedIds = hotspots.map((h) => h.relatedReportId).filter((v): v is number => typeof v === 'number');
	const related = relatedIds.length
		? await db
				.select({ id: reports.id, title: reports.title, status: reports.status, placeLabel: reports.placeLabel, createdAt: reports.createdAt })
				.from(reports)
				.where(sql`${reports.relatedReportId} in ${relatedIds} or ${reports.id} in ${relatedIds}`)
				.orderBy(desc(reports.createdAt))
				.limit(200)
		: [];

	const byRelated = new Map<number, typeof related>();
	for (const r of related) {
		const key = (r as any).relatedReportId ?? r.id;
		const id = typeof key === 'number' ? key : r.id;
		const arr = byRelated.get(id) ?? [];
		arr.push(r);
		byRelated.set(id, arr);
	}

	return {
		hotspots,
		byRelated: Object.fromEntries(byRelated.entries()),
		config: { threshold, periodDays, radiusM }
	};
};
