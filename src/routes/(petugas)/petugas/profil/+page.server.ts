import { requireRole } from '#lib/server/auth/guards';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = () => {
	const user = requireRole('petugas');
	return { user };
};
