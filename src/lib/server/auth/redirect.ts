import type { SessionUser } from './session';

type Role = SessionUser['role'];

/**
 * Sanitasi path redirect internal:
 * - wajib diawali satu `/` (tolak `//host`, `/\host`);
 * - tolak halaman auth (login/register/logout/auth/*) agar tidak loop.
 */
export function sanitizeInternalPath(target: string | null | undefined): string | null {
	if (!target) return null;
	if (!target.startsWith('/') || target.startsWith('//')) return null;
	if (target.startsWith('/\\')) return null;
	const pathOnly = target.split(/[?#]/)[0];
	if (pathOnly === '/login' || pathOnly === '/register' || pathOnly === '/logout') return null;
	if (pathOnly === '/auth' || pathOnly.startsWith('/auth/')) return null;
	return target;
}

/**
 * Tujuan setelah login sesuai role.
 *
 * `redirectTo` hanya dihormati bila masih satu area dengan role user:
 * - admin   : `/admin...` atau `/petugas...`, selain itu `/admin`
 * - petugas : `/petugas...`, selain itu `/petugas`
 * - user    : path non-admin/petugas, selain itu `/`
 *
 * Mencegah kasus "login dari /login?redirectTo=/ lalu admin/petugas mendarat di
 * layout user mobile-first".
 */
export function resolvePostLoginTarget(role: Role, redirectTo: string | null | undefined): string {
	const target = sanitizeInternalPath(redirectTo);

	if (role === 'admin') {
		if (
			target &&
			(target === '/admin' ||
				target.startsWith('/admin/') ||
				target === '/petugas' ||
				target.startsWith('/petugas/'))
		) {
			return target;
		}
		return '/admin';
	}

	if (role === 'petugas') {
		if (target && (target === '/petugas' || target.startsWith('/petugas/'))) return target;
		return '/petugas';
	}

	// role user
	if (target) {
		const pathOnly = target.split(/[?#]/)[0];
		if (
			pathOnly === '/admin' ||
			pathOnly.startsWith('/admin/') ||
			pathOnly === '/petugas' ||
			pathOnly.startsWith('/petugas/')
		) {
			return '/';
		}
		return target;
	}
	return '/';
}
