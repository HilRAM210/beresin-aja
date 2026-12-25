import { GOOGLE_MAPS_API_KEY } from '$app/env/public';

let googlePromise: Promise<any> | null = null;

/** Muat Google Maps JS API sekali (singleton promise). Dipakai MapView & LocationPicker. */
export async function loadGoogleMaps(): Promise<any> {
	const w = window as any;
	if (w.google?.maps) return w.google;
	if (!GOOGLE_MAPS_API_KEY) {
		throw new Error('GOOGLE_MAPS_API_KEY belum diisi di .env.');
	}
	if (!googlePromise) {
		googlePromise = new Promise((resolve, reject) => {
			const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps]');
			if (existing) {
				existing.addEventListener('load', () => resolve((window as any).google));
				existing.addEventListener('error', () => reject(new Error('Gagal memuat Google Maps.')));
				return;
			}
			const script = document.createElement('script');
			script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
			script.async = true;
			script.defer = true;
			script.dataset.googleMaps = 'true';
			script.onload = () => resolve((window as any).google);
			script.onerror = () => reject(new Error('Gagal memuat Google Maps.'));
			document.head.appendChild(script);
		});
	}
	return googlePromise;
}
