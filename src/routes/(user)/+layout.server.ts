import type { LayoutServerLoad } from './$types';
import { requireUserArea } from '#lib/server/auth/guards';

/**
 * Semua halaman warga butuh login sebagai role `user` (PRD §2.2).
 * Petugas/admin diarahkan ke home panelnya (`/petugas` / `/admin`).
 */
export const load: LayoutServerLoad = () => {
	const user = requireUserArea();
	return { user };
};
