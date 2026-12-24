<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let openId = $state<number | null>(null);

	function fmt(v: unknown) {
		if (v === null || v === undefined) return '-';
		if (typeof v === 'string') return v;
		try { return JSON.stringify(v, null, 2); } catch { return String(v); }
	}
	function short(v: unknown) {
		const s = fmt(v);
		return s.length > 80 ? s.slice(0, 80) + '…' : s;
	}
	function actionTone(action: string): 'rose' | 'amber' | 'sky' | 'brand' | 'neutral' {
		if (action.includes('INVALID')) return 'rose';
		if (action.includes('CONFIG')) return 'amber';
		if (action.includes('CLAIM')) return 'sky';
		if (action.includes('VERIFY') || action.includes('SAMPLING')) return 'brand';
		return 'neutral';
	}
</script>

<svelte:head>
	<title>Audit Log - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Audit Log"
		subtitle="Jejak aksi sensitif admin/petugas/sistem. Paling baru di atas."
	/>

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field">
				<span>Aksi</span>
				<select name="action">
					<option value="">Semua aksi</option>
					{#each data.actionOptions as a}
						<option value={a} selected={data.filters.action === a}>{a}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Entitas</span>
				<input name="entity" value={data.filters.entity} placeholder="mis. app_config" />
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

	<TableShell stickyFirst>
		<table>
			<thead>
				<tr>
					<th>Waktu</th>
					<th>Aktor</th>
					<th>Aksi</th>
					<th>Entitas</th>
					<th>Detail</th>
				</tr>
			</thead>
			<tbody>
				{#each data.rows as row (row.id)}
					<tr>
						<td class="text-xs whitespace-nowrap text-muted tabular-nums">{new Date(row.createdAt).toLocaleString('id-ID')}</td>
						<td>
							<div class="font-semibold text-ink">{row.actorName ?? 'Sistem'}</div>
							<div class="text-xs text-muted">{row.actorEmail ?? (row.actorId ? `#${row.actorId}` : '-')}</div>
						</td>
						<td><Chip tone={actionTone(row.action)}>{row.action}</Chip></td>
						<td>
							<div class="font-semibold text-ink">{row.entity}</div>
							<div class="text-xs text-muted">{row.entityId ?? '-'}</div>
						</td>
						<td>
							<div class="text-xs text-muted">before: {short(row.before)}</div>
							<div class="text-xs text-muted">after: {short(row.after)}</div>
							<button class="mt-1 text-xs font-bold text-brand-700 hover:underline" type="button" onclick={() => (openId = openId === row.id ? null : row.id)}>
								{openId === row.id ? 'Tutup' : 'Lihat JSON'}
							</button>
							{#if openId === row.id}
								<div class="mt-2 grid gap-2 md:grid-cols-2">
									<pre class="max-h-56 max-w-full overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] break-words whitespace-pre-wrap text-slate-100">{fmt(row.before)}</pre>
									<pre class="max-h-56 max-w-full overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] break-words whitespace-pre-wrap text-slate-100">{fmt(row.after)}</pre>
								</div>
							{/if}
						</td>
					</tr>
				{:else}
					<tr><td colspan="5" class="p-4"><EmptyState title="Belum ada audit log" description="Aksi sensitif akan tercatat di sini." /></td></tr>
				{/each}
			</tbody>
		</table>
	</TableShell>
</div>
