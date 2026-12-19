import { defineEnvVars } from "@sveltejs/kit/env";

const opt = (value: string | undefined) => value ?? '';

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "Connection string PostgreSQL (lokal atau Neon)",
  },

  // Google OAuth2
  GOOGLE_CLIENT_ID: { description: "Google OAuth client id", schema: opt },
  GOOGLE_CLIENT_SECRET: { description: "Google OAuth client secret", schema: opt },
  GOOGLE_REDIRECT_URI: { description: "Google OAuth redirect URI", schema: opt },

  // R2 / S3-compatible storage
  R2_ENDPOINT: { description: "R2 endpoint URL", schema: opt },
  R2_BUCKET: { description: "R2 bucket name", schema: opt },
  R2_ACCESS_KEY_ID: { description: "R2 access key id", schema: opt },
  R2_SECRET_ACCESS_KEY: { description: "R2 secret access key", schema: opt },

  // AI (optional)
  AI_BASE_URL: { description: "AI base URL (OpenAI-compatible)", schema: opt },
  AI_API_KEY: { description: "AI API key", schema: opt },
  AI_MODEL: { description: "AI model name", schema: opt },

  // Jobs/admin
  CRON_SECRET: { description: "Shared secret for /api/jobs fallback", schema: opt },
  ADMIN_EMAIL: { description: "Seed admin email (dipakai script seed)", schema: opt },
  ADMIN_PASSWORD: { description: "Seed admin password (dipakai script seed)", schema: opt }
});
