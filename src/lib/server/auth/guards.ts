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
 */
export function requireRole(role: 'petugas' | 'admin'): SessionUser {
	const user = requireUser();
	if (role === 'petugas') {
		if (user.role !== 'petugas' && user.role !== 'admin') redirect(303, '/');
	} else if (user.role !== 'admin') {
		redirect(303, '/');
	}
	return user;
}
