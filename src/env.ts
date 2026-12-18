import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  DATABASE_URL: {
    description: "Connection string PostgreSQL (lokal atau Neon)",
  },
});
