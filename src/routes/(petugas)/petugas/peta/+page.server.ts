import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { requireRole } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { claimReport } from '#lib/server/services/reports/claim';
import { getReportDetail, listMapReports } from '#lib/server/services/reports/queries';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const actor = requireRole('petugas');
	const detailId = Number(url.searchParams.get('id'));
	const [rows, detail] = await Promise.all([
		listMapReports(),
		detailId ? getReportDetail(detailId, { includeHidden: false }) : Promise.resolve(null)
	]);
	return { rows, detail, user: actor };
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
