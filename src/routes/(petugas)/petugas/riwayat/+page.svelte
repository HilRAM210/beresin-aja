<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import NavTabs from '#lib/components/ui/NavTabs.svelte';
	import {
		auditActionLabel,
		pointStateLabel,
		statusLabel,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const tabs = [
		{ href: '/petugas/tugas', label: 'Klaim Aktif', match: '/petugas/tugas' },
		{ href: '/petugas/tugas?tab=ambil', label: 'Siap Diambil', match: '/petugas/tugas?tab=ambil' },
		{ href: '/petugas/riwayat', label: 'Riwayat', match: '/petugas/riwayat' }
	];

	const KEY_LABELS: Record<string, string> = {
		status: 'Status',
		reason: 'Alasan',
		note: 'Catatan',
		bracket: 'Tingkat volume',
		bracket_ai: 'Tingkat volume',
		bracket_final: 'Tingkat volume',
		state: 'Status poin',
		is_hidden: 'Foto disembunyikan',
		isHidden: 'Foto disembunyikan',
		reputation: 'Reputasi',
		reputation_delta: 'Reputasi',
		result: 'Hasil'
	};

	const RESULT_LABELS: Record<string, string> = {
		clean: 'Dinyatakan bersih',
		rejected_after: 'Bukti ditolak'
	};

	const ENTITY_LABELS: Record<string, string> = {
		app_config: 'Konfigurasi',
		config: 'Konfigurasi'
	};

	let openRows = $state<Set<number>>(new Set());

	function toggleRow(id: number) {
		const next = new Set(openRows);
		if (next.has(id)) next.delete(id);
		else next.add(id);
		openRows = next;
	}

	function isRecord(value: unknown): value is Record<string, unknown> {
		return typeof value === 'object' && value !== null && !Array.isArray(value);
	}

	function keyLabel(key: string): string {
		const mapped = KEY_LABELS[key];
		if (mapped) return mapped;
		const spaced = key.replace(/_/g, ' ');
		return spaced.charAt(0).toUpperCase() + spaced.slice(1);
	}

	function formatValue(key: string, value: unknown): string {
		if (value == null || value === '') return '-';
		if (typeof value === 'boolean') return value ? 'ya' : 'tidak';
		if (typeof value === 'object') {
			try {
				return JSON.stringify(value);
			} catch {
				return String(value);
			}
		}
		const text = String(value);
		if (key === 'status') return statusLabel(text);
		if (key === 'state') return pointStateLabel(text);
		if (key === 'result') return RESULT_LABELS[text] ?? text;
		if (key === 'bracket' || key === 'bracket_ai' || key === 'bracket_final') return volumeLevelLabel(text);
		return text;
	}

	/** Baris diff manusiawan: "Label: nilai sebelum ke nilai sesudah". */
	function diffRows(after: unknown, before: unknown): Array<{ label: string; from: string; to: string }> {
		if (!isRecord(after)) return [];
		const beforeRec = isRecord(before) ? before : {};
		return Object.entries(after).map(([key, value]) => ({
			label: keyLabel(key),
			from: formatValue(key, beforeRec[key]),
			to: formatValue(key, value)
		}));
	}

	function entityLabel(entity: string): string {
		return ENTITY_LABELS[entity] ?? entity;
	}

	function toneFor(action: string): 'amber' | 'sky' | 'rose' | 'brand' | 'neutral' {
		if (action === 'INVALID_REPORT') return 'rose';
		if (action === 'UPDATE_STATUS' || action === 'SET_MANUAL_BRACKET') return 'amber';
		if (action === 'CLAIM_REPORT') return 'sky';
		if (action === 'VERIFY_REPORT') return 'brand';
		return 'neutral';
	}
</script>

<svelte:head>
	<title>Riwayat Aksi - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title="Riwayat Aksi"
		subtitle="Semua tindakan yang kamu lakukan di aplikasi, terbaru di atas."
	/>

	<NavTabs items={tabs} />

	<TableShell cards>
		<table>
			<thead>
				<tr>
					<th>Waktu</th>
					<th>Aksi</th>
					<th>Objek</th>
					<th>Detail</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td data-label="Waktu" class="text-xs whitespace-nowrap text-muted tabular-nums">{formatDateTime(row.createdAt)}</td>
						<td data-label="Aksi"><Chip tone={toneFor(row.action)}>{auditActionLabel(row.action)}</Chip></td>
						<td data-label="Objek" class="text-xs">
							{#if row.entity === 'report' && row.entityId}
								<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/peta?id=${row.entityId}`}>
									Laporan #{row.entityId}
								</a>
							{:else}
								<span class="font-semibold text-ink">{entityLabel(row.entity)}</span>
								{#if row.entity !== 'report' && row.entityId}
									<span class="text-muted tabular-nums">#{row.entityId}</span>
								{/if}
							{/if}
						</td>
						<td data-label="Detail" class="text-xs">
							{#if row.before || row.after}
								{@const rows = diffRows(row.after, row.before)}
								<button
									type="button"
									class="font-semibold text-brand-700 hover:text-brand-800"
									aria-expanded={openRows.has(row.id)}
									onclick={() => toggleRow(row.id)}
								>
									{openRows.has(row.id) ? 'Tutup detail' : 'Lihat detail'}
								</button>
								{#if openRows.has(row.id)}
									{#if rows.length > 0}
										<dl class="mt-2 space-y-1 rounded-xl bg-surface p-2 text-[11px]">
											{#each rows as d}
												<div class="flex flex-wrap items-baseline gap-x-2">
													<dt class="font-bold text-ink">{d.label}:</dt>
													<dd class="text-muted">
														<span class="tabular-nums">{d.from}</span>
														<span aria-hidden="true">→</span>
														<span class="tabular-nums">{d.to}</span>
													</dd>
												</div>
											{/each}
										</dl>
									{:else}
										<p class="mt-2 text-muted">Tidak ada detail.</p>
									{/if}
								{/if}
							{:else}
								<span class="text-muted">-</span>
							{/if}
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="4" class="p-4">
							<EmptyState title="Belum ada riwayat aksi" description="Aksi triase, klaim, dan verifikasi akan tercatat di sini." />
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</TableShell>

	<p class="text-xs text-muted">Menampilkan 100 tindakan terbaru.</p>
</div>
