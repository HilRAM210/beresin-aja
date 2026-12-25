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
		zoom = 9
	}: {
		pins?: MapPin[];
		onpinclick?: (id: number) => void;
		height?: string;
		center?: { lat: number; lng: number };
		zoom?: number;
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
		};
	});

	// Sinkronkan marker setiap `pins` berubah (setelah map siap)
	$effect(() => {
		const list = pins;
		const click = onpinclick;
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
	});
</script>

<div class="relative overflow-hidden rounded-3xl border border-line bg-surface" style={`height:${height}`}>
	{#if error}
		<div class="flex h-full items-center justify-center p-6 text-center text-sm text-muted">{error}</div>
	{:else}
		<div bind:this={container} class="h-full w-full"></div>
	{/if}
</div>
