import { defineEnvVars } from '@sveltejs/kit/env';

const opt = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
	DATABASE_URL: {
		description: 'Connection string PostgreSQL (lokal atau Neon)'
	},

	// Google OAuth2
	GOOGLE_CLIENT_ID: {
		description: 'Client ID OAuth2 Google'
	},
	GOOGLE_CLIENT_SECRET: {
		description: 'Client secret OAuth2 Google'
	},
	GOOGLE_REDIRECT_URI: {
		description:
			'Override redirect URI OAuth2 Google (mis. domain tetap). Kosongkan agar otomatis dari origin request (localhost / LAN / tunnel).',
		schema: opt
	},

	// Google Maps
	GOOGLE_MAPS_API_KEY: {
		description: 'API key Google Maps untuk dipakai di browser',
		public: true
	},

	// Cloudflare R2 (S3 API)
	CLOUDFLARE_ACCOUNT_ID: {
		description: 'Account ID Cloudflare'
	},
	CLOUDFLARE_API_TOKEN: {
		description: 'API token Cloudflare untuk REST API (opsional, bukan untuk S3)'
	},
	R2_ACCOUNT_ID: {
		description: 'Account ID Cloudflare untuk endpoint R2'
	},
	R2_ACCESS_KEY_ID: {
		description: 'Access Key ID token S3 Cloudflare R2'
	},
	R2_SECRET_ACCESS_KEY: {
		description: 'Secret Access Key token S3 Cloudflare R2'
	},
	R2_BUCKET: {
		description: 'Nama bucket R2'
	},
	R2_ENDPOINT: {
		description: 'Endpoint S3 API Cloudflare R2'
	},
	R2_PUBLIC_URL: {
		description: 'URL publik bucket R2 (custom domain atau r2.dev)',
		public: true
	},

	// AI estimasi bracket (OpenAI-compatible vision) — optional di fase awal
	AI_BASE_URL: {
		description: 'Base URL endpoint OpenAI-compatible (mis. https://api.openai.com/v1)',
		schema: opt
	},
	AI_API_KEY: {
		description: 'API key untuk endpoint vision AI',
		schema: opt
	},
	AI_MODEL: {
		description: 'Nama model vision untuk estimasi bracket',
		schema: opt
	},

	// Cron jobs (Fase 7) — proteksi endpoint /api/jobs/[job]
	CRON_SECRET: {
		description: 'Secret untuk memanggil endpoint cron manual (fallback)',
		schema: opt
	},

	// Seed admin
	ADMIN_EMAIL: {
		description: 'Seed admin email (dipakai script seed)',
		schema: opt
	},
	ADMIN_PASSWORD: {
		description: 'Seed admin password (dipakai script seed)',
		schema: opt
	}
});
