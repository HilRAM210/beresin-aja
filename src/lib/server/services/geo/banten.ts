import { DomainError } from '../../errors';

/**
 * Polygon wilayah operasional Provinsi Banten (sederhana, dipakai untuk gate laporan).
 *
 * CATATAN: ini poligon yang disederhanakan (outline pesisir + perbatasan utama).
 * Untuk produksi, ganti dengan GeoJSON resmi provinsi bila akurasi batas kota/kabupaten
 * dibutuhkan — struktur konsumennya sama (daftar [lng, lat]).
 *
 * Format: array [lng, lat] (GeoJSON convention), urutan searah jarum jam.
 */
const BANTEN_MAINLAND: Array<[number, number]> = [
	// Merak / ujung barat laut
	[105.98, -5.9],
	[106.05, -5.93],
	// Pantai utara menuju Tangerang
	[106.3, -5.97],
	[106.55, -6.02],
	// Perbatasan timur (dengan Jakarta & Jabar)
	[106.73, -6.12],
	[106.8, -6.35],
	[106.78, -6.55],
	[106.55, -6.85],
	// Pantai selatan (Pandeglang, Lebak)
	[106.2, -6.8],
	[106.0, -6.86],
	[105.75, -6.83],
	// Ujung Kulon / barat daya
	[105.22, -6.78],
	[105.3, -6.6],
	// Pantai barat menuju Anyer
	[105.85, -6.35],
	[105.85, -6.2],
	[105.88, -6.05],
	[105.98, -5.9]
];

// Pulau kecil yang masuk wilayah Banten (Sangiang, Panaitan) — support MultiPolygon.
const BANTEN_ISLANDS: Array<Array<[number, number]>> = [
	[
		[105.83, -5.93],
		[105.87, -5.93],
		[105.87, -5.97],
		[105.83, -5.97],
		[105.83, -5.93]
	],
	[
		[105.16, -6.6],
		[105.24, -6.6],
		[105.24, -6.7],
		[105.16, -6.7],
		[105.16, -6.6]
	]
];

const POLYGONS: Array<Array<[number, number]>> = [BANTEN_MAINLAND, ...BANTEN_ISLANDS];

// Bbox precheck (hemat hitung ray-casting)
const BBOX = { minLng: 105.16, maxLng: 106.8, minLat: -6.86, maxLat: -5.9 };

/** Point-in-polygon ray casting untuk satu ring [lng, lat]. */
function pointInRing(lng: number, lat: number, ring: Array<[number, number]>): boolean {
	let inside = false;
	for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
		const [xi, yi] = ring[i];
		const [xj, yj] = ring[j];
		const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
		if (intersect) inside = !inside;
	}
	return inside;
}

/** True bila titik GPS berada di dalam wilayah operasional Banten. */
export function isInBanten(lat: number, lng: number): boolean {
	if (lat < BBOX.minLat || lat > BBOX.maxLat || lng < BBOX.minLng || lng > BBOX.maxLng) {
		return false;
	}
	return POLYGONS.some((ring) => pointInRing(lng, lat, ring));
}

/** True bila titik diizinkan oleh konfigurasi wilayah laporan. */
export function isAllowedReportArea(
	lat: number,
	lng: number,
	opts: { allowBanten: boolean; allowOutsideBanten: boolean }
): boolean {
	return isInBanten(lat, lng) ? opts.allowBanten : opts.allowOutsideBanten;
}

/** Pesan penolakan sesuai sisi wilayah titiknya. */
export function outOfAreaMessage(inBanten: boolean): string {
	return inBanten
		? 'Wilayah Banten saat ini tidak menerima laporan.'
		: 'Lokasi di luar wilayah operasional Banten. Beresin Aja baru beroperasi di Provinsi Banten.';
}
