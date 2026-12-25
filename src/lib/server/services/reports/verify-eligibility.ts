import type { Actor, ReportStatus } from './state';

/**
 * Jelaskan kenapa user tertentu belum bisa memverifikasi (untuk UI: tombol nonaktif + alasan).
 * Pure (tanpa DB) — dipakai service `actions-user` dan unit test.
 */
export function explainUserVerifyEligibility(params: {
	report: {
		status: ReportStatus;
		reporterId: number;
		claimedBy: number | null;
	};
	actor: Actor;
	distanceM: number | null;
	checkinConfig: { checkinRadiusM: number; maxDistanceM: number; minReputation: number };
}): { ok: true } | { ok: false; message: string } {
	const { report, actor, distanceM, checkinConfig } = params;

	if (report.status !== 'cleaned' && report.status !== 'overdue_verification') {
		return { ok: false, message: 'Laporan belum menunggu verifikasi.' };
	}
	if (report.reporterId === actor.id) {
		return { ok: false, message: 'Pelapor tidak boleh memverifikasi laporannya sendiri.' };
	}
	if (report.claimedBy === actor.id) {
		return { ok: false, message: 'Pembersih tidak boleh memverifikasi laporannya sendiri.' };
	}
	if (actor.reputation < checkinConfig.minReputation) {
		return {
			ok: false,
			message: `Reputasi minimal ${checkinConfig.minReputation} untuk memverifikasi. Reputasimu saat ini ${actor.reputation}.`
		};
	}
	if (distanceM == null) {
		return { ok: false, message: 'Aktifkan lokasi perangkat untuk memverifikasi.' };
	}
	if (distanceM > checkinConfig.maxDistanceM) {
		return {
			ok: false,
			message: `Jarakmu terlalu jauh dari titik laporan (maksimal ${Math.round(checkinConfig.maxDistanceM / 1000)} km).`
		};
	}
	if (distanceM > checkinConfig.checkinRadiusM) {
		return {
			ok: false,
			message: `Kamu harus berada dalam radius ${checkinConfig.checkinRadiusM} m dari titik laporan untuk memverifikasi.`
		};
	}
	return { ok: true };
}
