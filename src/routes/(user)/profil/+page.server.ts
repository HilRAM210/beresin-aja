import { requireUser } from '#lib/server/auth/guards';
import { getUserSummary, listUserLedger } from '#lib/server/services/reports/user';
import { releaseExpiredClaimsLite, listMyClaimedTasks } from '#lib/server/services/reports/actions-user';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const user = requireUser();
	await releaseExpiredClaimsLite(user.id);

	const [summary, ledger, tasks] = await Promise.all([
		getUserSummary(user.id),
		listUserLedger(user.id, 30),
		listMyClaimedTasks(user.id)
	]);

	const now = Date.now();
	return {
		user,
		summary,
		ledger,
		tasks: tasks.map((t) => ({
			id: t.id,
			title: t.title,
			status: t.status,
			placeLabel: t.placeLabel,
			claimedAt: t.claimedAt,
			claimedExpiresAt: t.claimedExpiresAt,
			claimRemainingMs: t.claimedExpiresAt ? new Date(t.claimedExpiresAt).getTime() - now : null
		}))
	};
};
