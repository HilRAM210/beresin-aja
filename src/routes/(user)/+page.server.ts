import { inArray } from 'drizzle-orm';
import { requireUserArea } from '#lib/server/auth/guards';
import { db } from '#lib/server/db/index';
import { reports as reportsTable } from '#lib/server/db/schema';
import { getUserSummary, listBrowseReports } from '#lib/server/services/reports/user';
import { getConfig } from '#lib/server/services/config';
import { computeSlaDeadline } from '#lib/server/services/reports/sla';
import { releaseExpiredClaimsLite } from '#lib/server/services/reports/actions-user';
import type { PageServerLoad } from './$types';

/** Koordinat pusat wilayah operasional bila GPS browser tidak tersedia (Serang, Banten). */
const DEFAULT_POS = { lat: -6.11, lng: 106.15 };

const HOUR_MS = 60 * 60 * 1000;

/** Tenggat untuk hitung mundur kartu laporan milik sendiri (WS7). */
type ReportDeadline = {
	at: string;
	kind: 'triage' | 'claim' | 'verification';
};

export const load: PageServerLoad = async () => {
	const user = requireUserArea();
	await releaseExpiredClaimsLite(user.id);

	const [summary, allActive, mapRows, reporterPoints, runningRows] = await Promise.all([
		getUserSummary(user.id),
		listBrowseReports({ id: user.id }, {
			position: DEFAULT_POS,
			statuses: ['valid', 'claimed', 'cleaned', 'overdue_verification'],
			limit: 60
		}),
		// Pin peta: semua laporan aktif termasuk yang baru dilaporkan (sebelum/selama triage)
		listBrowseReports({ id: user.id }, {
			statuses: ['reported', 'valid', 'claimed', 'cleaned', 'overdue_verification'],
			limit: 40
		}),
		getConfig('point_reporter'),
		// laporan milik sendiri / yang sedang diklaim, masih berjalan
		listBrowseReports({ id: user.id }, {
			position: DEFAULT_POS,
			statuses: ['reported', 'claimed', 'cleaned', 'overdue_verification'],
			mine: true,
			limit: 4
		})
	]);

	// "Terdekat dari kamu" di beranda: tampilkan 3 laporan yang bisa dikerjakan (VALID bukan milik sendiri)
	const nearby = allActive
		.filter((r) => r.status === 'valid' && !r.isOwn)
		.slice(0, 4)
		.map((r) => ({
			id: r.id,
			title: r.title,
			status: r.status,
			placeLabel: r.placeLabel,
			bracketAi: r.bracketAi,
			confidence: r.confidence,
			needsManualBracket: r.needsManualBracket,
			createdAt: r.createdAt,
			photoCount: r.photoCount,
			thumbUrl: r.thumbUrl,
			distanceM: r.distanceM,
			autoVerified: r.autoVerified,
			isOwn: r.isOwn,
			isClaimedByOther: r.isClaimedByOther
		}));

	// Timestamp absolut tenggat untuk hitung mundur kartu laporan sendiri (UI-layer)
	const runningIds = runningRows.map((r) => r.id);
	const [deadlineRows, slaTriageHours, verificationDeadlineHours] = await Promise.all([
		runningIds.length > 0
			? db
					.select({
						id: reportsTable.id,
						status: reportsTable.status,
						createdAt: reportsTable.createdAt,
						slaDeadline: reportsTable.slaDeadline,
						claimedExpiresAt: reportsTable.claimedExpiresAt,
						cleanedAt: reportsTable.cleanedAt,
						verificationDueAt: reportsTable.verificationDueAt
					})
					.from(reportsTable)
					.where(inArray(reportsTable.id, runningIds))
			: Promise.resolve([]),
		getConfig('sla_triage_hours'),
		getConfig('verification_deadline_hours')
	]);

	const deadlineById = new Map<number, ReportDeadline>();
	for (const r of deadlineRows) {
		if (r.status === 'reported') {
			const at = r.slaDeadline ?? computeSlaDeadline(r.createdAt, slaTriageHours);
			deadlineById.set(r.id, { at: at.toISOString(), kind: 'triage' });
		} else if (r.status === 'claimed' && r.claimedExpiresAt) {
			deadlineById.set(r.id, { at: r.claimedExpiresAt.toISOString(), kind: 'claim' });
		} else if (r.status === 'cleaned' || r.status === 'overdue_verification') {
			const at =
				r.verificationDueAt ??
				(r.cleanedAt ? new Date(r.cleanedAt.getTime() + verificationDeadlineHours * HOUR_MS) : null);
			if (at) deadlineById.set(r.id, { at: at.toISOString(), kind: 'verification' });
		}
	}

	const running = runningRows.map((r) => ({
		id: r.id,
		title: r.title,
		status: r.status,
		placeLabel: r.placeLabel,
		bracketAi: r.bracketAi,
		confidence: r.confidence,
		needsManualBracket: r.needsManualBracket,
		createdAt: r.createdAt,
		photoCount: r.photoCount,
		thumbUrl: r.thumbUrl,
		distanceM: r.distanceM,
		autoVerified: r.autoVerified,
		isOwn: r.isOwn,
		isClaimedByOther: r.isClaimedByOther,
		isClaimedByMe: r.isClaimedByMe,
		claimedByName: r.claimedByName,
		deadline: deadlineById.get(r.id) ?? null
	}));

	// Peta kecil: semua laporan aktif (termasuk status Dilaporkan) sebagai pin
	const mapPins = mapRows.map((r) => ({
		id: r.id,
		lat: r.lat,
		lng: r.lng,
		status: r.status
	}));

	// Jumlah laporan siap dikerjakan (VALID bukan milik sendiri)
	const availableCount = allActive.filter((r) => r.status === 'valid' && !r.isOwn).length;

	return {
		user,
		summary,
		nearby,
		running,
		mapPins,
		availableCount,
		reporterPoints,
		defaultPosition: DEFAULT_POS
	};
};
