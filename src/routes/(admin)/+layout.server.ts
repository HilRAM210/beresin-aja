import type { LayoutServerLoad } from './$types';
import { requireRole } from '#lib/server/auth/guards';

/** Panel admin: hanya role `admin` (dicek di server). */
export const load: LayoutServerLoad = () => {
	const user = requireRole('admin');
	return { user };
};
