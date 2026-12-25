/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { self } from '$app/service-worker';
import { dev, version } from '$app/env';
import { immutable, assets } from '$app/manifest';
import { asset } from '$app/paths';

/**
 * Service worker Beresin Aja (Fase 8 — PWA shell caching, lihat docs/plans/04-phase-implementation.md).
 *
 * Strategi (sengaja minimal — offline queue foto = v1.1, PRD §2.5):
 * - Precache aset build (immutable/hashed) + file `static/` + halaman `/offline` saat install → cache-first.
 * - Navigasi halaman: network-only; bila offline → `/offline` (HTML tidak di-cache: bisa basi / bocor data user).
 * - GET lain (data `__data.json`, `/api/*`, presigned R2, Google Maps) tidak disentuh — selalu jaringan.
 * - POST/form action/upload tidak disentuh.
 *
 * Di dev server SW no-op (Kit hanya mem-bundle SW untuk build produksi).
 */

const CACHE = `beresin-aja-${version}`;
const OFFLINE_URL = '/offline';

// `immutable` tidak masuk tipe AssetPath (file hashed build) → prefix `/` (app ini tanpa paths.base)
const PRECACHE = [
	...immutable.map((a) => `/${a.path}`),
	...assets.map((a) => asset(a.path)),
	OFFLINE_URL
];
const PRECACHE_SET = new Set(PRECACHE);

if (!dev) {
	self.addEventListener('install', (event) => {
		event.waitUntil(
			(async () => {
				const cache = await caches.open(CACHE);
				// addAll gagal total bila 1 URL gagal → tambah satu per satu (best-effort)
				await Promise.all(
					PRECACHE.map((url) => cache.add(url).catch(() => undefined))
				);
				await self.skipWaiting();
			})()
		);
	});

	self.addEventListener('activate', (event) => {
		event.waitUntil(
			(async () => {
				for (const key of await caches.keys()) {
					if (key.startsWith('beresin-aja-') && key !== CACHE) await caches.delete(key);
				}
				await self.clients.claim();
			})()
		);
	});

	self.addEventListener('fetch', (event) => {
		const request = event.request;
		if (request.method !== 'GET') return;

		const url = new URL(request.url);
		if (url.origin !== self.location.origin) return; // R2 / Google Maps / AI → default browser

		// Aset precache → cache-first
		if (PRECACHE_SET.has(url.pathname)) {
			event.respondWith(
				(async () => {
					const cache = await caches.open(CACHE);
					const cached = await cache.match(url.pathname);
					if (cached) return cached;
					return fetch(request);
				})()
			);
			return;
		}

		// Navigasi halaman → network-only, fallback halaman offline saat offline
		if (request.mode === 'navigate') {
			event.respondWith(
				(async () => {
					try {
						return await fetch(request);
					} catch {
						const cache = await caches.open(CACHE);
						const offline = await cache.match(OFFLINE_URL);
						if (offline) return offline;
						return new Response('Offline', { status: 503 });
					}
				})()
			);
		}
		// GET lain: tidak di-intercept (data user harus live; jangan cache __data.json / /api)
	});
}
