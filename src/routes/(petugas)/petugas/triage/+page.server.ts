import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { requireRole } from '#lib/server/auth/guards';
import { DomainError, isDomainError } from '#lib/server/errors';
import { getReportDetail, listTriageQueue } from '#lib/server/services/reports/queries';
import { isBracket, setManualBracket, triageReport } from '#lib/server/services/reports/triage';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null): string {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ url }) => {
	requireRole('petugas');
	const q = url.searchParams.get('q')?.trim() ?? '';
	const filter = url.searchParams.get('filter') ?? 'all';
	const detailId = Number(url.searchParams.get('id'));

	const all = await listTriageQueue({ q });
	const rows =
		filter === 'urgent'
			? all.filter((r) => r.slaOverdue)
			: filter === 'normal'
				? all.filter((r) => !r.slaOverdue)
				: all;
	const detail = detailId ? await getReportDetail(detailId, { includeHidden: false }) : null;

	return {
		rows,
		detail,
		counts: { all: all.length, urgent: all.filter((r) => r.slaOverdue).length },
		filters: { q, filter }
	};
};

function failFromError(err: unknown) {
	if (isDomainError(err)) return fail(err.status, { message: err.message });
	throw err;
}

export const actions: Actions = {
	valid: async ({ request }) => {
		const actor = requireRole('petugas');
		const rateGate = limitAction('petugas-triage-valid', actor.id, 60, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const bracketRaw = clean(form.get('bracketManual'));
		if (!reportId) return fail(400, { message: 'Data laporan tidak ditemukan.' });
		let bracketManual: 'ringan' | 'sedang' | 'berat' | null = null;
		if (bracketRaw) {
			if (!isBracket(bracketRaw)) return fail(400, { message: 'Tingkat volume tidak dikenal.' });
			bracketManual = bracketRaw;
		}

		try {
			await triageReport(actor, reportId, {
				decision: 'valid',
				bracketManual
			});
			return { ok: true, message: 'Laporan ditandai sah dan terbuka untuk diklaim.' };
		} catch (err) {
			return failFromError(err);
		}
	},

	invalid: async ({ request }) => {
		const actor = requireRole('petugas');
		const rateGate = limitAction('petugas-triage-invalid', actor.id, 60, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const reason = clean(form.get('reason'));
		const note = clean(form.get('note'));
		if (!reportId) return fail(400, { message: 'Data laporan tidak ditemukan.' });
		if (reason.length < 3) return fail(400, { message: 'Alasan penolakan wajib diisi.' });
		try {
			await triageReport(actor, reportId, { decision: 'invalid', reason, note });
			return { ok: true, message: 'Laporan ditandai tidak sah. Poin pelapor dibatalkan.' };
		} catch (err) {
			return failFromError(err);
		}
	},

	setBracket: async ({ request }) => {
		const actor = requireRole('petugas');
		const rateGate = limitAction('petugas-triage-bracket', actor.id, 60, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const bracket = clean(form.get('bracketManual'));
		if (!reportId || !isBracket(bracket)) return fail(400, { message: 'Tingkat volume tidak dikenal.' });
		try {
			await setManualBracket(actor, reportId, bracket);
			return { ok: true, message: 'Tingkat volume disimpan sebagai estimasi pengganti.' };
		} catch (err) {
			if (err instanceof DomainError && isDomainError(err)) return failFromError(err);
			throw err;
		}
	}
};
