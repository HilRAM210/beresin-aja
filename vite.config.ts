import adapter from '@sveltejs/adapter-node';
import { sveltekit } from '@sveltejs/kit/vite';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
	// Hanya untuk dev/preview lokal: izinkan host tunnel (mis. *.trycloudflare.com)
	// agar HP Android bisa mengakses app lewat HTTPS tanpa adb reverse (SW + kamera butuh secure context).
	server: { allowedHosts: true },
	preview: { allowedHosts: true },
	plugins: [
		tailwindcss(),
		sveltekit({
			// Saat ORIGIN di-set ke domain tunnel tetap, izinkan submit form dari build lokal
			// (localhost:5500) agar tetap bisa dites tanpa lewat tunnel.
			csrf: {
				trustedOrigins: ['http://localhost:5500', 'http://127.0.0.1:5500']
			},
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// Deploy target: Node long-running (VPS) — wajib adapter-node karena scheduler cron
			// berjalan in-process via init hook (lihat docs/plans/00-overview.md §9.7).
			adapter: adapter({ out: 'build', precompress: true })
		})
	]
});
