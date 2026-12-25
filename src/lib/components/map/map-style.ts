/**
 * Gaya peta "clean" untuk Beresin Aja: fokus ke titik laporan.
 * - Semua POI (restoran, toko, bangunan, wisata, parkir, dll.) disembunyikan.
 * - Transit (halte/stasiun) disembunyikan.
 * - Jalan, nama jalan, dan nama wilayah tetap tampil sebagai konteks navigasi.
 */
export const CLEAN_MAP_STYLE = [
	{ featureType: 'poi', stylers: [{ visibility: 'off' }] },
	{ featureType: 'transit', stylers: [{ visibility: 'off' }] },
	{ featureType: 'transit.station', stylers: [{ visibility: 'off' }] },
	{ featureType: 'transit.line', stylers: [{ visibility: 'off' }] }
];
