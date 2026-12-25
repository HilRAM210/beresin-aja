/**
 * Helper murni (tanpa env) untuk menentukan origin & redirect URI OAuth Google
 * dari request yang sedang berjalan — supaya redirect URI cocok dengan alamat yang
 * dibuka browser (localhost, LAN, tunnel HTTPS, atau domain tetap via override).
 */

const CALLBACK_PATH = '/auth/google/callback';

/** Origin publik dari request (hormati x-forwarded-proto/host dari reverse proxy/tunnel). */
export function requestOrigin(url: URL, request: Request): string {
	const protoHeader = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim().toLowerCase();
	const hostHeader = request.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
	const scheme =
		protoHeader === 'https' || protoHeader === 'http' ? protoHeader : url.protocol.slice(0, -1);
	const host = hostHeader || url.host;
	return `${scheme}://${host}`;
}

/** Redirect URI: pakai `override` (env GOOGLE_REDIRECT_URI) bila diisi, selain itu dari origin request. */
export function resolveGoogleRedirectUri(
	url: URL,
	request: Request,
	override?: string | null
): string {
	const fixed = override?.trim();
	return fixed || `${requestOrigin(url, request)}${CALLBACK_PATH}`;
}
