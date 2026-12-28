import { redirect } from '@sveltejs/kit';
import { getRequestEvent } from '$app/server';
import type { SessionUser } from './session';

/** Halaman tujuan setelah login sesuai role. */
export function homeFor(role: SessionUser['role']): string {
	if (role === 'admin') return '/admin';
	if (role === 'petugas') return '/petugas';
	return '/';
}

/** User yang sedang login, atau `null`. */
export function currentUser(): SessionUser | null {
	return getRequestEvent().locals.user;
}

/**
 * Guard wajib login (PRD: semua fitur butuh login).
 * Redirect 303 ke `/login?redirectTo=...` bila belum login.
 */
export function requireUser(): SessionUser {
	const { locals, url } = getRequestEvent();
	if (!locals.user) {
		const params = new URLSearchParams({ redirectTo: url.pathname + url.search });
		redirect(303, `/login?${params}`);
	}
	return locals.user;
}

/**
 * Guard role. `petugas` juga boleh diakses admin; `admin` hanya admin.
 * Role dicek di server, bukan hanya menyembunyikan menu.
 *
 * Bila role tidak cocok, redirect ke home sesuai role user
 * (`homeFor`) — jangan ke `/` mentah, karena `/` adalah area user:
 * petugas yang membuka `/admin/...` akan nyasar ke beranda warga.
 * Untuk role `user`, `homeFor` tetap `/` seperti sebelumnya.
 */
export function requireRole(role: 'petugas' | 'admin'): SessionUser {
	const user = requireUser();
	if (role === 'petugas') {
		if (user.role !== 'petugas' && user.role !== 'admin') redirect(303, homeFor(user.role));
	} else if (user.role !== 'admin') {
		redirect(303, homeFor(user.role));
	}
	return user;
}

/**
 * Guard area user/warga (layout `(user)`): hanya role `user`.
 * Petugas/admin yang membuka halaman warga — termasuk `/` — diarahkan
 * ke home panelnya masing-masing, bukan mendarat di layout user.
 *
 * Sengaja terpisah dari `requireUser()`: endpoint bersama seperti
 * upload foto laporan (`/api/reports/[id]/photos`) juga dipakai panel
 * petugas, jadi `requireUser()` tetap mengizinkan semua role login.
 */
export function requireUserArea(): SessionUser {
	const user = requireUser();
	if (user.role !== 'user') redirect(303, homeFor(user.role));
	return user;
}
