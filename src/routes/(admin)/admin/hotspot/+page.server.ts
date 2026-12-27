import { and, desc, eq, gte, inArray } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { reports } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { getConfig } from '#lib/server/services/config';
import { clusterRecurrenceHotspots } from '#lib/server/services/reports/hotspot';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	requireRole('admin');
	const [threshold, periodDays, radiusM] = await Promise.all([
		getConfig('hotspot_threshold'),
		getConfig('hotspot_period_days'),
		getConfig('hotspot_radius_m')
	]);
	const thresholdN = Number(threshold);
	const since = new Date(Date.now() - Number(periodDays) * 24 * 60 * 60 * 1000);

	// Ambil semua laporan recurrence dalam periode, lalu cluster spasial memakai radius.
	const recurrenceRows = await db
		.select({
			id: reports.id,
			placeLabel: reports.placeLabel,
			lat: reports.lat,
			lng: reports.lng,
			createdAt: reports.createdAt,
			relatedReportId: reports.relatedReportId,
			title: reports.title,
			status: reports.status
		})
		.from(reports)
		.where(and(eq(reports.relationType, 'recurrence'), gte(reports.createdAt, since)));

	const clusters = clusterRecurrenceHotspots(
		recurrenceRows.map((r) => ({
			id: r.id,
			placeLabel: r.placeLabel,
			lat: r.lat,
			lng: r.lng,
			createdAt: r.createdAt,
			relatedReportId: r.relatedReportId
		})),
		{ radiusM: Number(radiusM), threshold: thresholdN }
	);

	// Ambil detail laporan terkait (laporan utama + laporan recurrence) untuk daftar di UI.
	const allReportIds = Array.from(
		new Set(
			clusters.flatMap((c) => [
				...c.reportIds,
				...c.relatedReportIds
			])
		)
	);
	const detailRows = allReportIds.length
		? await db
				.select({
					id: reports.id,
					title: reports.title,
					status: reports.status,
					createdAt: reports.createdAt
				})
				.from(reports)
				.where(inArray(reports.id, allReportIds))
				.orderBy(desc(reports.createdAt))
		: [];

	const hotspots = clusters.map((c) => {
		const ids = new Set([...c.reportIds, ...c.relatedReportIds]);
		const reportsList = detailRows
			.filter((r) => ids.has(r.id))
			.map((r) => ({ id: r.id, title: r.title, status: r.status }))
			.slice(0, 20);
		return {
			lat: c.lat,
			lng: c.lng,
			placeLabel: c.placeLabel,
			total: c.total,
			firstSeen: c.firstSeen,
			lastSeen: c.lastSeen,
			relatedReportIds: c.relatedReportIds,
			reports: reportsList
		};
	});

	return {
		hotspots,
		config: { threshold: thresholdN, periodDays: Number(periodDays), radiusM: Number(radiusM) }
	};
};
