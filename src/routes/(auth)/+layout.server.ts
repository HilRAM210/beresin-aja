import type { LayoutServerLoad } from './$types';
import { homeFor } from '#lib/server/auth/guards';

/** Sudah login? Jangan tampilkan halaman login/register lagi. */
export const load: LayoutServerLoad = ({ locals }) => {
	if (locals.user) {
		// redirect dilakukan di load masing-masing page; cukup expose flag di sini
		return { loggedIn: true, home: homeFor(locals.user.role) };
	}
	return { loggedIn: false, home: '/' };
};
