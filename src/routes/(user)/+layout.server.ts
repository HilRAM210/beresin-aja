import type { LayoutServerLoad } from './$types';
import { requireUser } from '#lib/server/auth/guards';

/** Semua halaman warga butuh login (PRD §2.2). */
export const load: LayoutServerLoad = () => {
	const user = requireUser();
	return { user };
};
