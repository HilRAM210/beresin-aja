import { fail } from '@sveltejs/kit';
import { requireRole } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { claimReport } from '#lib/server/services/reports/claim';
import { listClaimableReports, listMyTasks } from '#lib/server/services/reports/queries';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const actor = requireRole('petugas');
	const [tasks, available] = await Promise.all([
		listMyTasks(actor.id),
		listClaimableReports(actor.id)
	]);
	return { tasks, available };
};

export const actions: Actions = {
	claim: async ({ request }) => {
		const actor = requireRole('petugas');
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		if (!reportId) return fail(400, { message: 'Laporan tidak valid.' });
		try {
			const out = await claimReport(actor, reportId);
			return {
				ok: true,
				message: `Laporan #${out.reportId} berhasil diklaim. Selesaikan sebelum batas waktu claim.`
			};
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
