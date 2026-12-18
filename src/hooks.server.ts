import type { Handle } from '@sveltejs/kit/hooks';
import {
	SESSION_COOKIE,
	cleanupExpiredSessions,
	destroySession,
	getUserBySessionToken
} from './lib/server/auth/session';

/** Isi `event.locals.user` dari cookie sesi; sesi tidak valid/diblokir dibersihkan. */
export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE);
	if (token) {
		const user = await getUserBySessionToken(token);
		if (user) {
			event.locals.user = user;
		} else {
			// Sesi tidak valid ATAU user terblokir (AC: sesi aktif langsung ditolak)
			await destroySession(token);
			event.cookies.delete(SESSION_COOKIE, { path: '/' });
		}
	}
	return resolve(event);
};

/** Dijalankan sekali saat server start (SvelteKit 3 `init` hook). */
export async function init(): Promise<void> {
	// Bersihkan sesi kedaluwarsa setiap jam (Fase 7 akan memindahkan ini ke cron penuh)
	await cleanupExpiredSessions();
	setInterval(() => {
		void cleanupExpiredSessions();
	}, 60 * 60 * 1000);
}
