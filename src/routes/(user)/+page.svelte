<script lang="ts">
	import { Camera, CheckCircle2, Plus, User, ArrowUpDown } from '@lucide/svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import ReportCard from '#lib/components/user/ReportCard.svelte';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import { formatNumber } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const firstName = $derived(data.user.name.split(/\s+/)[0] ?? data.user.name);
	const pins = $derived(
		data.mapPins.map((p) => ({
			id: p.id,
			lat: p.lat,
			lng: p.lng,
			title: `Laporan #${p.id}`,
			color: STATUS_MAP_COLORS[p.status] ?? '#168a4d'
		}))
	);
	const pending = $derived(data.summary.balance.pending);
</script>

<svelte:head>
	<title>Beranda — Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<div class="flex items-start justify-between gap-4">
		<div class="min-w-0">
			<p class="text-sm text-muted">Halo, <span class="font-semibold text-ink">{firstName}</span> 👋</p>
			<h2 class="mt-1 text-[26px] leading-[1.15] font-extrabold text-ink">Yuk, beresin<br />sampah sekitar.</h2>
			<p class="mt-2 text-sm text-muted">Lapor, bersihkan, verifikasi — dapat poin.</p>
		</div>
		<div class="shrink-0 rounded-2xl border border-[#e4ece8] bg-white px-3 py-2 text-right shadow-card">
			<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Poin tersedia</p>
			<p class="text-xl font-extrabold text-brand-700">{formatNumber(data.summary.balance.available)}</p>
			{#if pending > 0}
				<p class="text-[10px] font-semibold text-amber-700">+{formatNumber(pending)} pending</p>
			{/if}
		</div>
	</div>
</section>

<!-- Quick stats -->
<section class="mt-5 grid grid-cols-3 gap-3 px-5">
	<div class="rounded-3xl border border-line bg-white p-3 shadow-card">
		<div class="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
			<Camera size={16} />
		</div>
		<p class="text-lg font-extrabold text-ink tabular-nums">{data.summary.reportsCreated}</p>
		<p class="text-[11px] leading-tight font-medium text-muted">Laporan dibuat</p>
	</div>
	<div class="rounded-3xl border border-line bg-white p-3 shadow-card">
		<div class="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
			<CheckCircle2 size={16} />
		</div>
		<p class="text-lg font-extrabold text-ink tabular-nums">{data.summary.cleanedCount}</p>
		<p class="text-[11px] leading-tight font-medium text-muted">Lokasi dibersihkan</p>
	</div>
	<div class="rounded-3xl border border-line bg-white p-3 shadow-card">
		<div class="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
			<User size={16} />
		</div>
		<p class="text-lg font-extrabold text-ink tabular-nums">{data.user.reputation}</p>
		<p class="text-[11px] leading-tight font-medium text-muted">Skor reputasi</p>
	</div>
</section>

<!-- Map preview -->
<section class="mt-6 px-5">
	<div class="mb-3 flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h3 class="font-extrabold text-ink">Laporan di sekitarmu</h3>
			<p class="mt-0.5 text-xs text-muted">
				{#if data.availableCount > 0}
					{data.availableCount} laporan siap diklaim
				{:else}
					Belum ada laporan siap diklaim
				{/if}
			</p>
		</div>
		<a href="/laporan" class="shrink-0 text-sm font-bold text-brand-700">Lihat semua</a>
	</div>
	<div class="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
		<div class="relative">
			<MapView {pins} height="208px" center={data.defaultPosition} zoom={12} />
			<div class="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/80 px-3 py-2 text-[11px] font-semibold text-[#3f4f49] shadow-card backdrop-blur">
				<span class="inline-block h-2 w-2 rounded-full bg-blue-500"></span> Lokasimu (perkiraan area)
			</div>
		</div>
		<div class="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#edf2ef] p-3 text-[11px] font-medium text-muted">
			<span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-amber-500"></span>Dilaporkan</span>
			<span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-blue-500"></span>Valid</span>
			<span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-violet-500"></span>Diklaim</span>
			<span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-orange-500"></span>Dibersihkan</span>
			<span class="inline-flex items-center gap-1"><span class="h-2.5 w-2.5 rounded-full bg-emerald-500"></span>Beres</span>
		</div>
	</div>
</section>

<!-- Nearby reports -->
<section class="mt-6 px-5">
	<div class="mb-3 flex items-center justify-between">
		<h3 class="font-extrabold text-ink">Terdekat dari kamu</h3>
		<div class="flex items-center gap-1 text-xs font-semibold text-muted">
			<ArrowUpDown size={14} />
			Terdekat
		</div>
	</div>
	{#if data.nearby.length === 0}
		<div class="rounded-3xl border border-dashed border-[#cfe0d7] bg-white p-5 text-center">
			<p class="text-sm font-bold text-ink">Belum ada laporan yang bisa diklaim</p>
			<p class="mt-1 text-xs text-muted">Laporan baru muncul setelah divalidasi petugas. Kamu bisa melapor lebih dulu.</p>
			<a href="/laporan/buat" class="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-brand-600 px-4 py-2.5 text-xs font-bold text-white">
				<Plus size={14} /> Buat Laporan
			</a>
		</div>
	{:else}
		<div class="space-y-3">
			{#each data.nearby as r (r.id)}
				<ReportCard report={r} compact />
			{/each}
		</div>
	{/if}
</section>

<!-- CTA -->
<section class="mt-6 mb-4 px-5">
	<div class="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-700 to-brand-600 p-5 text-white shadow-soft">
		<div class="absolute -top-6 -right-6 h-28 w-28 rounded-full bg-white/10"></div>
		<div class="absolute right-8 bottom-0 h-16 w-16 rounded-full bg-white/10"></div>
		<p class="text-sm font-semibold text-brand-100">Lihat sampah menumpuk?</p>
		<h3 class="mt-1 text-xl leading-tight font-extrabold">Foto, lapor, dapat poin.</h3>
		<p class="mt-2 max-w-[240px] text-sm text-brand-100">Laporanmu membantu petugas &amp; warga lain bergerak lebih cepat.</p>
		<a
			href="/laporan/buat"
			class="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-extrabold text-brand-800"
		>
			<Plus size={18} /> Buat Laporan
		</a>
		<p class="mt-3 text-xs font-semibold text-brand-100">
			Pelapor +{data.reporterPoints} poin (pending), cair setelah verified clean.
		</p>
	</div>
</section>
