import { requireUser } from '#lib/server/auth/guards';
import { listBrowseReports } from '#lib/server/services/reports/user';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const user = requireUser();
	const lat = Number(url.searchParams.get('lat'));
	const lng = Number(url.searchParams.get('lng'));
	const hasPos = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0;
	const position = hasPos ? { lat, lng } : { lat: -6.11, lng: 106.15 }; // fallback Serang, Banten

	// Laporan umum (status aktif + selesai) + laporan milik sendiri / yang di-claim (semua status, termasuk invalid)
	const [rows, mineRows] = await Promise.all([
		listBrowseReports({ id: user.id }, { position, limit: 120 }),
		listBrowseReports({ id: user.id }, { position, limit: 120, mine: true, allStatuses: true })
	]);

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
		isClaimedByMe: r.isClaimedByMe
	});

	// Laporan "sudah di-claim" oleh saya (status claimed/cleaned/overdue) — untuk mantau
	const myClaimed = mineRows.filter((r) => r.isClaimedByMe);
	const reportIds = new Set(rows.map((r) => r.id));

	const reports = rows.map(mapRow);
	return {
		reports,
		// laporan milik saya (pelapor) semua status termasuk invalid/expired, sudah di-dedupe
		myReports: mineRows
			.filter((r) => r.isOwn)
			.map((r) => ({ ...mapRow(r), isOwn: true, isClaimedByOther: false, isClaimedByMe: false })),
		// laporan yang sedang saya claim
		myClaimedReports: myClaimed.map((r) => ({ ...mapRow(r), isOwn: false, isClaimedByOther: false })),
		hasExtra: myClaimed.some((r) => !reportIds.has(r.id)),
		position: hasPos ? position : null,
		usedFallback: !hasPos,
		user
	};
};
