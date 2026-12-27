<script lang="ts">
	import { onMount } from 'svelte';
	import { loadGoogleMaps } from './google-maps';
	import { CLEAN_MAP_STYLE } from './map-style';

	export interface MapPin {
		id: number;
		lat: number;
		lng: number;
		title: string;
		color: string;
	}

	let {
		pins = [],
		onpinclick,
		height = '460px',
		center = { lat: -6.3, lng: 106.15 },
		zoom = 9,
		autoFit = true
	}: {
		pins?: MapPin[];
		onpinclick?: (id: number) => void;
		height?: string;
		center?: { lat: number; lng: number };
		zoom?: number;
		/** true = peta otomatis fit ke semua pin (dan tetap mengikuti center saat pin kosong). */
		autoFit?: boolean;
	} = $props();

	let container = $state<HTMLDivElement | null>(null);
	let mapReady = $state(false);
	let error = $state<string | null>(null);
	let mapInstance: any = null;
	let markers: any[] = [];

	onMount(() => {
		let disposed = false;
		loadGoogleMaps()
			.then((google) => {
				if (disposed || !container) return;
				mapInstance = new google.maps.Map(container, {
					center,
					zoom,
					mapTypeControl: false,
					streetViewControl: false,
					fullscreenControl: false,
					clickableIcons: false,
					styles: CLEAN_MAP_STYLE
				});
				mapReady = true;
			})
			.catch((err) => {
				error = err instanceof Error ? err.message : 'Gagal memuat peta.';
			});
		return () => {
			disposed = true;
			for (const marker of markers) marker.setMap(null);
			markers = [];
			mapInstance = null;
		};
	});

	// Sinkronkan marker setiap `pins` berubah (setelah map siap)
	$effect(() => {
		const list = pins;
		const click = onpinclick;
		const fit = autoFit;
		if (!mapReady || !mapInstance) return;
		const google = (window as any).google;
		for (const marker of markers) marker.setMap(null);
		markers = list.map((pin) => {
			const marker = new google.maps.Marker({
				position: { lat: pin.lat, lng: pin.lng },
				map: mapInstance,
				title: pin.title,
				icon: {
					path: google.maps.SymbolPath.CIRCLE,
					scale: 9,
					fillColor: pin.color,
					fillOpacity: 1,
					strokeColor: '#ffffff',
					strokeWeight: 2
				}
			});
			if (click) marker.addListener('click', () => click(pin.id));
			return marker;
		});

		if (fit && list.length > 0) {
			if (list.length === 1) {
				mapInstance.setCenter({ lat: list[0].lat, lng: list[0].lng });
				const current = Number(mapInstance.getZoom() ?? 0);
				if (current < zoom) mapInstance.setZoom(zoom);
			} else {
				const bounds = new google.maps.LatLngBounds();
				for (const pin of list) bounds.extend({ lat: pin.lat, lng: pin.lng });
				mapInstance.fitBounds(bounds, 40);
				// Jangan zoom berlebihan saat semua pin berdekatan
				google.maps.event.addListenerOnce(mapInstance, 'idle', () => {
					if (!mapInstance) return;
					if (Number(mapInstance.getZoom() ?? 0) > 15) mapInstance.setZoom(15);
				});
			}
		}
	});

	// Reaksi perubahan center/zoom (mis. GPS user baru masuk) saat tidak auto-fit ke pin
	$effect(() => {
		const lat = center.lat;
		const lng = center.lng;
		const z = zoom;
		const fit = autoFit;
		const pinCount = pins.length;
		if (!mapReady || !mapInstance) return;
		if (fit && pinCount > 0) return;
		mapInstance.setCenter({ lat, lng });
		mapInstance.setZoom(z);
	});
</script>

<div class="relative overflow-hidden rounded-3xl border border-line bg-surface" style={`height:${height}`}>
	{#if error}
		<div class="flex h-full items-center justify-center p-6 text-center text-sm text-muted">{error}</div>
	{:else}
		<div bind:this={container} class="h-full w-full"></div>
	{/if}
</div>
