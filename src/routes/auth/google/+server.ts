import { redirect, type RequestHandler } from '@sveltejs/kit';
import { randomBytes } from 'node:crypto';
import { googleAuthUrl } from '#lib/server/auth/google';

/** Mulai alur OAuth Google: set state cookie pendek lalu redirect ke consent Google. */
export const GET: RequestHandler = ({ cookies }) => {
	const state = randomBytes(16).toString('hex');
	cookies.set('google_oauth_state', state, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		maxAge: 600 // 10 menit
	});
	redirect(302, googleAuthUrl(state), { external: true });
};
