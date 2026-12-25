import { describe, expect, it } from 'vitest';
import { requestOrigin, resolveGoogleRedirectUri } from './google-redirect';

function req(url: string, headers: Record<string, string> = {}): Request {
	return new Request(url, { headers });
}

describe('requestOrigin', () => {
	it('local http: pakai protocol+host dari URL', () => {
		const url = new URL('http://localhost:5173/auth/google');
		expect(requestOrigin(url, req(url.href))).toBe('http://localhost:5173');
	});

	it('tunnel https: pakai x-forwarded-proto/host dari proxy', () => {
		const url = new URL('http://localhost:4173/auth/google');
		const origin = requestOrigin(
			url,
			req(url.href, {
				'x-forwarded-proto': 'https',
				'x-forwarded-host': 'abc.trycloudflare.com'
			})
		);
		expect(origin).toBe('https://abc.trycloudflare.com');
	});

	it('x-forwarded-proto multi-nilai → ambil yang pertama; proto aneh diabaikan', () => {
		const url = new URL('https://app.example.id/auth/google');
		expect(requestOrigin(url, req(url.href, { 'x-forwarded-proto': 'https, http' }))).toBe(
			'https://app.example.id'
		);
		expect(requestOrigin(url, req(url.href, { 'x-forwarded-proto': 'javascript' }))).toBe(
			'https://app.example.id'
		);
	});
});

describe('resolveGoogleRedirectUri', () => {
	it('tanpa override → turunkan dari origin request', () => {
		const url = new URL('http://localhost:5173/auth/google');
		expect(resolveGoogleRedirectUri(url, req(url.href))).toBe(
			'http://localhost:5173/auth/google/callback'
		);
	});

	it('override env (domain tetap) menang atas origin request', () => {
		const url = new URL('http://localhost:5173/auth/google');
		expect(resolveGoogleRedirectUri(url, req(url.href), 'https://beresinaja.id/auth/google/callback')).toBe(
			'https://beresinaja.id/auth/google/callback'
		);
	});

	it('override kosong/spasi → fallback ke origin request', () => {
		const url = new URL('https://abc.trycloudflare.com/auth/google');
		expect(resolveGoogleRedirectUri(url, req(url.href), '   ')).toBe(
			'https://abc.trycloudflare.com/auth/google/callback'
		);
	});
});
