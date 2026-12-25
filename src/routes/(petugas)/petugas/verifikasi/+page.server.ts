import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { requireRole } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { getReportDetail, listVerificationQueue } from '#lib/server/services/reports/queries';
import { isBracket } from '#lib/server/services/reports/triage';
import { verifyReport } from '#lib/server/services/reports/verify';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null): string {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ url }) => {
	const actor = requireRole('petugas');
	const queue = await listVerificationQueue();
	const detailId = Number(url.searchParams.get('id'));
	const detail = detailId ? await getReportDetail(detailId, { includeHidden: false }) : null;
	const detailItem = detailId ? (queue.find((q) => q.id === detailId) ?? null) : null;

	return {
		user: actor,
		queue,
		detail,
		detailItem,
		counts: {
			total: queue.length,
			overdue: queue.filter((q) => q.isOverdueStatus).length,
			escalated: queue.filter((q) => q.escalated).length
		}
	};
};

export const actions: Actions = {
	verify: async ({ request }) => {
		const actor = requireRole('petugas');
		const rateGate = limitAction('petugas-verify', actor.id, 60, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const result = clean(form.get('result'));
		const bracketRaw = clean(form.get('bracketFinal'));
		const note = clean(form.get('note'));

		if (!reportId) return fail(400, { message: 'Data laporan tidak ditemukan.' });
		if (result !== 'clean' && result !== 'rejected_after') {
			return fail(400, { message: 'Keputusan verifikasi tidak dikenal.' });
		}
		let bracketFinal: 'ringan' | 'sedang' | 'berat' | null = null;
		if (bracketRaw) {
			if (!isBracket(bracketRaw)) {
				return fail(400, { message: 'Tingkat volume tidak dikenal.' });
			}
			bracketFinal = bracketRaw;
		}

		try {
			const out = await verifyReport(actor, reportId, {
				result,
				bracketFinal,
				note
			});
			return {
				ok: true,
				message:
					out.result === 'clean'
						? out.selfVerify
							? 'Keputusan tersimpan: laporan dinyatakan bersih (verifikasi oleh pembersih yang sama). Poin tertunda sudah dicairkan.'
							: 'Keputusan tersimpan: laporan dinyatakan bersih. Poin tertunda sudah dicairkan.'
						: 'Bukti ditolak. Laporan kembali ke antrean pembersihan dan poin pembersih dibatalkan.'
			};
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
