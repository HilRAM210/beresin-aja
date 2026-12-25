<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { Calendar, Flame, MapPin, Repeat } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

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
		a.download = 'hotspot-recurrence.csv';
		a.click();
		URL.revokeObjectURL(url);
	}

	const pins = $derived(
		data.hotspots
			.map((h, i) => ({
				id: i,
				lat: Number(h.lat),
				lng: Number(h.lng),
				title: `${h.placeLabel ?? `Titik #${i + 1}`} · ${h.total} recurrence`,
				color: '#e11d48'
			}))
			.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
	);
</script>

<svelte:head>
	<title>Hotspot - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Hotspot Recurrence"
		subtitle="Titik dengan laporan berulang (recurrence). Informasi untuk koordinasi, bukan sanksi otomatis."
	/>

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
		<StatCard
			label="Ambang"
			value={`≥ ${data.config.threshold}`}
			hint="laporan recurrence"
			icon={Repeat}
			tone="rose"
		/>
		<StatCard
			label="Periode"
			value={`${data.config.periodDays} hari`}
			hint="jendela pengamatan"
			icon={Calendar}
			tone="sky"
		/>
		<StatCard
			label="Radius acuan"
			value={`${data.config.radiusM} m`}
			hint="titik yang dianggap sama"
			icon={MapPin}
			tone="brand"
		/>
	</div>

	<SectionCard
		title="Peta Hotspot"
		description="Sebaran titik recurrence yang memenuhi ambang."
		icon={Flame}
		tone="rose"
		bodyClass="p-5 pt-3"
	>
		{#if pins.length > 0}
			<MapView {pins} height="340px" />
		{:else}
			<div class="flex h-56 items-center justify-center rounded-2xl border border-dashed border-line bg-surface text-sm text-muted">
				Belum ada titik hotspot untuk ditampilkan di peta.
			</div>
		{/if}
	</SectionCard>

	<SectionCard
		title="Daftar Hotspot"
		description="Titik yang memenuhi ambang recurrence dalam periode."
		icon={Flame}
		tone="rose"
		bodyClass="px-0 pt-2 pb-0"
	>
		{#snippet action()}
			<Button type="button" variant="secondary" size="sm" onclick={exportCsv}>Ekspor CSV</Button>
		{/snippet}
		<TableShell bare stickyFirst>
			<table>
				<thead>
					<tr>
						<th>Titik / Area</th>
						<th>Jumlah recurrence</th>
						<th>Periode terlihat</th>
						<th>Laporan terkait</th>
					</tr>
				</thead>
				<tbody>
					{#each data.hotspots as h, i}
						<tr>
							<td>
								<div class="font-semibold text-ink">{h.placeLabel ?? `Titik #${i + 1}`}</div>
								<div class="text-xs text-muted tabular-nums">Ref laporan: #{h.relatedReportId ?? '-'} · ({h.lat?.toFixed?.(5) ?? '-'}, {h.lng?.toFixed?.(5) ?? '-'})</div>
							</td>
							<td><span class="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700 tabular-nums">{h.total}</span></td>
							<td class="text-xs text-muted tabular-nums">
								{new Date(h.firstSeen as any).toLocaleDateString('id-ID')} – {new Date(h.lastSeen as any).toLocaleDateString('id-ID')}
							</td>
							<td class="text-xs text-muted">
								{#if h.relatedReportId && (data.byRelated as any)[h.relatedReportId]}
									{#each (data.byRelated as any)[h.relatedReportId].slice(0, 5) as r}
										<a class="line-clamp-2 block break-words hover:text-brand-700" href={`/admin/laporan?id=${r.id}`} title={r.title}>#{r.id} {r.title} ({r.status})</a>
									{/each}
								{:else}
									<span>-</span>
								{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="p-4"><EmptyState title="Belum ada hotspot" description="Hotspot muncul saat recurrence di titik yang sama mencapai ambang." /></td></tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
	</SectionCard>
</div>
