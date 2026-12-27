<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import MapView from '#lib/components/map/MapView.svelte';
	import ReportCard from '#lib/components/user/ReportCard.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import { getClientPositionOrNull, distanceMeters } from '#lib/utils/geo';
	import { SlidersHorizontal, Plus, Search, ChevronRight } from '@lucide/svelte';
	import { formatDistance } from '#lib/utils/format';
	import { statusShort } from '#lib/labels';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type FilterKey = 'all' | 'valid' | 'verify' | 'done' | 'mine' | 'claimed';
	type SortKey = 'terdekat' | 'terbaru' | 'status';

	// Filter status memakai label status yang sama dengan badge (statusShort).
	const statusOptions: Array<{ key: FilterKey; label: string; desc: string }> = [
		{ key: 'all', label: 'Semua status', desc: 'Semua laporan yang bisa kamu lihat.' },
		{ key: 'valid', label: statusShort('valid'), desc: 'Laporan sah yang siap dibersihkan.' },
		{
			key: 'verify',
			label: statusShort('cleaned'),
			desc: 'Pembersih sudah mengunggah bukti, menunggu verifikasi.'
		},
		{ key: 'done', label: statusShort('verified_clean'), desc: 'Selesai dan sudah terverifikasi.' },
		{ key: 'mine', label: 'Laporan saya', desc: 'Laporan yang kamu buat, semua status.' },
		{ key: 'claimed', label: 'Diklaim', desc: 'Sedang diklaim, termasuk yang sedang kamu kerjakan.' }
	];

	const sortOptions: Array<{ key: SortKey; label: string }> = [
		{ key: 'terdekat', label: 'Terdekat' },
		{ key: 'terbaru', label: 'Terbaru' },
		{ key: 'status', label: 'Status terbaru' }
	];

	const sortLabels: Record<SortKey, string> = {
		terdekat: 'Terdekat',
		terbaru: 'Terbaru',
		status: 'Status terbaru'
	};

	// Meta hitung mundur untuk kartu laporan milik sendiri yang sedang berjalan (WS7).
	const DEADLINE_META = {
		triage: { label: 'batas triase', consequence: 'Segera diperiksa petugas' },
		claim: { label: 'batas klaim', consequence: 'Klaim dilepas otomatis' },
		verification: { label: 'batas verifikasi', consequence: 'Akan diverifikasi otomatis' }
	} as const;

	let active = $state<FilterKey>('all');
	let sortBy = $state<SortKey>('terdekat');
	let q = $state('');
	let userPos = $state<{ lat: number; lng: number } | null>(null);
	let myLocation = $state(false);
	let filterOpen = $state(false);
	let radiusKm = $state(5);
	// Default "Semua jarak" agar pin laporan di seluruh Banten tidak tersaring radius kecil.
	let radiusAll = $state(true);
	let selectedId = $state<number | null>(null);

	onMount(() => {
		void getClientPositionOrNull().then((pos) => {
			if (pos) {
				userPos = { lat: pos.lat, lng: pos.lng };
				myLocation = true;
			}
		});
	});

	// jarak dihitung ulang di klien saat GPS asli tersedia (fallback server = perkiraan area)
	const withDistance = <T extends { lat: number; lng: number; distanceM: number | null }>(list: T[]) =>
		list.map((r) => ({
			...r,
			distanceM: userPos ? distanceMeters(userPos, { lat: r.lat, lng: r.lng }) : r.distanceM
		}));

	const rows = $derived(withDistance(data.reports));
	const mineRows = $derived(withDistance(data.myReports));
	const claimedRows = $derived(withDistance(data.myClaimedReports));

	// "Diklaim": laporan berstatus diklaim (siapa pun) + laporan yang saya klaim (menunggu verifikasi, dst)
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
		// radius hanya membatasi daftar bila "Semua jarak" tidak aktif
		if (!radiusAll) {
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
			title: `Laporan #${r.id}: ${r.title}`,
			color: STATUS_MAP_COLORS[r.status] ?? '#168a4d'
		}))
	);

	const selected = $derived(filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null);

	const center = $derived(userPos ?? data.position ?? { lat: -6.11, lng: 106.15 });

	function openReport(id: number) {
		void goto(`/laporan/${id}`);
	}

	function resetAll() {
		q = '';
		active = 'all';
		sortBy = 'terdekat';
		radiusKm = 5;
		radiusAll = true;
	}

	/** Hitung mundur hanya untuk kartu laporan milik sendiri yang sedang berjalan. */
	function deadlineInfo(r: {
		deadline?: { at: string; kind: 'triage' | 'claim' | 'verification' } | null;
		isOwn?: boolean;
		isClaimedByMe?: boolean;
	}) {
		if (!r.deadline || (!r.isOwn && !r.isClaimedByMe)) return null;
		return { at: r.deadline.at, ...DEADLINE_META[r.deadline.kind] };
	}
</script>

