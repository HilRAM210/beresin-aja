<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import CameraCapture from '#lib/components/user/CameraCapture.svelte';
	import LocationPicker from '#lib/components/user/LocationPicker.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { getClientPosition } from '#lib/utils/geo';
	import { describeActionResultError } from '#lib/utils/forms';
	import { volumeLevelLabel } from '#lib/labels';
	import {
		Camera,
		ChevronLeft,
		Check,
		MapPin,
		Sparkles,
		X
	} from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	interface PhotoItem {
		key: string;
		blob: Blob;
		name: string;
		url: string;
		gps: { lat: number; lng: number };
	}

	let photos = $state<PhotoItem[]>([]);
	let loc = $state<{
		gps: { lat: number; lng: number } | null;
		lat: number | null;
		lng: number | null;
	}>({ gps: null, lat: null, lng: null });

	let title = $state('');
	let description = $state('');
	let placeLabel = $state('');
	let agreed = $state(false);

	let cameraOpen = $state(false);
	let cameraBusy = $state(false);
	let areaError = $state<string | null>(null);
	let areaCheckTimer: ReturnType<typeof setTimeout> | null = null;

	let success = $state<{
		reportId: number;
		duplicateOfId: number | null;
		recurrenceOfId: number | null;
		reporterPoints: number;
	} | null>(null);
	let submitting = $state(false);
	let formError = $state<string | null>(null);

	const maxPhotos = $derived(data.limits.maxPhotos);
	const maxBytes = $derived(data.limits.maxPhotoSizeMb * 1024 * 1024);
	const hasGps = $derived(loc.gps != null);
	const canSubmit = $derived(
		photos.length > 0 &&
			hasGps &&
			loc.lat != null &&
			loc.lng != null &&
			!areaError &&
			title.trim().length >= 3 &&
			agreed &&
			!submitting
	);

	// Live cek wilayah operasional Banten saat pin berubah (debounced)
	$effect(() => {
		const lat = loc.lat;
		const lng = loc.lng;
		if (lat == null || lng == null) {
			areaError = null;
			return;
		}
		if (areaCheckTimer) clearTimeout(areaCheckTimer);
		areaCheckTimer = setTimeout(async () => {
			try {
				const res = await fetch(`/api/geo/banten?lat=${lat}&lng=${lng}`);
				const body = await res.json();
				areaError = body.inArea
					? null
					: body.inBanten
						? 'Wilayah Banten saat ini tidak menerima laporan.'
						: 'Lokasi di luar wilayah operasional. Beresin Aja baru beroperasi di Provinsi Banten.';
			} catch {
				// jaringan gagal → biarkan validasi server yang memutuskan
			}
		}, 300);
		return () => {
			if (areaCheckTimer) clearTimeout(areaCheckTimer);
		};
	});

	async function requireDeviceGps(): Promise<{ lat: number; lng: number } | null> {
		try {
			const pos = await getClientPosition();
			return { lat: pos.lat, lng: pos.lng };
		} catch (err) {
			toast.show(err instanceof Error ? err.message : 'Aktifkan GPS untuk menambah foto.');
			return null;
		}
	}

	async function addPhotoFromBlob(blob: Blob, name: string) {
		if (photos.length >= maxPhotos) {
			toast.show(`Maksimal ${maxPhotos} foto per laporan.`);
			return;
		}
		if (blob.size > maxBytes) {
			toast.show(`Ukuran foto maksimal ${data.limits.maxPhotoSizeMb} MB.`);
			return;
		}
		cameraBusy = true;
		try {
			const gps = await requireDeviceGps();
			if (!gps) return;
			photos = [
				...photos,
				{
					key: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
					blob,
					name,
					url: URL.createObjectURL(blob),
					gps
				}
			];
		} finally {
			cameraBusy = false;
		}
	}

	async function onCameraCapture(blob: Blob) {
		cameraOpen = false;
		await addPhotoFromBlob(blob, `foto-${photos.length + 1}.jpg`);
	}

	function removePhoto(key: string) {
		const target = photos.find((p) => p.key === key);
		// lepas <img> dari DOM dulu, baru cabut URL blob (hindari ERR_FILE_NOT_FOUND)
		photos = photos.filter((p) => p.key !== key);
		if (target) void tick().then(() => URL.revokeObjectURL(target.url));
	}

	function onLocationChange(next: typeof loc) {
		loc = next;
	}

	const submit: SubmitFunction = (input) => {
		// input.formData sudah berisi field teks form; tipe callback default `enhance`
		const fd = input.formData;
		fd.delete('photos');
		for (const p of photos) fd.append('photos', p.blob, p.name);
		fd.set('photoGps', JSON.stringify(photos.map((p) => p.gps)));
		fd.set('fromCamera', 'true');
		fd.set('lat', String(loc.lat ?? ''));
		fd.set('lng', String(loc.lng ?? ''));
		fd.set('gpsLat', String(loc.gps?.lat ?? ''));
		fd.set('gpsLng', String(loc.gps?.lng ?? ''));
		fd.set('title', title);
		fd.set('description', description);
		fd.set('placeLabel', placeLabel);
		fd.set('agreed', String(agreed));

		submitting = true;
		formError = null;

		return async ({ result, update }) => {
			submitting = false;
			if (result.type === 'success') {
				const d = result.data as any;
				success = {
					reportId: d.reportId,
					duplicateOfId: d.duplicateOfId ?? null,
					recurrenceOfId: d.recurrenceOfId ?? null,
					reporterPoints: d.reporterPoints ?? 0
				};
				const oldUrls = photos.map((p) => p.url);
				photos = [];
				title = '';
				description = '';
				placeLabel = '';
				await update({ reset: true });
				await tick();
				for (const url of oldUrls) URL.revokeObjectURL(url);
			} else if (result.type === 'failure') {
				const msg = (result.data as any)?.message ?? 'Gagal mengirim laporan. Coba lagi.';
				formError = msg;
				toast.show(msg);
				await update({ reset: false });
			} else if (result.type === 'redirect') {
				await update();
			} else {
				formError = describeActionResultError(result);
				toast.show(formError);
			}
		};
	};
