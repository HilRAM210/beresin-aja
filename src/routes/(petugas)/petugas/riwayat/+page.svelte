<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function fmtTime(date: Date | string): string {
		return new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
	}

	function fmtJson(value: unknown): string {
		if (value == null) return '-';
		try {
			return JSON.stringify(value, null, 1);
		} catch {
			return String(value);
		}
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
	<title>Riwayat Aksi — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title="Riwayat Aksi"
		subtitle="Jejak aksi sensitif yang kamu lakukan (triage, claim, verifikasi)."
	/>

	<TableShell stickyFirst>
		<table>
			<thead>
				<tr>
					<th>Waktu</th>
					<th>Aksi</th>
					<th>Entitas</th>
					<th>Detail</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td class="text-xs whitespace-nowrap text-muted tabular-nums">{fmtTime(row.createdAt)}</td>
						<td><Chip tone={toneFor(row.action)}>{row.action}</Chip></td>
						<td class="text-xs">
							<span class="font-semibold text-ink">{row.entity}</span>
							{#if row.entityId}<span class="text-muted"> #{row.entityId}</span>{/if}
						</td>
						<td class="text-xs">
							{#if row.before || row.after}
								<details>
									<summary class="cursor-pointer font-semibold text-brand-700">Lihat before/after</summary>
									<pre class="mt-2 max-w-full overflow-x-auto rounded-xl bg-surface p-2 text-[11px] break-words whitespace-pre-wrap text-[#52625b]">before: {fmtJson(row.before)}
after: {fmtJson(row.after)}</pre>
								</details>
							{:else}
								<span class="text-muted">-</span>
							{/if}
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="4" class="p-4">
							<EmptyState title="Belum ada riwayat aksi" description="Aksi triage, claim, dan verifikasi akan tercatat di sini." />
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</TableShell>
</div>
