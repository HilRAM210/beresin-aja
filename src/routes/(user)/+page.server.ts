import { requireUser } from '#lib/server/auth/guards';
import { getUserSummary, listBrowseReports } from '#lib/server/services/reports/user';
import { getConfig } from '#lib/server/services/config';
import { releaseExpiredClaimsLite } from '#lib/server/services/reports/actions-user';
import type { PageServerLoad } from './$types';

/** Koordinat pusat wilayah operasional bila GPS browser tidak tersedia (Serang, Banten). */
const DEFAULT_POS = { lat: -6.11, lng: 106.15 };

export const load: PageServerLoad = async () => {
	const user = requireUser();
	await releaseExpiredClaimsLite(user.id);

	const [summary, allActive, reporterPoints] = await Promise.all([
		getUserSummary(user.id),
		listBrowseReports({ id: user.id }, {
			position: DEFAULT_POS,
			statuses: ['valid', 'claimed', 'cleaned', 'overdue_verification'],
			limit: 60
		}),
		getConfig('point_reporter')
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

	// Peta kecil: semua laporan aktif (pin) + preview pin terdekat
	const mapPins = allActive.slice(0, 40).map((r) => ({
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
		mapPins,
		availableCount,
		reporterPoints,
		defaultPosition: DEFAULT_POS
	};
};
