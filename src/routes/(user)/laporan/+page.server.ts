import { inArray } from 'drizzle-orm';
import { requireUserArea } from '#lib/server/auth/guards';
import { db } from '#lib/server/db/index';
import { reports as reportsTable } from '#lib/server/db/schema';
import { getConfig } from '#lib/server/services/config';
import { computeSlaDeadline } from '#lib/server/services/reports/sla';
import { listBrowseReports } from '#lib/server/services/reports/user';
import type { PageServerLoad } from './$types';

/** Tenggat untuk hitung mundur kartu laporan milik sendiri (WS7). */
export type ReportDeadline = {
	at: string;
	kind: 'triage' | 'claim' | 'verification';
};

const HOUR_MS = 60 * 60 * 1000;

export const load: PageServerLoad = async ({ url }) => {
	const user = requireUserArea();
	const lat = Number(url.searchParams.get('lat'));
	const lng = Number(url.searchParams.get('lng'));
	const hasPos = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
	const position = hasPos ? { lat, lng } : { lat: -6.11, lng: 106.15 }; // fallback Serang, Banten

	// Laporan umum (status aktif + selesai) + laporan milik sendiri / yang diklaim (semua status, termasuk tidak sah)
	const [rows, mineRows] = await Promise.all([
		listBrowseReports({ id: user.id }, { position, limit: 120 }),
		listBrowseReports({ id: user.id }, { position, limit: 120, mine: true, allStatuses: true })
	]);

	// Timestamp absolut tenggat per laporan (UI-layer untuk hitung mundur kartu)
	const allIds = [...new Set([...rows, ...mineRows].map((r) => r.id))];
	const [deadlineRows, slaTriageHours, verificationDeadlineHours] = await Promise.all([
		allIds.length > 0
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
					.where(inArray(reportsTable.id, allIds))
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

	const mapRow = (r: (typeof rows)[number]) => ({
		id: r.id,
		lat: r.lat,
		lng: r.lng,
		title: r.title,
		status: r.status,
		placeLabel: r.placeLabel,
		bracketAi: r.bracketAi,
		confidence: r.confidence,
		needsManualBracket: r.needsManualBracket,
		createdAt: r.createdAt,
		updatedAt: r.updatedAt,
		claimedByName: r.claimedByName,
		photoCount: r.photoCount,
		thumbUrl: r.thumbUrl,
		distanceM: r.distanceM,
		autoVerified: r.autoVerified,
		isOwn: r.isOwn,
		isClaimedByOther: r.isClaimedByOther,
		isClaimedByMe: r.isClaimedByMe,
		deadline: deadlineById.get(r.id) ?? null
	});

	// Laporan yang sedang diklaim oleh saya (status diklaim/selesai dibersihkan/lewat tenggat) untuk dipantau
	const myClaimed = mineRows.filter((r) => r.isClaimedByMe);
	const reportIds = new Set(rows.map((r) => r.id));

	const reports = rows.map(mapRow);
	return {
		reports,
		// laporan milik saya (pelapor) semua status termasuk tidak sah/kedaluwarsa, sudah didedupe
		myReports: mineRows
			.filter((r) => r.isOwn)
			.map((r) => ({ ...mapRow(r), isOwn: true, isClaimedByOther: false, isClaimedByMe: false })),
		// laporan yang sedang saya klaim
		myClaimedReports: myClaimed.map((r) => ({ ...mapRow(r), isOwn: false, isClaimedByOther: false })),
		hasExtra: myClaimed.some((r) => !reportIds.has(r.id)),
		position: hasPos ? position : null,
		usedFallback: !hasPos,
		user
	};
};
