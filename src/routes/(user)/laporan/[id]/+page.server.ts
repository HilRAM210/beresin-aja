import { fail } from '@sveltejs/kit';
import { requireUserArea } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { hit } from '#lib/server/auth/rate-limit';
import { getUserReportView, getUserSummary } from '#lib/server/services/reports/user';
import { claimReportAsUser, verifyReportAsUser } from '#lib/server/services/reports/actions-user';
import { parseInput, verifyInputSchema } from '#lib/server/services/reports/schemas';
import { isBracket } from '#lib/server/services/reports/triage';
import type { Actions, PageServerLoad } from './$types';

function failFromError(err: unknown) {
	if (isDomainError(err)) return fail(err.status, { message: err.message });
	throw err;
}

export const load: PageServerLoad = async ({ params, url }) => {
	const user = requireUserArea();
	const reportId = Number(params.id);
	if (!Number.isInteger(reportId) || reportId <= 0) {
		return { notFound: true as const, reportId: null, user };
	}

	const lat = Number(url.searchParams.get('lat'));
	const lng = Number(url.searchParams.get('lng'));
	const position = Number.isFinite(lat) && Number.isFinite(lng) && lat !== 0 && lng !== 0 ? { lat, lng } : null;

	const [view, summary] = await Promise.all([
		getUserReportView(reportId, user, position),
		getUserSummary(user.id)
	]);
	if (!view) return { notFound: true as const, reportId, user };

	// Info profil user untuk panel verifikasi/claim (poin, balance)
	return {
		notFound: false as const,
		reportId,
		view,
		summary,
		user
	};
};

export const actions: Actions = {
	claim: async ({ params }) => {
		const actor = requireUserArea();
		const reportId = Number(params.id);
		if (!reportId) return fail(400, { message: 'Laporan tidak valid.' });
		const limit = hit(`claim:${actor.id}`, 20, 10 * 60 * 1000);
		if (!limit.allowed) {
			return fail(429, { message: `Terlalu banyak aksi klaim. Coba lagi dalam ${limit.retryAfterSec} detik.` });
		}
		try {
			const out = await claimReportAsUser(actor, reportId);
			return {
				ok: true,
				action: 'claim' as const,
				message: `Laporan #${out.reportId} berhasil diklaim. Unggah foto sebelum dibersihkan di lokasi, lalu bersihkan dan unggah foto sesudahnya.`
			};
		} catch (err) {
			return failFromError(err);
		}
	},

	verify: async ({ request, params }) => {
		const actor = requireUserArea();
		const reportId = Number(params.id);
		if (!reportId) return fail(400, { message: 'Laporan tidak valid.' });
		const limit = hit(`verify:${actor.id}`, 20, 10 * 60 * 1000);
		if (!limit.allowed) {
			return fail(429, { message: `Terlalu banyak aksi verifikasi. Coba lagi dalam ${limit.retryAfterSec} detik.` });
		}

		const form = await request.formData();
		const bracketRaw = String(form.get('bracketFinal') ?? '').trim();
		const parsed = parseInput(verifyInputSchema, {
			result: String(form.get('result') ?? ''),
			bracketFinal: bracketRaw ? bracketRaw : null,
			note: String(form.get('note') ?? '')
		});
		if (!parsed.ok) return fail(400, { message: parsed.message });

		const checkLat = Number(form.get('checkinLat'));
		const checkLng = Number(form.get('checkinLng'));
		if (!Number.isFinite(checkLat) || !Number.isFinite(checkLng)) {
			return fail(400, { message: 'Check-in GPS harus dilakukan di lokasi sebelum verifikasi.' });
		}

		if (parsed.output.bracketFinal != null && !isBracket(parsed.output.bracketFinal)) {
			return fail(400, { message: 'Tingkat volume akhir tidak valid.' });
		}

		try {
			const out = await verifyReportAsUser(actor, reportId, {
				result: parsed.output.result,
				bracketFinal: parsed.output.bracketFinal ?? null,
				note: parsed.output.note ?? '',
				checkin: { lat: checkLat, lng: checkLng }
			});
			return {
				ok: true,
				action: 'verify' as const,
				message:
					out.result === 'clean'
						? 'Laporan dinyatakan bersih. Semua poin sudah cair ke saldo tersedia.'
						: 'Bukti sesudah dibersihkan ditolak. Laporan kembali terbuka untuk diklaim ulang.'
			};
		} catch (err) {
			return failFromError(err);
		}
	}
};
