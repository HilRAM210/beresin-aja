import { requireUserArea } from '#lib/server/auth/guards';
import { getUserSummary, listUserLedger } from '#lib/server/services/reports/user';
import { releaseExpiredClaimsLite } from '#lib/server/services/reports/actions-user';
import { listUserRedemptions } from '#lib/server/services/voucher/redeem';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const user = requireUserArea();
	await releaseExpiredClaimsLite(user.id);

	const [summary, ledger, redemptions] = await Promise.all([
		getUserSummary(user.id),
		listUserLedger(user.id, 100),
		listUserRedemptions(user.id)
	]);
	return { user, summary, ledger, redemptions };
};
