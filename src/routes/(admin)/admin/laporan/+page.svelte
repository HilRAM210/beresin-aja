<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { relationLabel, statusLabel, VOLUME_LEVEL_PENDING } from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function rowHref(id: number): string {
		return `/admin/laporan/${id}`;
	}
</script>

<svelte:head>
	<title>Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Laporan"
		subtitle="Periksa detail laporan, perbaiki status atau relasi, dan turunkan foto bila perlu. Setiap perubahan tercatat di Riwayat Aktivitas."
	/>

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field" style="min-width: 240px; flex: 2 1 0">
				<span>Cari</span>
				<input name="q" value={data.filters.q} placeholder="Judul, lokasi, atau nama pelapor" />
			</label>
			<label class="filter-field">
				<span>Status</span>
				<select name="status">
					<option value="">Semua status</option>
					{#each data.statuses as s}
						<option value={s} selected={data.filters.status === s}>{statusLabel(s)}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Penanda</span>
				<select name="flag">
					<option value="">Semua</option>
					<option value="auto" selected={data.filters.flag === 'auto'}>Diverifikasi otomatis</option>
					<option value="manual" selected={data.filters.flag === 'manual'}>Butuh penentuan tingkat</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				<Button href="/admin/laporan" size="sm" variant="secondary">Hapus filter</Button>
			</div>
		</form>
	</FilterBar>

	<div class="min-w-0">
		<TableShell cards>
			<table>
				<thead>
					<tr>
						<th>Laporan</th>
						<th>Status</th>
						<th>Relasi</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr>
							<td data-label="Laporan">
								<a
									class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700"
									href={rowHref(r.id)}
									title={r.title}
								>
									<span class="tabular-nums">#{r.id}</span>
									{r.title}
								</a>
								<div class="mt-0.5 truncate text-[11px] text-muted">{r.reporterName}</div>
								<div class="truncate text-[11px] text-muted">{r.placeLabel ?? '-'}</div>
								<div class="text-[11px] text-muted tabular-nums">{formatDateTime(r.createdAt)}</div>
							</td>
							<td data-label="Status" class="text-xs">
								<StatusBadge status={r.status} />
								{#if r.autoVerified}
									<div class="mt-1"><Chip tone="sky">Diverifikasi otomatis</Chip></div>
								{/if}
								{#if r.needsManualBracket}
									<div class="mt-1"><Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip></div>
								{/if}
							</td>
							<td data-label="Relasi" class="text-xs">
								{#if r.relationType}
									<span class="text-muted">
										{relationLabel(r.relationType)} ke laporan
										<span class="font-semibold text-ink tabular-nums">#{r.relatedReportId ?? r.duplicateOfId ?? '-'}</span>
									</span>
								{:else}
									<span class="text-muted">-</span>
								{/if}
							</td>
							<td data-label="Aksi">
								<Button href={rowHref(r.id)} variant="secondary" size="sm">Detail</Button>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="4" class="p-4">
								<EmptyState title="Tidak ada laporan" description="Coba ubah kata kunci atau filter." />
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
		<p class="mt-3 px-1 text-xs text-muted">Menampilkan {data.rows.length} laporan terbaru.</p>
	</div>
</div>