<svelte:head>
	<title>Laporan - Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<div class="flex items-end justify-between gap-3">
		<div class="min-w-0">
			<h2 class="text-2xl font-extrabold text-ink">Peta Laporan</h2>
			<p class="mt-1 text-sm text-muted">Temukan laporan sampah terdekat di Banten.</p>
		</div>
		{#if filtered.length > 0}
			<a
				href="/laporan/buat"
				class="inline-flex shrink-0 items-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white shadow-soft"
			>
				<Plus size={16} /> Buat Laporan
			</a>
		{/if}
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
			aria-label="Buka filter"
		>
			<SlidersHorizontal size={18} />
		</button>
	</div>

	<!-- Filter status (urutan ada di kontrol terpisah) -->
	<div class="hide-scrollbar mt-3 flex gap-2 overflow-x-auto pb-1">
		{#each statusOptions as c (c.key)}
			<button
				type="button"
				onclick={() => (active = c.key)}
				class="inline-flex shrink-0 items-center rounded-full px-3 py-2 text-xs font-semibold whitespace-nowrap {active ===
				c.key
					? 'bg-brand-600 text-white'
					: 'border border-[#dbe7e1] bg-white text-[#52625b]'}"
			>
				{c.label}
			</button>
		{/each}
	</div>

	<!-- Radius (nilai aktual) + urutan -->
	<div class="mt-3 flex flex-wrap items-center gap-2">
		<button
			type="button"
			onclick={() => (filterOpen = true)}
			class="inline-flex items-center gap-1.5 rounded-full border border-[#dbe7e1] bg-white px-3 py-2 text-xs font-semibold text-[#52625b]"
		>
			<SlidersHorizontal size={14} /> Radius: {radiusAll ? 'Semua' : `${radiusKm} km`}
		</button>
		<label class="ml-auto flex items-center gap-2 text-xs font-semibold text-muted">
			Urutkan
			<select
				bind:value={sortBy}
				class="rounded-xl border border-line bg-white px-3 py-2 text-xs font-semibold text-ink"
			>
				{#each sortOptions as so (so.key)}
					<option value={so.key}>{so.label}</option>
				{/each}
			</select>
		</label>
	</div>

	{#if !myLocation}
		<p class="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
			Lokasi belum aktif. Urutan terdekat memakai perkiraan area. Izinkan akses lokasi supaya lebih
			akurat.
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
					<p class="text-xs font-semibold text-muted tabular-nums">
						{formatDistance(selected.distanceM)}
					</p>
					<p class="mt-0.5 truncate text-sm font-bold text-ink">{selected.title}</p>
					<p class="truncate text-xs text-muted">{selected.placeLabel ?? 'Lokasi laporan'}</p>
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
		<EmptyState
			title="Tidak ada laporan yang cocok"
			description="Coba ubah filter atau kata kunci pencarian."
		>
			{#snippet action()}
				<div class="flex flex-col items-center gap-2">
					<Button href="/laporan/buat" size="sm">Buat Laporan</Button>
					<button type="button" class="text-sm font-bold text-brand-700" onclick={resetAll}>
						Reset semua filter
					</button>
				</div>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="space-y-3">
			{#each filtered as r (r.id)}
				{@const dl = deadlineInfo(r)}
				{#if dl}
					<div class="space-y-1.5">
						<ReportCard report={r} />
						<DeadlineChip
							deadline={dl.at}
							label={dl.label}
							consequence={dl.consequence}
							expiredMode="processing"
						/>
					</div>
				{:else}
					<ReportCard report={r} />
				{/if}
			{/each}
		</div>
	{/if}
	<div class="mt-3 space-y-0.5 text-center text-xs text-muted">
		<p>Urutan: {sortLabels[sortBy]}</p>
		<p>Radius: {radiusAll ? 'Semua jarak' : `${radiusKm} km`}</p>
	</div>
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
			<h3 class="mb-4 text-xl font-extrabold text-ink">Filter</h3>

			<p class="mb-2 text-xs font-bold tracking-wide text-muted uppercase">Status</p>
			<div class="space-y-2">
				{#each statusOptions as s (s.key)}
					<button
						type="button"
						onclick={() => (active = s.key)}
						class="w-full rounded-2xl border px-3 py-2.5 text-left {active === s.key
							? 'border-brand-600 bg-brand-50'
							: 'border-line bg-white'}"
					>
						<span class="block text-sm font-bold text-ink">{s.label}</span>
						<span class="mt-0.5 block text-xs text-muted">{s.desc}</span>
					</button>
				{/each}
			</div>

			<p class="mt-4 mb-2 text-xs font-bold tracking-wide text-muted uppercase">Radius</p>
			<label class="mb-3 flex items-center justify-between rounded-xl border border-line bg-surface px-3 py-2.5">
				<span class="text-sm font-semibold text-ink">Semua jarak (tanpa batas radius)</span>
				<input type="checkbox" bind:checked={radiusAll} class="h-4 w-4 accent-[#168a4d]" />
			</label>
			<input
				type="range"
				min="1"
				max="10"
				step="1"
				bind:value={radiusKm}
				disabled={radiusAll}
				class="w-full accent-[#168a4d] disabled:opacity-40"
			/>
			<div class="mt-1 flex justify-between text-xs text-muted">
				<span>1 km</span>
				<span class="font-semibold text-ink">{radiusAll ? 'Semua jarak' : `Radius: ${radiusKm} km`}</span>
				<span>10 km</span>
			</div>

			<button
				type="button"
				class="mt-5 w-full rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-ink"
				onclick={() => (filterOpen = false)}
			>
				Tutup
			</button>
		</div>
	</div>
{/if}
