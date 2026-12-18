import { defineConfig } from 'vitest/config';

// Catatan: alias `#lib` di-resolve otomatis dari `imports` di package.json (konvensi SvelteKit 3).
export default defineConfig({
	test: {
		environment: 'node',
		include: ['src/**/*.test.ts']
	}
});
