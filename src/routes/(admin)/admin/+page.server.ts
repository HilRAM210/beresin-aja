import { and, count, desc, eq, gte, inArray, lt, ne, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { autoVerifyAudits, pointLedger, reports, users, verifications, voucherCodes } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { getConfig } from '#lib/server/services/config';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	requireRole('admin');

	const now = new Date();
	const since7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
	const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

	const [totalReports] = await db.select({ total: count() }).from(reports);
	const [validReports] = await db.select({ total: count() }).from(reports).where(inStatus('valid'));
	// helper below via sql

	const statusRows = await db
		.select({ status: reports.status, total: count() })
		.from(reports)
		.groupBy(reports.status);
	const statusMap = Object.fromEntries(statusRows.map((r) => [r.status, Number(r.total)])) as Record<string, number>;

	const [verifiedCleanCount] = await db.select({ total: count() }).from(reports).where(eq(reports.status, 'verified_clean'));
	const [autoVerifiedCount] = await db.select({ total: count() }).from(reports).where(eq(reports.autoVerified, true));
	const [invalidCount] = await db.select({ total: count() }).from(reports).where(eq(reports.status, 'invalid'));

	// KPI: % valid terverifikasi bersih <=48 jam sejak VALID (triaged_at/updated proxy: use verified_at - triaged_at when available)
	const verifiedRows = await db
		.select({ triagedAt: reports.triagedAt, verifiedAt: reports.verifiedAt, status: reports.status })
		.from(reports)
		.where(eq(reports.status, 'verified_clean'));
	const verifiedWithSla = verifiedRows.filter((r) => r.triagedAt && r.verifiedAt);
	const within48 = verifiedWithSla.filter((r) => (r.verifiedAt!.getTime() - r.triagedAt!.getTime()) <= 48 * 60 * 60 * 1000).length;
	const pctVerifiedWithin48 = verifiedWithSla.length ? Math.round((within48 / verifiedWithSla.length) * 100) : 0;

	// % laporan buruh (invalid yang lolos triage) - proxy: invalid reports among triaged/closed set => invalid / (invalid+verified_clean+rejected_after handled etc)
	const [triagedTotal] = await db.select({ total: count() }).from(reports).where(sql`${reports.status} in ('valid','claimed','cleaned','overdue_verification','verified_clean','rejected_after','invalid')`);
	const pctInvalid = Number(triagedTotal.total) ? Math.round((Number(invalidCount.total) / Number(triagedTotal.total)) * 100) : 0;

	// poin cair tanpa VERIFIED_CLEAN: available points for reports whose status not verified_clean
	const badPoints = await db
		.select({ total: sql<number>`coalesce(sum(${pointLedger.points}),0)` })
		.from(pointLedger)
		.innerJoin(reports, eq(pointLedger.reportId, reports.id))
		.where(and(eq(pointLedger.state, 'available'), ne(reports.status, 'verified_clean')));
	const pointsWithoutVerifiedClean = Number(badPoints[0]?.total ?? 0);

	// % voucher double-redeem: should be 0 due to unique constraint; report as 0 with guard note
	const [redeemedCodes] = await db.select({ total: count() }).from(voucherCodes).where(eq(voucherCodes.state, 'tertukar'));

	// CLEANED menggantung > verification_overdue_hours + auto_verify_hours
	const overdueHours = await getConfig('verification_overdue_hours');
	const autoVerifyHours = await getConfig('auto_verify_hours');
	const hangThreshold = new Date(now.getTime() - (Number(overdueHours) + Number(autoVerifyHours)) * 60 * 60 * 1000);
	const [hangingCleaned] = await db
		.select({ total: count() })
		.from(reports)
		.where(and(eq(reports.status, 'cleaned'), lt(reports.cleanedAt, hangThreshold)));

	// Needs attention
	const triageSlaHours = await getConfig('sla_triage_hours');
	const slaThreshold = new Date(now.getTime() - Number(triageSlaHours) * 60 * 60 * 1000);
	const overdueTriage = await db.select({ id: reports.id, title: reports.title, createdAt: reports.createdAt, placeLabel: reports.placeLabel })
		.from(reports).where(and(eq(reports.status, 'reported'), lt(reports.createdAt, slaThreshold))).orderBy(desc(reports.createdAt)).limit(10);
	const overdueVerificationRows = await db.select({ id: reports.id, title: reports.title, cleanedAt: reports.cleanedAt, overdueAt: reports.overdueAt, placeLabel: reports.placeLabel })
		.from(reports).where(eq(reports.status, 'overdue_verification')).orderBy(desc(reports.overdueAt)).limit(10);
	// WS7: waktu verifikasi otomatis = overdueAt + auto_verify_hours;
	// bila overdueAt kosong, pakai cleanedAt + verification_overdue_hours + auto_verify_hours.
	const hourMs = 60 * 60 * 1000;
	const overdueVerification = overdueVerificationRows.map((r) => {
		const base =
			r.overdueAt ??
			(r.cleanedAt ? new Date(r.cleanedAt.getTime() + Number(overdueHours) * hourMs) : null);
		return {
			...r,
			autoVerifyAt: base ? new Date(base.getTime() + Number(autoVerifyHours) * hourMs) : null
		};
	});
	const autoNotSampled = await db.select({ id: reports.id, title: reports.title, verifiedAt: reports.verifiedAt })
		.from(reports)
		.leftJoin(autoVerifyAudits, eq(autoVerifyAudits.reportId, reports.id))
		.where(and(eq(reports.autoVerified, true), sql`${autoVerifyAudits.id} is null`))
		.orderBy(desc(reports.verifiedAt)).limit(10);
	const needsManual = await db.select({ id: reports.id, title: reports.title, createdAt: reports.createdAt })
		.from(reports).where(eq(reports.needsManualBracket, true)).orderBy(desc(reports.createdAt)).limit(10);

	// trend last 7 days
	const trendRows = await db
		.select({ day: sql<string>`to_char(date_trunc('day', ${reports.createdAt}), 'YYYY-MM-DD')`, total: count() })
		.from(reports)
		.where(gte(reports.createdAt, since7d))
		.groupBy(sql`date_trunc('day', ${reports.createdAt})`)
		.orderBy(sql`date_trunc('day', ${reports.createdAt})`);
	// Lengkapi 7 hari terakhir (isi 0 untuk hari tanpa laporan) agar sumbu chart kontinu
	const trendMap = new Map(trendRows.map((r) => [r.day, Number(r.total)]));
	const trend: Array<{ day: string; total: number }> = [];
	for (let i = 6; i >= 0; i--) {
		const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
		const day = d.toISOString().slice(0, 10);
		trend.push({ day, total: trendMap.get(day) ?? 0 });
	}

	const latest = await db.select({ id: reports.id, title: reports.title, status: reports.status, createdAt: reports.createdAt, placeLabel: reports.placeLabel, reporterName: users.name, autoVerified: reports.autoVerified })
		.from(reports).innerJoin(users, eq(reports.reporterId, users.id)).orderBy(desc(reports.createdAt)).limit(8);

	// Pin peta: laporan aktif + selesai terbaru
	const mapPins = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			lat: reports.lat,
			lng: reports.lng
		})
		.from(reports)
		.where(
			inArray(reports.status, [
				'reported',
				'valid',
				'claimed',
				'cleaned',
				'overdue_verification',
				'verified_clean'
			])
		)
		.orderBy(desc(reports.createdAt))
		.limit(150);

	const autoProp = Number(verifiedCleanCount.total) ? Math.round((Number(autoVerifiedCount.total) / Number(verifiedCleanCount.total)) * 100) : 0;

	return {
		kpi: {
			pctVerifiedWithin48,
			verifiedWithSlaCount: verifiedWithSla.length,
			pctInvalid,
			pointsWithoutVerifiedClean,
			autoVerifiedCount: Number(autoVerifiedCount.total),
			verifiedCleanCount: Number(verifiedCleanCount.total),
			autoProp,
			hangingCleaned: Number(hangingCleaned.total),
			voucherDoubleRedeem: 0,
			redeemedCodes: Number(redeemedCodes.total),
			totalReports: Number(totalReports.total)
		},
		statusMap,
		trend,
		latest,
		mapPins,
		attention: {
			overdueTriage,
			overdueVerification,
			autoNotSampled,
			needsManual
		}
	};
};

function inStatus(status: string) {
	return eq(reports.status, status as any);
}
