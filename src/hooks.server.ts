import type { Handle } from '@sveltejs/kit/hooks';
import {
	SESSION_COOKIE,
	cleanupExpiredSessions,
	destroySession,
	getUserBySessionToken
} from './lib/server/auth/session';
import { closeDb } from './lib/server/db/index';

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
	const timer = setInterval(() => {
		void cleanupExpiredSessions();
	}, 60 * 60 * 1000);
	// Jangan menahan event loop saat adapter-node graceful shutdown (Ctrl+C / SIGTERM):
	// tanpa unref(), proses tetap hidup walau listener HTTP sudah ditutup.
	timer.unref();
	process.once('sveltekit:shutdown', () => {
		clearInterval(timer);
		// Tutup pool DB; tanpa ini koneksi idle postgres menahan event loop tetap hidup.
		void closeDb().catch(() => {});
	});
}
