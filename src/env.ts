import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Connection string PostgreSQL (lokal atau Neon)'
	},

	// Google OAuth2 — server-only
	GOOGLE_CLIENT_ID: {
		description: 'Client ID dari Google Cloud Console'
	},
	GOOGLE_CLIENT_SECRET: {
		description: 'Client secret OAuth2 Google (jangan diekspos ke browser)'
	},
	GOOGLE_REDIRECT_URI: {
		description: 'Redirect URI OAuth2, mis. http://localhost:5173/auth/google/callback'
	},

	// Google Maps — dipakai di browser
	GOOGLE_MAPS_API_KEY: {
		public: true,
		description: 'API key Google Maps untuk peta'
	},

	// Cloudflare R2 (S3 API) — server-only
	CLOUDFLARE_ACCOUNT_ID: {},
	CLOUDFLARE_API_TOKEN: {},
	R2_ACCOUNT_ID: {},
	R2_ACCESS_KEY_ID: {},
	R2_SECRET_ACCESS_KEY: {
		description: 'Secret key R2 (jangan diekspos ke browser)'
	},
	R2_BUCKET: {},
	R2_ENDPOINT: {},

	// URL publik file di R2 — dipakai di browser untuk menampilkan gambar
	R2_PUBLIC_URL: {
		public: true
	}
});
