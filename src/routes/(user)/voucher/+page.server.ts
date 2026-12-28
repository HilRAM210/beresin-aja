import { fail } from '@sveltejs/kit';
import { requireUserArea } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { hit } from '#lib/server/auth/rate-limit';
import { listUserRedemptions, listVoucherCatalog, redeemVoucher } from '#lib/server/services/voucher/redeem';
import { getUserSummary } from '#lib/server/services/reports/user';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const user = requireUserArea();
	const [catalog, redemptions, summary] = await Promise.all([
		listVoucherCatalog(),
		listUserRedemptions(user.id),
		getUserSummary(user.id)
	]);
	return { user, catalog, redemptions, summary };
};

export const actions: Actions = {
	redeem: async ({ request }) => {
		const actor = requireUserArea();
		const limit = hit(`redeem:${actor.id}`, 10, 10 * 60 * 1000);
		if (!limit.allowed) {
			return fail(429, {
				message: `Terlalu banyak percobaan penukaran. Coba lagi dalam ${limit.retryAfterSec} detik.`
			});
		}
		const form = await request.formData();
		const voucherId = Number(form.get('voucherId'));
		if (!Number.isInteger(voucherId) || voucherId <= 0) {
			return fail(400, { message: 'Voucher tidak valid.' });
		}
		try {
			const out = await redeemVoucher(actor, voucherId);
			return {
				ok: true,
				voucherName: out.voucherName,
				code: out.code,
				pointsSpent: out.pointsSpent,
				remainingBalance: out.remainingBalance
			};
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
