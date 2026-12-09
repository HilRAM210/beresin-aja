import { defineConfig } from 'drizzle-kit';

// drizzle-kit otomatis membaca file .env
export default defineConfig({
	dialect: 'postgresql',
	schema: './src/lib/server/db/schema.ts',
	dbCredentials: {
		url: process.env.DATABASE_URL!
	}
});
