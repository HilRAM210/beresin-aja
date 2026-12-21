<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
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
</script>

<svelte:head>
	<title>Audit Log - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Audit Log</h1>
		<p class="mt-1 text-sm text-muted">Jejak aksi sensitif admin/petugas/sistem. Paling baru di atas.</p>
	</div>

	<Card class="p-5">
		<form method="GET" class="grid gap-3 md:grid-cols-5">
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Aksi</span>
				<select name="action" class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm">
					<option value="">Semua aksi</option>
					{#each data.actionOptions as a}
						<option value={a} selected={data.filters.action === a}>{a}</option>
					{/each}
				</select>
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Entitas</span>
				<input name="entity" value={data.filters.entity} placeholder="mis. app_config" class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Aktor (nama)</span>
				<input name="actor" value={data.filters.actor} placeholder="nama aktor" class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Dari</span>
				<input type="date" name="from" value={data.filters.from} class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Sampai</span>
				<input type="date" name="to" value={data.filters.to} class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<div class="md:col-span-5 flex gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<a href="/admin/audit" class="inline-flex items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-surface">Reset</a>
			</div>
		</form>
	</Card>

	<Card class="overflow-hidden">
		<div class="overflow-x-auto">
			<table class="min-w-full text-sm">
				<thead class="bg-surface text-left text-xs font-bold uppercase tracking-wide text-muted">
					<tr>
						<th class="px-4 py-3">Waktu</th>
						<th class="px-4 py-3">Aktor</th>
						<th class="px-4 py-3">Aksi</th>
						<th class="px-4 py-3">Entitas</th>
						<th class="px-4 py-3">Detail</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row (row.id)}
						<tr class="border-t border-line align-top">
							<td class="px-4 py-3 whitespace-nowrap text-muted">{new Date(row.createdAt).toLocaleString('id-ID')}</td>
							<td class="px-4 py-3">
								<div class="font-semibold text-ink">{row.actorName ?? 'Sistem'}</div>
								<div class="text-xs text-muted">{row.actorEmail ?? (row.actorId ? `#${row.actorId}` : '-')}</div>
							</td>
							<td class="px-4 py-3"><span class="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-800">{row.action}</span></td>
							<td class="px-4 py-3">
								<div class="font-semibold text-ink">{row.entity}</div>
								<div class="text-xs text-muted">{row.entityId ?? '-'}</div>
							</td>
							<td class="px-4 py-3">
								<div class="text-xs text-muted">before: {short(row.before)}</div>
								<div class="text-xs text-muted">after: {short(row.after)}</div>
								<button class="mt-1 text-xs font-bold text-brand-700 hover:underline" type="button" onclick={() => (openId = openId === row.id ? null : row.id)}>
									{openId === row.id ? 'Tutup' : 'Lihat JSON'}
								</button>
								{#if openId === row.id}
									<div class="mt-2 grid gap-2 md:grid-cols-2">
										<pre class="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] text-slate-100">{fmt(row.before)}</pre>
										<pre class="max-h-56 overflow-auto rounded-xl bg-slate-950 p-3 text-[11px] text-slate-100">{fmt(row.after)}</pre>
									</div>
								{/if}
							</td>
						</tr>
					{:else}
						<tr><td colspan="5" class="p-4"><EmptyState title="Belum ada audit log" description="Aksi sensitif akan tercatat di sini." /></td></tr>
					{/each}
				</tbody>
			</table>
		</div>
	</Card>
</div>
