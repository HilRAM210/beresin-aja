<script lang="ts">
	import { Camera, CheckCircle2, Plus, User } from '@lucide/svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import MapLegend from '#lib/components/map/MapLegend.svelte';
	import ReportCard from '#lib/components/user/ReportCard.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import { formatNumber } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// Fallback peta saat belum ada pin: tampilkan seluruh wilayah Banten (auto-fit ke pin bila ada).
	const MAP_CENTER = { lat: -6.3, lng: 106.15 };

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

	// Meta hitung mundur untuk kartu laporan sendiri yang sedang berjalan (WS7).
	const DEADLINE_META = {
		triage: { label: 'batas triase', consequence: 'Segera diperiksa petugas' },
		claim: { label: 'batas klaim', consequence: 'Klaim dilepas otomatis' },
		verification: { label: 'batas verifikasi', consequence: 'Akan diverifikasi otomatis' }
	} as const;

	function deadlineInfo(r: {
		deadline?: { at: string; kind: 'triage' | 'claim' | 'verification' } | null;
	}) {
		if (!r.deadline) return null;
		return { at: r.deadline.at, ...DEADLINE_META[r.deadline.kind] };
	}
</script>

<svelte:head>
	<title>Beranda - Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<div class="flex items-start justify-between gap-4">
		<div class="min-w-0">
			<p class="text-sm text-muted">Halo, <span class="font-semibold text-ink">{firstName}</span></p>
			<h2 class="mt-1 text-[26px] leading-[1.15] font-extrabold text-ink">
				Bereskan sampah di sekitarmu.
			</h2>
			<p class="mt-2 text-sm text-muted">Lapor, bersihkan, verifikasi, dapat poin.</p>
		</div>
		<div class="shrink-0 rounded-2xl border border-[#e4ece8] bg-white px-3 py-2 text-right shadow-card">
			<p class="text-xs font-bold tracking-wide text-muted uppercase">Poin tersedia</p>
			<p class="text-xl font-extrabold text-brand-700">{formatNumber(data.summary.balance.available)}</p>
			{#if pending > 0}
				<p class="text-xs font-semibold text-amber-700">Menunggu {formatNumber(pending)} poin</p>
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
		<p class="text-xs leading-tight font-medium text-muted">Laporan dibuat</p>
	</div>
	<div class="rounded-3xl border border-line bg-white p-3 shadow-card">
		<div class="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
			<CheckCircle2 size={16} />
		</div>
		<p class="text-lg font-extrabold text-ink tabular-nums">{data.summary.cleanedCount}</p>
		<p class="text-xs leading-tight font-medium text-muted">Lokasi dibersihkan</p>
	</div>
	<div class="rounded-3xl border border-line bg-white p-3 shadow-card">
		<div class="mb-2 flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
			<User size={16} />
		</div>
		<p class="text-lg font-extrabold text-ink tabular-nums">{data.user.reputation}</p>
		<p class="text-xs leading-tight font-medium text-muted">Reputasi</p>
	</div>
</section>

<!-- Map preview -->
<section class="mt-6 px-5">
	<div class="mb-3 flex items-center justify-between gap-3">
		<div class="min-w-0">
			<h3 class="font-extrabold text-ink">Peta di sekitarmu</h3>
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
			<MapView {pins} height="208px" center={MAP_CENTER} zoom={9} />
			<div class="pointer-events-none absolute bottom-3 left-3 flex items-center gap-1.5 rounded-xl border border-white/70 bg-white/80 px-3 py-2 text-xs font-semibold text-[#3f4f49] shadow-card backdrop-blur">
				<span class="inline-block h-2 w-2 rounded-full bg-blue-500"></span> Di sekitarmu (perkiraan area)
			</div>
		</div>
		<div class="border-t border-[#edf2ef] p-3">
			<MapLegend />
		</div>
	</div>
</section>

<!-- Laporan sendiri yang sedang berjalan -->
{#if data.running.length > 0}
	<section class="mt-6 px-5">
		<div class="mb-3">
			<h3 class="font-extrabold text-ink">Laporanmu sedang berjalan</h3>
			<p class="mt-0.5 text-xs text-muted">Pantau batas waktu tiap tahap laporanmu.</p>
		</div>
		<div class="space-y-3">
			{#each data.running as r (r.id)}
				{@const dl = deadlineInfo(r)}
				<div class="space-y-1.5">
					<ReportCard report={r} compact />
					{#if dl}
						<DeadlineChip
							deadline={dl.at}
							label={dl.label}
							consequence={dl.consequence}
							expiredMode="processing"
						/>
					{/if}
				</div>
			{/each}
		</div>
	</section>
{/if}

<!-- Nearby reports -->
<section class="mt-6 px-5">
	<div class="mb-3">
		<h3 class="font-extrabold text-ink">Daftar di sekitarmu</h3>
	</div>
	{#if data.nearby.length === 0}
		<EmptyState
			title="Belum ada laporan yang bisa diklaim"
			description="Laporan baru muncul setelah diperiksa petugas. Kamu bisa melapor lebih dulu."
		>
			{#snippet action()}
				<div class="flex flex-col items-center gap-2">
					<Button href="/laporan/buat" size="sm">
						<Plus size={14} /> Buat Laporan
					</Button>
					<p class="text-xs text-muted">
						Kamu mendapat {data.reporterPoints} poin setelah laporan selesai.
					</p>
				</div>
			{/snippet}
		</EmptyState>
	{:else}
		<div class="space-y-3">
			{#each data.nearby as r (r.id)}
				<ReportCard report={r} compact />
			{/each}
		</div>
	{/if}
</section>

<!-- CTA -->
{#if data.nearby.length > 0}
	<section class="mt-6 mb-4 px-5">
		<div class="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-700 to-brand-600 p-5 text-white shadow-soft">
			<div class="absolute -top-6 -right-6 h-28 w-28 rounded-full bg-white/10"></div>
			<div class="absolute right-8 bottom-0 h-16 w-16 rounded-full bg-white/10"></div>
			<h3 class="text-xl leading-tight font-extrabold">Lihat sampah menumpuk?</h3>
			<p class="mt-2 max-w-[240px] text-sm text-brand-100">
				Laporanmu membantu petugas & warga lain bergerak lebih cepat.
			</p>
			<a
				href="/laporan/buat"
				class="mt-4 inline-flex items-center gap-2 rounded-xl bg-white px-4 py-3 font-extrabold text-brand-800"
			>
				<Plus size={18} /> Buat Laporan
			</a>
			<p class="mt-3 text-xs font-semibold text-brand-100">
				Kamu mendapat {data.reporterPoints} poin setelah laporan selesai.
			</p>
		</div>
	</section>
{/if}