</script>

<svelte:head>
	<title>Buat Laporan - Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<a href="/laporan" class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
		<ChevronLeft size={18} /> Kembali
	</a>
	<h2 class="text-2xl font-extrabold text-ink">Buat Laporan</h2>
	<p class="mt-1 text-sm text-muted">Foto sampah, pastikan lokasi akurat, lalu kirim.</p>

	{#if formError}
		<p class="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">{formError}</p>
	{/if}

	<form method="POST" action="?/create" use:enhance={submit} enctype="multipart/form-data" class="mt-5 space-y-4 pb-2">
		<!-- 1. FOTO -->
		<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
			<p class="text-xs font-bold text-brand-700">Langkah 1 dari 4: Foto</p>
			<div class="mt-1 flex items-center justify-between gap-3">
				<div>
					<h3 class="font-bold text-ink">Foto sampah <span class="text-rose-500">*</span></h3>
					<p class="mt-0.5 text-xs text-muted">Minimal 1 foto. Bisa tambah beberapa foto.</p>
				</div>
				<span class="text-xs font-semibold text-muted">{photos.length}/{maxPhotos}</span>
			</div>

			<div class="mt-4 grid grid-cols-3 gap-3">
				{#each photos as p (p.key)}
					<div class="relative aspect-square w-full overflow-hidden rounded-2xl border border-line">
						<img src={p.url} alt={`Foto ${p.name}`} class="h-full w-full object-cover" />
						<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-1 text-xs font-bold text-white">
							Foto {photos.indexOf(p) + 1}
						</span>
						<button
							type="button"
							onclick={() => removePhoto(p.key)}
							class="absolute top-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-white/90 text-rose-600 shadow-card"
							aria-label="Hapus foto"
						>
							<X size={14} />
						</button>
					</div>
				{/each}
				{#if photos.length < maxPhotos}
					<button
						type="button"
						onclick={() => (cameraOpen = true)}
						disabled={cameraBusy}
						class="flex aspect-square w-full flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] border-dashed border-[#cfe0d7] bg-[#f4faf7] text-xs font-semibold text-muted disabled:opacity-60"
					>
						<span class="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-[#52625b]">
							<Camera size={18} />
						</span>
						{cameraBusy ? 'Mengambil GPS…' : 'Kamera'}
					</button>
				{/if}
			</div>

			<div class="mt-3 flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-800">
				<MapPin size={16} class="mt-0.5 shrink-0" />
				<ul class="list-disc space-y-1 pl-4">
					<li>Ambil foto dari kamera aplikasi saat berada di lokasi. Foto dari galeri tidak diterima.</li>
					<li>Lokasi tercatat otomatis saat foto diambil.</li>
					<li>Foto sesudah dibersihkan juga diambil dari kamera aplikasi, maksimal {data.limits.photoRadiusM} meter dari titik laporan.</li>
				</ul>
			</div>
		</div>

		<!-- 2. LOKASI -->
		<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
			<p class="text-xs font-bold text-brand-700">Langkah 2 dari 4: Lokasi</p>
			<div class="mt-1 flex items-center justify-between gap-3">
				<div>
					<h3 class="font-bold text-ink">Lokasi laporan <span class="text-rose-500">*</span></h3>
					<p class="mt-0.5 text-xs text-muted">GPS perangkat sebagai sumber utama.</p>
				</div>
			</div>
			<div class="mt-4">
				<LocationPicker
					value={loc}
					onchange={onLocationChange}
					maxDragM={data.limits.pinDragMaxM}
					{areaError}
				/>
			</div>
			<div class="mt-3 grid grid-cols-2 gap-3">
				<div class="rounded-xl border border-line bg-surface p-3">
					<p class="text-xs font-bold tracking-wide text-muted uppercase">Koordinat</p>
					<p class="mt-1 text-sm font-semibold text-ink tabular-nums">
						{#if loc.lat != null && loc.lng != null}
							{loc.lat.toFixed(5)}, {loc.lng.toFixed(5)}
						{:else}
							Belum ada titik
						{/if}
					</p>
				</div>
				<div class="rounded-xl border border-line bg-surface p-3">
					<p class="text-xs font-bold tracking-wide text-muted uppercase">Status area</p>
					<p class="mt-1 text-sm font-semibold {areaError ? 'text-rose-600' : 'text-brand-700'}">
						{#if !hasGps}
							Menunggu GPS
						{:else if areaError}
							Di luar wilayah yang diizinkan
						{:else}
							Wilayah diizinkan ✓
						{/if}
					</p>
				</div>
			</div>
			<div class="mt-3">
				<Field label="Patokan lokasi (opsional)">
					<input
						bind:value={placeLabel}
						maxlength="160"
						placeholder="Contoh: depan toko kelontong Pak Ahmad"
					/>
				</Field>
			</div>
		</div>

		<!-- 3. DETAIL -->
		<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
			<p class="text-xs font-bold text-brand-700">Langkah 3 dari 4: Detail</p>
			<h3 class="mt-1 font-bold text-ink">Detail laporan</h3>
			<div class="mt-4 space-y-3">
				<Field label="Judul singkat *">
					<input
						bind:value={title}
						maxlength="140"
						required
						placeholder="Contoh: Tumpukan plastik di pinggir jalan"
					/>
				</Field>
				<Field label="Deskripsi">
					<textarea
						bind:value={description}
						maxlength="2000"
						class="min-h-[100px]"
						placeholder="Ceritakan kondisi sampah, ukuran, atau hambatan..."
					></textarea>
				</Field>
			</div>
		</div>

		<!-- 4. ESTIMASI -->
		<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
			<p class="text-xs font-bold text-brand-700">Langkah 4 dari 4: Estimasi</p>
			<div class="mt-1 flex items-center justify-between gap-3">
				<div class="flex items-center gap-2">
					<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-700">
						<Sparkles size={18} />
					</div>
					<div>
						<h3 class="font-bold text-ink">Estimasi Tingkat Volume</h3>
						<p class="text-xs text-muted">Hanya estimasi awal, bukan penentu poin.</p>
					</div>
				</div>
				<span class="rounded-full bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">Setelah laporan dikirim</span>
			</div>
			<div class="mt-4 rounded-2xl border border-line bg-surface p-4">
				<p class="text-xs text-muted">
					Sistem memperkirakan tingkat volume sampah (Ringan, Sedang, atau Berat) dari foto yang kamu
					kirim. Estimasi ini jadi perkiraan awal. Poin pembersih dihitung dari tingkat volume akhir
					yang dikonfirmasi verifikator.
				</p>
				<div class="mt-3 grid grid-cols-3 gap-2 text-center">
					<div class="rounded-xl bg-white p-2">
						<p class="text-xs font-bold tracking-wide text-muted uppercase">{volumeLevelLabel('ringan')}</p>
						<p class="mt-0.5 text-sm font-extrabold text-brand-700">{data.points.cleaner.ringan}</p>
						<p class="text-xs text-muted">poin pembersih</p>
					</div>
					<div class="rounded-xl bg-white p-2">
						<p class="text-xs font-bold tracking-wide text-muted uppercase">{volumeLevelLabel('sedang')}</p>
						<p class="mt-0.5 text-sm font-extrabold text-brand-700">{data.points.cleaner.sedang}</p>
						<p class="text-xs text-muted">poin pembersih</p>
					</div>
					<div class="rounded-xl bg-white p-2">
						<p class="text-xs font-bold tracking-wide text-muted uppercase">{volumeLevelLabel('berat')}</p>
						<p class="mt-0.5 text-sm font-extrabold text-brand-700">{data.points.cleaner.berat}</p>
						<p class="text-xs text-muted">poin pembersih</p>
					</div>
				</div>
			</div>
		</div>

		<!-- SUBMIT -->
		<div class="pb-2">
			<label class="mb-1 flex items-start gap-3 text-sm text-[#52625b]">
				<input type="checkbox" bind:checked={agreed} class="mt-1 h-4 w-4 accent-[#168a4d]" />
				<span>Saya melaporkan sesuai kondisi sebenarnya.</span>
			</label>
			<p class="mb-4 pl-7 text-xs text-muted">Poin cair setelah laporan selesai.</p>
			{#if !hasGps}
				<p class="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
					Tunggu GPS aktif agar titik laporan terisi dari lokasi perangkat.
				</p>
			{/if}
			<Button type="submit" full disabled={!canSubmit}>
				{submitting ? 'Mengirim laporan…' : 'Kirim Laporan'}
			</Button>
			<p class="mt-2 text-center text-xs text-muted">
				Kamu akan mendapat {data.points.reporter} poin setelah laporan selesai.
			</p>
			<p class="mt-1 text-center text-xs text-muted">Laporan hanya untuk wilayah operasional yang diizinkan.</p>
		</div>
	</form>
</section>

{#if cameraOpen}
	<CameraCapture
		open={cameraOpen}
		title="Foto sampah"
		hint="Ambil foto kondisi sampah dari kamera aplikasi. Lokasi tercatat otomatis saat foto diambil."
		oncapture={onCameraCapture}
		onclose={() => (cameraOpen = false)}
	/>
{/if}

<Modal open={success != null} title="Laporan terkirim" onclose={() => (success = null)}>
	{#if success}
		<div class="text-center">
			<div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
				<Check size={28} />
			</div>
			<p class="mt-3 text-sm leading-relaxed text-muted">
				Laporan <span class="font-bold text-ink">#{success.reportId}</span> sudah terkirim dan segera
				diproses.
			</p>
			{#if success.duplicateOfId}
				<p class="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
					Laporan ini terdeteksi duplikat. Poin hanya untuk pelapor laporan utama.
				</p>
				<a
					href="/laporan/{success.duplicateOfId}"
					class="mt-3 inline-block rounded-xl bg-surface px-3 py-2 text-xs font-bold text-brand-700"
				>
					Lihat laporan utama #{success.duplicateOfId}
				</a>
			{:else if success.reporterPoints > 0}
				<p class="mt-3 rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-[#52625b]">
					Kamu mendapat {success.reporterPoints} poin setelah laporan selesai.
				</p>
			{/if}
			{#if success.recurrenceOfId}
				<p class="mt-3 rounded-xl bg-surface px-3 py-2 text-xs font-semibold text-[#52625b]">
					Sampah muncul lagi di titik yang sama dan tercatat sebagai laporan berulang.
				</p>
			{/if}
		</div>
		<div class="mt-5 space-y-3">
			<Button full onclick={() => goto(`/laporan/${success!.reportId}`)}>Lihat Detail Laporan</Button>
			<Button full variant="secondary" onclick={() => goto('/laporan')}>Lihat Daftar Laporan</Button>
			<a href="/" class="block py-1 text-center text-sm font-bold text-brand-700">
				Kembali ke Beranda
			</a>
		</div>
	{/if}
</Modal>
