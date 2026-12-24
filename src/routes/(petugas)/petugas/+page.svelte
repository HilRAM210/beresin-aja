<script lang="ts">
	import { goto } from '$app/navigation';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const STATUS_COLORS: Record<string, string> = {
		reported: '#f59e0b',
		valid: '#3b82f6',
		claimed: '#8b5cf6',
		cleaned: '#f97316',
		overdue_verification: '#e11d48'
	};

	const mapPins = $derived(
		data.pins.map((p) => ({
			id: p.id,
			lat: p.lat,
			lng: p.lng,
			title: p.title,
			color: STATUS_COLORS[p.status] ?? '#168a4d'
		}))
	);

	function fmtRemaining(ms: number): string {
		const abs = Math.abs(ms);
		const totalMinutes = Math.floor(abs / 60000);
		const h = Math.floor(totalMinutes / 60);
		const m = totalMinutes % 60;
		const label = h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}
</script>

<svelte:head>
	<title>Dashboard Petugas — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Dashboard Petugas</h1>
		<p class="mt-1 text-sm text-muted">Keputusan cepat, lingkungan lebih bersih. Prioritas: overdue → SLA lewat → deadline dekat.</p>
	</div>

	<!-- Stat cards -->
	<div class="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
		<Card class="p-4">
			<p class="text-xs font-semibold text-muted">Perlu triage</p>
			<p class="mt-1 text-2xl font-extrabold text-ink">{data.stats.triageCount}</p>
			<p class="mt-1 text-[11px] font-semibold text-amber-700">{data.stats.triageOverdue} lewat SLA</p>
		</Card>
		<Card class="p-4">
			<p class="text-xs font-semibold text-muted">Menunggu verifikasi</p>
			<p class="mt-1 text-2xl font-extrabold text-ink">{data.stats.cleanedCount}</p>
			<p class="mt-1 text-[11px] text-muted">Status CLEANED</p>
		</Card>
		<Card class="p-4">
			<p class="text-xs font-semibold text-muted">Overdue verifikasi</p>
			<p class="mt-1 text-2xl font-extrabold text-rose-600">{data.stats.overdueCount}</p>
			<p class="mt-1 text-[11px] text-muted">Prioritas tertinggi</p>
		</Card>
		<Card class="p-4">
			<p class="text-xs font-semibold text-muted">Tugas aktif saya</p>
			<p class="mt-1 text-2xl font-extrabold text-brand-700">{data.stats.activeTasks}</p>
			<p class="mt-1 text-[11px] text-muted">{data.stats.verifiedCount} verifikasi selesai</p>
		</Card>
	</div>

	<div class="grid gap-5 xl:grid-cols-[1.4fr_1fr]">
		<div class="space-y-5">
			<!-- Prioritas hari ini -->
			<Card class="p-5">
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-lg font-extrabold text-ink">Prioritas Hari Ini</h2>
					<a href="/petugas/verifikasi" class="text-xs font-bold text-brand-700">Antrian verifikasi →</a>
				</div>
				{#if data.priority.length === 0}
					<div class="mt-3">
						<EmptyState title="Tidak ada prioritas mendesak" description="Semua antrian dalam batas waktu." />
					</div>
				{:else}
					<ul class="mt-3 divide-y divide-line">
						{#each data.priority as item (item.href)}
							<li>
								<a href={item.href} class="flex items-start justify-between gap-3 py-3 hover:text-brand-700">
									<div class="min-w-0">
										<p class="truncate text-sm font-semibold text-ink">#{item.id} · {item.title}</p>
										<p class="text-xs text-muted">{item.sub}</p>
									</div>
									<Chip tone={item.tone}>{item.label}</Chip>
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<!-- Antrian triage terbaru -->
			<Card class="overflow-hidden">
				<div class="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
					<h2 class="text-lg font-extrabold text-ink">Antrian Triage Terbaru</h2>
					<a href="/petugas/triage" class="text-xs font-bold text-brand-700">Lihat semua →</a>
				</div>
				<div class="overflow-x-auto">
					<table class="min-w-full text-sm">
						<thead class="bg-surface text-left text-xs font-bold tracking-wide text-muted uppercase">
							<tr>
								<th class="px-5 py-3">Laporan</th>
								<th class="px-5 py-3">Lokasi</th>
								<th class="px-5 py-3">SLA</th>
							</tr>
						</thead>
						<tbody>
							{#each data.triageNewest as r (r.id)}
								<tr class="border-t border-line">
									<td class="px-5 py-3">
										<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`}>
											#{r.id} · {r.title}
										</a>
										<div class="text-xs text-muted">{r.reporterName}</div>
									</td>
									<td class="px-5 py-3 text-xs text-muted">{r.placeLabel ?? '-'}</td>
									<td class="px-5 py-3 text-xs">
										{#if r.slaOverdue}
											<span class="font-bold text-rose-600">Lewat SLA</span>
										{:else}
											<span class="font-semibold text-emerald-700">{fmtRemaining(r.remainingMs)}</span>
										{/if}
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="3" class="p-4">
										<EmptyState title="Antrian triage kosong" description="Tidak ada laporan REPORTED saat ini." />
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			</Card>
		</div>

		<div class="space-y-5">
			<!-- Peta preview -->
			<Card class="overflow-hidden">
				<div class="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
					<div>
						<h2 class="text-lg font-extrabold text-ink">Peta Wilayah</h2>
						<p class="text-xs text-muted">Klik pin untuk buka detail di peta penuh.</p>
					</div>
					<a href="/petugas/peta" class="text-xs font-bold text-brand-700">Buka peta →</a>
				</div>
				<div class="px-5 pb-5">
					<MapView
						pins={mapPins}
						height="220px"
						onpinclick={(id) => goto(`/petugas/peta?id=${id}`)}
					/>
					<div class="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold text-[#52625b]">
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Triage</span>
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-orange-500"></span>Verifikasi</span>
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Valid</span>
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-violet-500"></span>Di-claim</span>
					</div>
				</div>
			</Card>

			<!-- Verifikasi terbaru -->
			<Card class="p-5">
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-lg font-extrabold text-ink">Perlu Verifikasi</h2>
					<a href="/petugas/verifikasi" class="text-xs font-bold text-brand-700">Lihat semua →</a>
				</div>
				{#if data.verificationLatest.length === 0}
					<p class="mt-3 text-sm text-muted">Tidak ada laporan menunggu verifikasi.</p>
				{:else}
					<ul class="mt-3 space-y-3">
						{#each data.verificationLatest as v (v.id)}
							<li class="rounded-2xl border border-line p-3">
								<a href={`/petugas/verifikasi?id=${v.id}`} class="block">
									<div class="flex items-center justify-between gap-2">
										<p class="truncate text-sm font-semibold text-ink">#{v.id} · {v.title}</p>
										<StatusBadge status={v.status} />
									</div>
									<p class="mt-1 text-xs text-muted">Pembersih: {v.cleanerName ?? '-'}</p>
									{#if v.isOverdueStatus}
										<p class="mt-1 text-xs font-bold text-rose-600">Overdue ±{v.overdueHours} jam</p>
									{:else if v.escalated}
										<p class="mt-1 text-xs font-bold text-orange-600">Lewat deadline verifikasi</p>
									{/if}
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</Card>

			<!-- Tugas saya -->
			<Card class="p-5">
				<div class="flex items-center justify-between gap-3">
					<h2 class="text-lg font-extrabold text-ink">Status Tugas Saya</h2>
					<a href="/petugas/tugas" class="text-xs font-bold text-brand-700">Kelola →</a>
				</div>
				{#if data.myTasks.length === 0}
					<p class="mt-3 text-sm text-muted">Belum ada laporan yang kamu klaim.</p>
				{:else}
					<ul class="mt-3 space-y-2">
						{#each data.myTasks as t (t.id)}
							<li class="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
								<a href={t.status === 'claimed' ? '/petugas/tugas' : `/petugas/verifikasi?id=${t.id}`} class="truncate text-sm font-semibold text-ink hover:text-brand-700">
									#{t.id} · {t.title}
								</a>
								<StatusBadge status={t.status} />
							</li>
						{/each}
					</ul>
				{/if}
			</Card>
		</div>
	</div>
</div>
