import { requireRole } from '#lib/server/auth/guards';
import { listMyAudit } from '#lib/server/services/reports/queries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const actor = requireRole('petugas');
	const rows = await listMyAudit(actor.id, 100);
	return { rows };
};
