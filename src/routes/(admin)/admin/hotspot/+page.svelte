<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Hotspot - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Hotspot Recurrence</h1>
		<p class="mt-1 text-sm text-muted">Titik dengan laporan berulang (recurrence). Informasi untuk koordinasi, bukan sanksi otomatis.</p>
	</div>

	<div class="grid gap-4 md:grid-cols-3">
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Ambang</div><div class="mt-2 text-2xl font-extrabold text-ink">&ge; {data.config.threshold}</div><div class="text-xs text-muted">recurrence</div></Card>
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Periode</div><div class="mt-2 text-2xl font-extrabold text-ink">{data.config.periodDays} hari</div></Card>
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Radius acuan</div><div class="mt-2 text-2xl font-extrabold text-ink">{data.config.radiusM} m</div></Card>
	</div>

	<Card class="p-5">
		<h2 class="text-lg font-extrabold text-ink">Peta Hotspot</h2>
		<p class="mb-4 text-sm text-muted">Placeholder peta (integrasi Google Maps wilayah Banten dipasang saat data geo/map dipakai penuh). Daftar hotspot tetap tersedia di bawah.</p>
		<div class="flex h-56 items-center justify-center rounded-2xl border border-dashed border-line bg-surface text-sm text-muted">
			Peta Banten (hotspot overlay) - akan ditampilkan saat integrasi map aktif.
		</div>
	</Card>

	<Card class="overflow-hidden">
		<div class="border-b border-line px-5 py-4">
			<h2 class="text-lg font-extrabold text-ink">Daftar Hotspot</h2>
			<p class="text-sm text-muted">Titik yang memenuhi ambang recurrence dalam periode.</p>
		</div>
		<div class="overflow-x-auto">
			<table class="min-w-full text-sm">
				<thead class="bg-surface text-left text-xs font-bold uppercase tracking-wide text-muted">
					<tr>
						<th class="px-4 py-3">Titik/Area</th>
						<th class="px-4 py-3">Jumlah recurrence</th>
						<th class="px-4 py-3">Periode terlihat</th>
						<th class="px-4 py-3">Laporan terkait</th>
					</tr>
				</thead>
				<tbody>
					{#each data.hotspots as h, i}
						<tr class="border-t border-line align-top">
							<td class="px-4 py-3">
								<div class="font-semibold text-ink">{h.placeLabel ?? `Titik #${i + 1}`}</div>
								<div class="text-xs text-muted">Ref laporan: #{h.relatedReportId ?? '-'} · ({h.lat?.toFixed?.(5) ?? '-'}, {h.lng?.toFixed?.(5) ?? '-'})</div>
							</td>
							<td class="px-4 py-3"><span class="rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-700">{h.total}</span></td>
							<td class="px-4 py-3 text-xs text-muted">{new Date(h.firstSeen as any).toLocaleDateString('id-ID')} - {new Date(h.lastSeen as any).toLocaleDateString('id-ID')}</td>
							<td class="px-4 py-3 text-xs text-muted">
								{#if h.relatedReportId && (data.byRelated as any)[h.relatedReportId]}
									{#each (data.byRelated as any)[h.relatedReportId].slice(0, 5) as r}
										<a class="block hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} {r.title} ({r.status})</a>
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
		</div>
	</Card>
</div>
