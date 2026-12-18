/** Jarak great-circle antara dua titik GPS (meter). Rumus haversine. */
export function distanceMeters(
	a: { lat: number; lng: number },
	b: { lat: number; lng: number }
): number {
	const R = 6371000; // radius bumi (m)
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(b.lat - a.lat);
	const dLng = toRad(b.lng - a.lng);
	const s =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
	return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

/** True bila jarak titik `a` ke `b` masih dalam `radiusM`. */
export function withinRadius(
	a: { lat: number; lng: number },
	b: { lat: number; lng: number },
	radiusM: number
): boolean {
	return distanceMeters(a, b) <= radiusM;
}
