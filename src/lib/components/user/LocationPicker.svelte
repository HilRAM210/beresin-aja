<script lang="ts">
	import { onMount } from 'svelte';
	import { getClientPosition } from '#lib/utils/geo';
	import { loadGoogleMaps } from '#lib/components/map/google-maps';
	import { CLEAN_MAP_STYLE } from '#lib/components/map/map-style';
	import { Crosshair, MapPin } from '@lucide/svelte';

	/**
	 * Pemilih lokasi laporan (01-role-user §3.1):
	 * - GPS perangkat = sumber utama (titik awal & tombol "Gunakan GPS");
	 * - pin bisa digeser di map maks. `maxDragM` (default 100 m) dari GPS perangkat;
	 * - `geofence(lat, lng)` opsional → pesan error bila di luar wilayah operasional (Banten).
	 */
	let {
		value,
		onchange,
		maxDragM = 100,
		areaError = null
	}: {
		value: { gps: { lat: number; lng: number } | null; lat: number | null; lng: number | null };
		onchange: (next: {
			gps: { lat: number; lng: number } | null;
			lat: number | null;
			lng: number | null;
		}) => void;
		maxDragM?: number;
		/** Pesan error wilayah dari parent (hasil cek geofence Banten). */
		areaError?: string | null;
	} = $props();

	let container = $state<HTMLDivElement | null>(null);
	let mapReady = $state(false);
	let mapError = $state<string | null>(null);
	let gpsError = $state<string | null>(null);
	let locating = $state(false);
	let dragHint = $state('');
	let map: any = null;
	let marker: any = null;
	let googleRef: any = null;
	let disposed = false;


	function dist(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
		const R = 6371000;
		const toRad = (d: number) => (d * Math.PI) / 180;
		const dLat = toRad(b.lat - a.lat);
		const dLng = toRad(b.lng - a.lng);
		const s =
			Math.sin(dLat / 2) ** 2 +
			Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
		return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
	}

	function placeMarker(lat: number, lng: number) {
		if (!map || !googleRef) return;
		if (!marker) {
			marker = new googleRef.maps.Marker({
				position: { lat, lng },
				map,
				draggable: true,
				title: 'Geser untuk menyesuaikan titik laporan',
				icon: {
					path: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z',
					scale: 1.6,
					fillColor: '#168a4d',
					fillOpacity: 1,
					strokeColor: '#ffffff',
					strokeWeight: 2,
					anchor: new googleRef.maps.Point(12, 22)
				}
			});
			marker.addListener('dragend', (e: any) => {
				const pos = e.latLng;
				if (!pos) return;
				const next = { lat: pos.lat(), lng: pos.lng() };
				applyDrag(next);
			});
		} else {
			marker.setPosition({ lat, lng });
		}
	}

	function applyDrag(next: { lat: number; lng: number }) {
		const gps = value.gps;
		if (gps) {
			const d = dist(gps, next);
			if (d > maxDragM) {
				dragHint = `Titik hanya bisa digeser maks. ${maxDragM} m dari GPS perangkat (jarak ${Math.round(d)} m). Pin dikembalikan ke batas.`;
				// clamp: geser ke titik pada garis gps→next sejauh maxDragM
				const ratio = maxDragM / d;
				const clamped = {
					lat: gps.lat + (next.lat - gps.lat) * ratio,
					lng: gps.lng + (next.lng - gps.lng) * ratio
				};
				onchange({ gps, lat: clamped.lat, lng: clamped.lng });
				placeMarker(clamped.lat, clamped.lng);
				return;
			}
			dragHint = `Titik laporan digeser ${Math.round(d)} m dari GPS (maks. ${maxDragM} m).`;
		} else {
			dragHint = 'Titik dipilih manual di peta. Aktifkan GPS agar titik terverifikasi.';
		}
		onchange({ gps, lat: next.lat, lng: next.lng });
		placeMarker(next.lat, next.lng);
	}

	async function locate() {
		locating = true;
		gpsError = null;
		try {
			const pos = await getClientPosition();
			// GPS baru = sumber utama; pin kembali ke titik GPS
			dragHint = '';
			onchange({ gps: { lat: pos.lat, lng: pos.lng }, lat: pos.lat, lng: pos.lng });
			placeMarker(pos.lat, pos.lng);
			if (map) map.setCenter({ lat: pos.lat, lng: pos.lng });
			if (map) map.setZoom(16);
		} catch (err) {
			gpsError = err instanceof Error ? err.message : 'Gagal mengambil lokasi.';
		} finally {
			locating = false;
		}
	}

	onMount(() => {
		disposed = false;
		loadGoogleMaps()
			.then((google) => {
				if (disposed || !container) return;
				googleRef = google;
				map = new google.maps.Map(container, {
					center: value.lat != null && value.lng != null ? { lat: value.lat, lng: value.lng } : { lat: -6.12, lng: 106.15 },
					zoom: 15,
					mapTypeControl: false,
					streetViewControl: false,
					fullscreenControl: false,
					clickableIcons: false,
					styles: CLEAN_MAP_STYLE
				});
				mapReady = true;
				if (value.lat != null && value.lng != null) placeMarker(value.lat, value.lng);
				void locate();
			})
			.catch((err) => {
				mapError = err instanceof Error ? err.message : 'Gagal memuat peta.';
			});
		return () => {
			disposed = true;
			if (marker) marker.setMap(null);
		};
	});

	// sinkronkan marker bila parent mengubah titik
	$effect(() => {
		const lat = value.lat;
		const lng = value.lng;
		if (mapReady && lat != null && lng != null) placeMarker(lat, lng);
	});
</script>

<div class="overflow-hidden rounded-2xl border border-line bg-surface">
	<div class="relative" style="height:180px">
		<div bind:this={container} class="h-full w-full"></div>
		{#if mapError}
			<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-surface p-5 text-center text-xs font-semibold text-muted">
				<MapPin size={22} class="text-brand-600" />
				<p>{mapError}</p>
				<p class="font-normal">Gunakan tombol GPS di bawah — koordinat tetap terisi tanpa peta.</p>
			</div>
		{/if}
		{#if value.lat != null && value.lng != null}
			<div class="glass absolute bottom-2 left-2 rounded-lg border border-white/70 px-2.5 py-1.5 text-[10px] font-semibold text-ink">
				{value.lat.toFixed(5)}, {value.lng.toFixed(5)}
			</div>
		{/if}
	</div>

	<div class="flex flex-wrap items-center gap-2 border-t border-line bg-white p-3">
		<button
			type="button"
			onclick={locate}
			disabled={locating}
			class="inline-flex items-center gap-1.5 rounded-lg bg-brand-50 px-3 py-2 text-xs font-bold text-brand-700 disabled:opacity-60"
		>
			<Crosshair size={14} />
			{locating ? 'Mengambil GPS…' : 'Gunakan GPS'}
		</button>
		<p class="min-w-0 flex-1 text-[11px] leading-tight text-muted">
			{#if gpsError}
				<span class="font-semibold text-rose-600">{gpsError}</span>
			{:else if areaError}
				<span class="font-semibold text-rose-600">{areaError}</span>
			{:else if dragHint}
				{dragHint}
			{:else}
				Geser pin maks. {maxDragM} m dari GPS perangkat.
			{/if}
		</p>
	</div>
</div>
