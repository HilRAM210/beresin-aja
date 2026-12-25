import {
	GOOGLE_CLIENT_ID,
	GOOGLE_CLIENT_SECRET,
	GOOGLE_REDIRECT_URI
} from '$app/env/private';
import { DomainError } from '../errors';
import { resolveGoogleRedirectUri, requestOrigin } from './google-redirect';

export { requestOrigin };

export interface GoogleUser {
	sub: string;
	email: string;
	name: string;
	emailVerified: boolean;
}

/**
 * Redirect URI OAuth2: pakai env `GOOGLE_REDIRECT_URI` bila diisi (domain tetap),
 * selain itu turunkan dari origin request (`{origin}/auth/google/callback`).
 */
export function googleRedirectUri(url: URL, request: Request): string {
	return resolveGoogleRedirectUri(url, request, GOOGLE_REDIRECT_URI);
}

/** URL consent Google (authorization code flow). */
export function googleAuthUrl(state: string, redirectUri: string): string {
	const params = new URLSearchParams({
		client_id: GOOGLE_CLIENT_ID,
		redirect_uri: redirectUri,
		response_type: 'code',
		scope: 'openid email profile',
		state,
		prompt: 'select_account'
	});
	return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

/** Tukar authorization code → userinfo Google. `redirectUri` harus sama persis dengan saat consent. */
export async function exchangeCode(code: string, redirectUri: string): Promise<GoogleUser> {
	const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
		method: 'POST',
		headers: { 'content-type': 'application/x-www-form-urlencoded' },
		body: new URLSearchParams({
			code,
			client_id: GOOGLE_CLIENT_ID,
			client_secret: GOOGLE_CLIENT_SECRET,
			redirect_uri: redirectUri,
			grant_type: 'authorization_code'
		})
	});
	if (!tokenRes.ok) {
		throw new DomainError('google_token_failed', 'Gagal memverifikasi akun Google.', 502);
	}
	const token = (await tokenRes.json()) as { access_token?: string };
	if (!token.access_token) {
		throw new DomainError('google_token_failed', 'Token Google tidak diterima.', 502);
	}

	const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
		headers: { authorization: `Bearer ${token.access_token}` }
	});
	if (!infoRes.ok) {
		throw new DomainError('google_userinfo_failed', 'Gagal mengambil profil Google.', 502);
	}
	const info = (await infoRes.json()) as {
		sub?: string;
		email?: string;
		name?: string;
		email_verified?: boolean;
	};
	if (!info.sub || !info.email) {
		throw new DomainError('google_userinfo_incomplete', 'Profil Google tidak lengkap.', 502);
	}

	return {
		sub: info.sub,
		email: info.email.toLowerCase(),
		name: info.name ?? info.email.split('@')[0],
		emailVerified: info.email_verified === true
	};
}
