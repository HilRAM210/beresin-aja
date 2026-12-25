<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import MapView from '#lib/components/map/MapView.svelte';
	import ReportCard from '#lib/components/user/ReportCard.svelte';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import { getClientPositionOrNull, distanceMeters } from '#lib/utils/geo';
	import { SlidersHorizontal, Plus, Search, ChevronRight, X } from '@lucide/svelte';
	import { formatDistance } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type FilterKey = 'all' | 'valid' | 'verify' | 'done' | 'under1km' | 'mine' | 'claimed';
	type SortKey = 'terdekat' | 'terbaru' | 'status';

	const chips: Array<{ key: FilterKey | 'terdekat'; label: string }> = [
		{ key: 'terdekat', label: 'Terdekat' },
		{ key: 'all', label: 'Semua status' },
		{ key: 'valid', label: 'Butuh dibersihkan' },
		{ key: 'verify', label: 'Butuh verifikasi' },
		{ key: 'mine', label: 'Laporan saya' },
		{ key: 'claimed', label: 'Sudah di-claim' },
		{ key: 'under1km', label: '< 1 km' }
	];

	const sortOptions: Array<{ key: SortKey; label: string }> = [
		{ key: 'terdekat', label: 'Terdekat' },
		{ key: 'terbaru', label: 'Terbaru' },
		{ key: 'status', label: 'Status terbaru' }
	];

	let active = $state<FilterKey>('all');
	let sortBy = $state<SortKey>('terdekat');
	let q = $state('');
	let userPos = $state<{ lat: number; lng: number } | null>(null);
	let myLocation = $state(false);
	let filterOpen = $state(false);
	let radiusKm = $state(5);
	let selectedId = $state<number | null>(null);

	function pickChip(key: FilterKey | 'terdekat') {
		if (key === 'terdekat') {
			sortBy = 'terdekat';
			active = 'all';
		} else {
			active = key;
		}
	}

	const isChipActive = (key: FilterKey | 'terdekat') =>
		key === 'terdekat' ? sortBy === 'terdekat' && active === 'all' : active === key;

	onMount(() => {
		void getClientPositionOrNull().then((pos) => {
			if (pos) {
				userPos = { lat: pos.lat, lng: pos.lng };
				myLocation = true;
			}
		});
	});

	// jarak dihitung ulang di klien saat GPS asli tersedia (fallback server = area Serang)
	const withDistance = <T extends { lat: number; lng: number; distanceM: number | null }>(list: T[]) =>
		list.map((r) => ({
			...r,
			distanceM: userPos ? distanceMeters(userPos, { lat: r.lat, lng: r.lng }) : r.distanceM
		}));

	const rows = $derived(withDistance(data.reports));
	const mineRows = $derived(withDistance(data.myReports));
	const claimedRows = $derived(withDistance(data.myClaimedReports));

	// "Sudah di-claim": laporan berstatus claimed (siapa pun) + laporan yang saya claim (cleaned/overdue dll)
	const claimedPool = $derived.by(() => {
		const map = new Map(rows.map((r) => [r.id, r]));
		for (const r of claimedRows) if (!map.has(r.id)) map.set(r.id, r);
		return [...map.values()]
			.filter((r) => r.status === 'claimed' || r.isClaimedByMe)
			.map((r) => ({ ...r, isClaimedByOther: r.status === 'claimed' && !r.isClaimedByMe }));
	});

	const timeOf = (d: Date | string | null | undefined) => (d ? new Date(d).getTime() : 0);

	const filtered = $derived.by(() => {
		let list = active === 'mine' ? mineRows : active === 'claimed' ? claimedPool : rows;
		if (q.trim()) {
			const needle = q.trim().toLowerCase();
			list = list.filter(
				(r) =>
					r.title.toLowerCase().includes(needle) ||
					(r.placeLabel ?? '').toLowerCase().includes(needle)
			);
		}
		if (active === 'valid') list = list.filter((r) => r.status === 'valid' && !r.isOwn);
		if (active === 'verify')
			list = list.filter(
				(r) => r.status === 'cleaned' || r.status === 'overdue_verification'
			);
		if (active === 'done') list = list.filter((r) => r.status === 'verified_clean');
		if (active === 'under1km' || radiusKm < 10) {
			list = list.filter((r) => r.distanceM == null || r.distanceM <= radiusKm * 1000);
		}
		const sorted = [...list];
		if (sortBy === 'terdekat') {
			sorted.sort(
				(a, b) =>
					(a.distanceM ?? Infinity) - (b.distanceM ?? Infinity) ||
					timeOf(b.createdAt) - timeOf(a.createdAt)
			);
		} else if (sortBy === 'terbaru') {
			sorted.sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt));
		} else {
			// status terbaru: perubahan status terakhir paling baru
			sorted.sort(
				(a, b) =>
					timeOf(b.updatedAt ?? b.createdAt) - timeOf(a.updatedAt ?? a.createdAt) ||
					timeOf(b.createdAt) - timeOf(a.createdAt)
			);
		}
		return sorted;
	});

	const pins = $derived(
		filtered.map((r) => ({
			id: r.id,
			lat: r.lat,
			lng: r.lng,
			title: `#${r.id} · ${r.title}`,
			color: STATUS_MAP_COLORS[r.status] ?? '#168a4d'
		}))
	);

	const selected = $derived(filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null);

	const center = $derived(userPos ?? data.position ?? { lat: -6.11, lng: 106.15 });

	function openReport(id: number) {
		void goto(`/laporan/${id}`);
	}

	function applyFilter() {
		// filter status/urutan/radius sudah live (state langsung dipakai `filtered`) — cukup tutup sheet
		filterOpen = false;
	}

	function resetAll() {
		q = '';
		active = 'all';
		sortBy = 'terdekat';
		radiusKm = 5;
	}
