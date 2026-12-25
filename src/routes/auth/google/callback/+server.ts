import { redirect, type RequestHandler } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { dev } from '$app/env';
import { db } from '#lib/server/db/index';
import { users } from '#lib/server/db/schema';
import { exchangeCode, googleRedirectUri, type GoogleUser } from '#lib/server/auth/google';
import { createSession, SESSION_COOKIE } from '#lib/server/auth/session';
import { homeFor } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';

/** Callback OAuth Google: verifikasi state, tukar code, link/buat akun (1 email = 1 akun), buat sesi. */
export const GET: RequestHandler = async ({ url, cookies, request }) => {
	const failToLogin = (code: string) => redirect(303, `/login?error=${code}`);

	const state = url.searchParams.get('state');
	const savedState = cookies.get('google_oauth_state');
	cookies.delete('google_oauth_state', { path: '/' });
	if (!state || !savedState || state !== savedState) return failToLogin('google_state');

	const code = url.searchParams.get('code');
	if (!code) return failToLogin('google_failed');

	let googleUser: GoogleUser;
	try {
		googleUser = await exchangeCode(code, googleRedirectUri(url, request));
	} catch (err) {
		if (isDomainError(err)) return failToLogin('google_failed');
		throw err;
	}

	// Email terverifikasi = syarat linking (PRD §2.4 poin 9)
	if (!googleUser.emailVerified) return failToLogin('google_unverified');

	let user = (
		await db.select().from(users).where(eq(users.googleSub, googleUser.sub)).limit(1)
	)[0];

	if (!user) {
		// Cari akun manual dengan email sama → link google_sub
		const byEmail = (
			await db.select().from(users).where(eq(users.email, googleUser.email)).limit(1)
		)[0];
		if (byEmail) {
			user = (
				await db
					.update(users)
					.set({ googleSub: googleUser.sub, updatedAt: new Date() })
					.where(eq(users.id, byEmail.id))
					.returning()
			)[0];
		} else {
			user = (
				await db
					.insert(users)
					.values({
						email: googleUser.email,
						name: googleUser.name,
						googleSub: googleUser.sub,
						role: 'user'
					})
					.returning()
			)[0];
		}
	}

	if (user.isBlocked) return failToLogin('blocked');

	const { token, expiresAt } = await createSession(user.id);
	cookies.set(SESSION_COOKIE, token, {
		path: '/',
		httpOnly: true,
		sameSite: 'lax',
		secure: !dev,
		expires: expiresAt
	});

	redirect(303, homeFor(user.role));
};
