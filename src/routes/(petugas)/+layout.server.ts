import type { LayoutServerLoad } from './$types';
import { requireRole } from '#lib/server/auth/guards';

/** Panel petugas: role `petugas` atau `admin` (dicek di server). */
export const load: LayoutServerLoad = () => {
	const user = requireRole('petugas');
	return { user };
};