</script>

<svelte:head>
	<title>Peta Laporan — Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<div class="flex items-end justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-2xl font-extrabold text-ink">Peta Laporan</h2>
			<p class="mt-1 text-sm text-muted">Temukan laporan sampah terdekat di Banten.</p>
		</div>
		<a
			href="/laporan/buat"
			class="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft"
		>
			<Plus size={16} /> Lapor
		</a>
	</div>

	<!-- Search + filter -->
	<div class="mt-4 flex gap-2">
		<div class="relative flex-1">
			<span class="absolute top-1/2 left-3 -translate-y-1/2 text-[#7a8a82]">
				<Search size={18} />
			</span>
			<input
				bind:value={q}
				class="w-full rounded-2xl border border-line bg-white py-3.5 pr-3.5 pl-10 text-sm outline-none focus:border-brand-300 focus:shadow-[0_0_0_4px_rgba(34,168,97,0.10)]"
				placeholder="Cari lokasi / judul laporan..."
			/>
		</div>
		<button
			type="button"
			class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#dbe7e1] bg-white text-[#52625b]"
			onclick={() => (filterOpen = true)}
			aria-label="Filter"
		>
			<SlidersHorizontal size={18} />
		</button>
	</div>

	<!-- Filter chips -->
	<div class="hide-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
		{#each chips as c (c.key)}
			<button
				type="button"
				onclick={() => pickChip(c.key)}
				class="inline-flex shrink-0 items-center rounded-full px-3 py-2 text-xs font-semibold whitespace-nowrap {isChipActive(c.key)
					? 'bg-brand-600 text-white'
					: 'border border-[#dbe7e1] bg-white text-[#52625b]'}"
			>
				{c.label}
			</button>
		{/each}
	</div>
	{#if !myLocation}
		<p class="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
			Lokasi GPS belum aktif — jarak memakai perkiraan area Serang. Izinkan akses lokasi untuk urutan terdekat akurat.
		</p>
	{/if}
</section>

<!-- Map -->
<section class="mt-4 px-5">
	<div class="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
		<MapView {pins} height="256px" {center} zoom={13} onpinclick={(id) => (selectedId = id)} />
		{#if selected}
			<div class="flex items-center gap-3 border-t border-line p-3">
				{#if selected.thumbUrl}
					<div
						class="h-14 w-14 shrink-0 rounded-xl bg-cover bg-center"
						style={`background-image:url('${selected.thumbUrl}')`}
						role="img"
						aria-label="Foto laporan"
					></div>
				{/if}
				<div class="min-w-0 flex-1">
					<p class="text-[11px] font-semibold text-muted">
						{formatDistance(selected.distanceM)} · {selected.placeLabel ?? 'Lokasi laporan'}
					</p>
					<p class="mt-0.5 truncate text-sm font-bold text-ink">{selected.title}</p>
				</div>
				<button
					type="button"
					onclick={() => openReport(selected.id)}
					class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white"
					aria-label="Buka detail"
				>
					<ChevronRight size={16} />
				</button>
			</div>
		{/if}
	</div>
</section>

<!-- List -->
<section class="mt-5 px-5">
	<div class="mb-3 flex items-center justify-between">
		<h3 class="font-extrabold text-ink">Daftar laporan</h3>
		<span class="text-xs font-semibold text-muted">{filtered.length} laporan</span>
	</div>
	{#if filtered.length === 0}
		<div class="rounded-3xl border border-dashed border-[#cfe0d7] bg-white p-6 text-center">
			<p class="text-sm font-bold text-ink">Tidak ada laporan yang cocok</p>
			<p class="mt-1 text-xs text-muted">Coba ubah filter atau kata kunci pencarian.</p>
			<button
				type="button"
				class="mt-3 text-sm font-bold text-brand-700"
				onclick={resetAll}
			>
				Reset pencarian
			</button>
		</div>
	{:else}
		<div class="space-y-3">
			{#each filtered as r (r.id)}
				<ReportCard report={r} />
			{/each}
		</div>
	{/if}
	<p class="mt-3 text-center text-[11px] text-muted">
		{sortBy === 'terdekat' ? 'Terdekat' : sortBy === 'terbaru' ? 'Terbaru' : 'Status terbaru'} · radius {radiusKm} km
	</p>
</section>

<!-- Filter sheet -->
{#if filterOpen}
	<button
		type="button"
		class="fixed inset-0 z-80 bg-[rgba(20,35,27,0.35)]"
		onclick={() => (filterOpen = false)}
		aria-label="Tutup filter"
	></button>
	<div class="pointer-events-none fixed inset-0 z-80 flex items-end justify-center">
		<div class="pointer-events-auto w-full max-w-[430px] rounded-t-[28px] bg-white p-5 pb-[calc(20px+env(safe-area-inset-bottom,0px))]">
			<div class="mb-4 flex items-center justify-between">
				<h3 class="text-xl font-extrabold text-ink">Filter &amp; urutan</h3>
				<button
					type="button"
					class="flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted"
					onclick={() => (filterOpen = false)}
					aria-label="Tutup"
				>
					<X size={18} />
				</button>
			</div>

			<p class="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Urutkan</p>
			<div class="flex flex-wrap gap-2">
				{#each sortOptions as so (so.key)}
					<button
						type="button"
						onclick={() => (sortBy = so.key)}
						class="rounded-full px-3 py-2 text-xs font-semibold {sortBy === so.key
							? 'bg-brand-600 text-white'
							: 'border border-[#dbe7e1] bg-white text-[#52625b]'}"
					>
						{so.label}
					</button>
				{/each}
			</div>

			<p class="mt-4 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Status</p>
			<div class="flex flex-wrap gap-2">
				{#each [{ key: 'all', label: 'Semua' }, { key: 'valid', label: 'Butuh dibersihkan' }, { key: 'verify', label: 'Butuh verifikasi' }, { key: 'done', label: 'Selesai' }, { key: 'mine', label: 'Laporan saya (semua status)' }, { key: 'claimed', label: 'Sudah di-claim (saya/milik siapa pun)' }] as s (s.key)}
					<button
						type="button"
						onclick={() => (active = s.key as FilterKey)}
						class="rounded-full px-3 py-2 text-xs font-semibold {active === s.key
							? 'bg-brand-600 text-white'
							: 'border border-[#dbe7e1] bg-white text-[#52625b]'}"
					>
						{s.label}
					</button>
				{/each}
			</div>

			<p class="mt-4 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Radius</p>
			<input type="range" min="1" max="10" step="1" bind:value={radiusKm} class="w-full accent-[#168a4d]" />
			<div class="mt-1 flex justify-between text-xs text-muted">
				<span>1 km</span>
				<span class="font-semibold text-ink">{radiusKm} km</span>
				<span>10 km</span>
			</div>

			<div class="mt-5 space-y-3">
				<button
					type="button"
					class="w-full rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft"
					onclick={applyFilter}
				>
					Terapkan
				</button>
				<button
					type="button"
					class="w-full rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-ink"
					onclick={() => (filterOpen = false)}
				>
					Tutup
				</button>
			</div>
		</div>
	</div>
{/if}
