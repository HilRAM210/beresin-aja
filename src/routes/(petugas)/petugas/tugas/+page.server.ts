import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { requireRole } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { getConfig } from '#lib/server/services/config';
import { claimReport, releaseExpiredClaims } from '#lib/server/services/reports/claim';
import { listClaimableReports, listMyTasks } from '#lib/server/services/reports/queries';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const actor = requireRole('petugas');
	// Bersihkan klaim kedaluwarsa global sebelum menampilkan tugas (fallback ringan sebelum cron Fase 7)
	await releaseExpiredClaims();
	const [tasks, available, photoRadiusM, maxPhotos] = await Promise.all([
		listMyTasks(actor.id),
		listClaimableReports(actor.id),
		getConfig('photo_radius_m'),
		getConfig('max_photos_per_report')
	]);
	return { tasks, available, limits: { photoRadiusM, maxPhotos } };
};

export const actions: Actions = {
	claim: async ({ request }) => {
		const actor = requireRole('petugas');
		const rateGate = limitAction('petugas-claim', actor.id, 30, 600000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		if (!reportId) return fail(400, { message: 'Data laporan tidak ditemukan.' });
		try {
			const out = await claimReport(actor, reportId);
			return {
				ok: true,
				message: `Laporan #${out.reportId} berhasil diklaim. Selesaikan sebelum batas klaim berakhir.`
			};
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
