<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import {
		auditActionLabel,
		auditEntityLabel,
		pointStateLabel,
		roleLabel,
		statusLabel,
		verifyResultLabel,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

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
		result: 'Hasil',
		role: 'Peran',
		name: 'Nama',
		email: 'Email',
		area: 'Area kerja',
		claimedBy: 'Petugas pembersih',
		claimedExpiresAt: 'Batas waktu klaim',
		cleanedAt: 'Waktu dibersihkan',
		pendingPoints: 'Poin menunggu',
		selfVerify: 'Verifikasi mandiri',
		needsManualBracket: 'Perlu penentuan tingkat'
	};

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
		if (key === 'role') return roleLabel(text);
		if (key === 'result') return verifyResultLabel(text);
		if (key === 'bracket' || key === 'bracket_ai' || key === 'bracket_final') return volumeLevelLabel(text);
		return text;
	}

	interface DiffRow {
		label: string;
		from: string;
		to: string;
		/** Bantuan developer di tooltip, tidak tampil sebagai teks. */
		hint?: string;
	}

	/** Baris diff manusiawi: "Label: nilai sebelum ke nilai sesudah". */
	function diffRows(after: unknown, before: unknown, hint?: string): DiffRow[] {
		if (isRecord(after)) {
			const beforeRec = isRecord(before) ? before : {};
			return Object.entries(after).map(([key, value]) => ({
				label: keyLabel(key),
				from: formatValue(key, beforeRec[key]),
				to: formatValue(key, value)
			}));
		}
		if (after == null) return [];
		return [{ label: 'Nilai', from: formatValue('', before), to: formatValue('', after), hint }];
	}

	function toneFor(action: string): 'rose' | 'amber' | 'sky' | 'brand' | 'violet' | 'orange' | 'neutral' {
		if (action === 'INVALID_REPORT') return 'rose';
		if (action === 'BLOCK_USER' || action === 'UNBLOCK_USER' || action === 'TAKEDOWN_PHOTO') return 'rose';
		if (action.includes('VOUCHER')) return 'violet';
		if (action === 'UPDATE_CONFIG') return 'orange';
		if (action.startsWith('CREATE_') || action === 'UPDATE_PETUGAS' || action === 'UPDATE_REPUTATION') return 'sky';
		if (action.includes('VERIFY') || action.includes('SAMPLING')) return 'brand';
		if (action === 'UPDATE_STATUS' || action === 'SET_MANUAL_BRACKET' || action === 'OVERRIDE_RELATION') return 'amber';
		return 'neutral';
	}
</script>

<svelte:head>
	<title>Riwayat Aktivitas - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Riwayat Aktivitas"
		subtitle="Semua perubahan penting yang dilakukan admin, petugas, dan sistem, terbaru di atas."
	/>

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field">
				<span>Aksi</span>
				<select name="action">
					<option value="">Semua aksi</option>
					{#each data.actionOptions as a (a)}
						<option value={a} selected={data.filters.action === a}>{auditActionLabel(a)}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Objek</span>
				<select name="entity">
					<option value="">Semua objek</option>
					{#each data.entityOptions as e (e)}
						<option value={e} selected={data.filters.entity === e}>{auditEntityLabel(e)}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Aktor (nama)</span>
				<input name="actor" value={data.filters.actor} placeholder="nama aktor" />
			</label>
			<label class="filter-field">
				<span>Dari</span>
				<input type="date" name="from" value={data.filters.from} />
			</label>
			<label class="filter-field">
				<span>Sampai</span>
				<input type="date" name="to" value={data.filters.to} />
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<Button href="/admin/audit" size="sm" variant="secondary">Reset</Button>
			</div>
		</form>
	</FilterBar>

	<TableShell cards>
		<table>
			<thead>
				<tr>
					<th>Waktu</th>
					<th>Aktor</th>
					<th>Aksi</th>
					<th>Objek</th>
					<th>Detail</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td data-label="Waktu" class="text-xs whitespace-nowrap text-muted tabular-nums">{formatDateTime(row.createdAt)}</td>
						<td data-label="Aktor">
							<div class="font-semibold text-ink">{row.actorName ?? 'Sistem'}</div>
							<div class="text-xs text-muted">{row.actorEmail ?? (row.actorId ? `#${row.actorId}` : '-')}</div>
						</td>
						<td data-label="Aksi"><Chip tone={toneFor(row.action)}>{auditActionLabel(row.action)}</Chip></td>
						<td data-label="Objek" class="text-xs">
							{#if row.entity === 'report' && row.entityId}
								<a class="font-semibold text-ink hover:text-brand-700" href={`/admin/laporan?id=${row.entityId}`}>
									Laporan #{row.entityId}
								</a>
							{:else}
								<span class="font-semibold text-ink">{auditEntityLabel(row.entity)}</span>
								{#if row.entityId && /^\d+$/.test(row.entityId)}
									<span class="text-muted tabular-nums">#{row.entityId}</span>
								{/if}
							{/if}
						</td>
						<td data-label="Detail" class="text-xs">
							{#if row.before || row.after}
								{@const rows = diffRows(
									row.after,
									row.before,
									row.entity === 'app_config' ? (row.entityId ?? undefined) : undefined
								)}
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
													<dt class="font-bold text-ink" title={d.hint}>{d.label}:</dt>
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
						<td colspan="5" class="p-4">
							<EmptyState title="Belum ada riwayat aktivitas" description="Perubahan penting di aplikasi akan tercatat di sini." />
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</TableShell>

	<p class="text-xs text-muted">Menampilkan 200 aktivitas terbaru.</p>
</div>
