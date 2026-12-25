/** Helper geografis sisi klien (tidak boleh impor modul server). */

export function distanceMeters(
	a: { lat: number; lng: number },
	b: { lat: number; lng: number }
): number {
	const R = 6371000;
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const s =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export interface ClientPosition {
	lat: number;
	lng: number;
	accuracy?: number;
}

/**
 * Ambil posisi GPS browser. `fresh = true` → maximumAge 0 (untuk check-in verifikasi).
 * Reject dengan pesan yang bisa ditampilkan bila tidak didukung / ditolak.
 */
export function getClientPosition(opts: { fresh?: boolean } = {}): Promise<ClientPosition> {
	return new Promise((resolve, reject) => {
		if (typeof navigator === 'undefined' || !navigator.geolocation) {
			reject(new Error('Browser ini tidak mendukung GPS. Aktifkan layanan lokasi.'));
			return;
		}
		navigator.geolocation.getCurrentPosition(
			(pos) =>
				resolve({
					lat: pos.coords.latitude,
					lng: pos.coords.longitude,
					accuracy: pos.coords.accuracy
				}),
			(err) => {
				const messages: Record<number, string> = {
					1: 'Izin lokasi ditolak. Izinkan akses lokasi untuk melanjutkan.',
					2: 'Lokasi tidak tersedia. Pastikan GPS aktif lalu coba lagi.',
					3: 'Waktu mengambil lokasi habis. Coba lagi.'
				};
				reject(new Error(messages[err.code] ?? 'Gagal mengambil lokasi.'));
			},
			{
				enableHighAccuracy: true,
				timeout: 12_000,
				maximumAge: opts.fresh ? 0 : 60_000
			}
		);
	});
}

/** Versi tidak melempar: null bila gagal. */
export async function getClientPositionOrNull(
	opts: { fresh?: boolean } = {}
): Promise<ClientPosition | null> {
	try {
		return await getClientPosition(opts);
	} catch {
		return null;
	}
}
