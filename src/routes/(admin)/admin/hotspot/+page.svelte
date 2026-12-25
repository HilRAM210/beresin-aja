<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { Calendar, Flame, MapPin, Repeat } from '@lucide/svelte';
	import { statusShort } from '#lib/labels';
	import { formatDate, formatNumber } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	type RelatedReport = { id: number; title: string; status: string };

	function relatedReports(h: (typeof data.hotspots)[number]): RelatedReport[] {
		if (h.relatedReportId == null) return [];
		const map = data.byRelated as unknown as Record<string, RelatedReport[]>;
		return map[String(h.relatedReportId)] ?? [];
	}

	const relatedByHotspot = $derived(data.hotspots.map((h) => relatedReports(h)));

	function exportCsv() {
		const header = [
			'place_label',
			'lat',
			'lng',
			'recurrence',
			'first_seen',
			'last_seen',
			'related_report_id'
		];
		const rows = data.hotspots.map((h) => [
			h.placeLabel ?? '',
			h.lat ?? '',
			h.lng ?? '',
			h.total,
			h.firstSeen ? new Date(h.firstSeen as any).toISOString() : '',
			h.lastSeen ? new Date(h.lastSeen as any).toISOString() : '',
			h.relatedReportId ?? ''
		]);
		const csv = [header, ...rows]
			.map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
			.join('\n');
		const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = 'titik-laporan-berulang.csv';
		a.click();
		URL.revokeObjectURL(url);
	}

	const pins = $derived(
		data.hotspots
			.map((h, i) => ({
				id: i,
				lat: Number(h.lat),
				lng: Number(h.lng),
				title: `${h.placeLabel ?? `Titik #${i + 1}`} (${formatNumber(h.total)} laporan berulang)`,
				color: '#e11d48'
			}))
			.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
	);
</script>

<svelte:head>
	<title>Titik Laporan Berulang - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Analitik"
		title="Titik Laporan Berulang"
		subtitle="Lokasi dengan laporan berulang yang perlu perhatian. Informasi untuk koordinasi, bukan sanksi otomatis."
	/>

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
		<StatCard
			label="Ambang"
			value={`${formatNumber(data.config.threshold)} laporan`}
			hint="laporan berulang"
			icon={Repeat}
			tone="rose"
		/>
		<StatCard
			label="Periode"
			value={`${formatNumber(data.config.periodDays)} hari`}
			hint="jendela pengamatan"
			icon={Calendar}
			tone="sky"
		/>
		<StatCard
			label="Radius pengelompokan"
			value={`${formatNumber(data.config.radiusM)} m`}
			hint="Titik dalam radius ini dianggap lokasi yang sama."
			icon={MapPin}
			tone="brand"
		/>
	</div>

	<SectionCard
		title="Peta Titik Laporan Berulang"
		description="Sebaran titik laporan berulang yang memenuhi ambang."
		icon={Flame}
		tone="rose"
		bodyClass="p-5 pt-3"
	>
		{#if pins.length > 0}
			<MapView {pins} height="340px" />
		{:else}
			<div class="flex h-56 items-center justify-center rounded-2xl border border-dashed border-line bg-surface text-sm text-muted">
				Belum ada titik laporan berulang untuk ditampilkan di peta.
			</div>
		{/if}
	</SectionCard>

	<SectionCard
		title="Daftar Titik Laporan Berulang"
		description="Titik yang memenuhi ambang laporan berulang dalam periode."
		icon={Flame}
		tone="rose"
		bodyClass="px-0 pt-2 pb-0"
	>
		{#snippet action()}
			<Button type="button" variant="secondary" size="sm" onclick={exportCsv}>Ekspor CSV</Button>
		{/snippet}
		<TableShell bare cards>
			<table>
				<thead>
					<tr>
						<th>Titik / Area</th>
						<th>Jumlah laporan berulang</th>
						<th>Periode data</th>
						<th>Laporan terkait</th>
					</tr>
				</thead>
				<tbody>
					{#each data.hotspots as h, i}
						<tr>
							<td data-label="Titik / Area">
								<div class="font-semibold text-ink">{h.placeLabel ?? `Titik #${i + 1}`}</div>
								<div class="text-xs text-muted">
									Koordinat:
									<span class="tabular-nums">{h.lat?.toFixed?.(5) ?? '-'}, {h.lng?.toFixed?.(5) ?? '-'}</span>
								</div>
							</td>
							<td data-label="Jumlah laporan berulang">
								<span class="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 tabular-nums">{formatNumber(h.total)}</span>
							</td>
							<td data-label="Periode data" class="text-xs text-muted tabular-nums">
								{formatDate(h.firstSeen)} sampai {formatDate(h.lastSeen)}
							</td>
							<td data-label="Laporan terkait" class="text-xs">
								{#if relatedByHotspot[i].length > 0}
									<ul class="space-y-1">
										{#each relatedByHotspot[i].slice(0, 5) as r (r.id)}
											<li class="flex flex-wrap items-baseline gap-x-1.5">
												<a
													class="font-semibold text-ink hover:text-brand-700"
													href={`/admin/laporan?id=${r.id}`}
													title={r.title}
												>
													Laporan <span class="tabular-nums">#{r.id}</span>
												</a>
												<span class="text-[10px] font-semibold text-muted">{statusShort(r.status)}</span>
											</li>
										{/each}
									</ul>
									{#if relatedByHotspot[i].length > 5}
										<p class="mt-1 text-[11px] text-muted">+{formatNumber(relatedByHotspot[i].length - 5)} lagi</p>
									{/if}
								{:else}
									<span class="text-muted">-</span>
								{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="p-4"><EmptyState title="Belum ada titik laporan berulang" description="Titik laporan berulang muncul saat beberapa laporan berada di lokasi yang sama dan mencapai ambang." /></td></tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
	</SectionCard>
</div>
