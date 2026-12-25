<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import {
		ACCOUNT_BLOCK_STATE,
		pointStateLabel,
		roleLabel
	} from '#lib/labels';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Pengguna - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Pengguna"
		subtitle="Periksa reputasi, poin, dan status akun pengguna."
	/>

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field" style="max-width: 420px">
				<span>Cari</span>
				<input name="q" value={data.q} placeholder="Nama atau email" />
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				<Button href="/admin/pengguna" size="sm" variant="secondary">Hapus filter</Button>
			</div>
		</form>
	</FilterBar>

	<TableShell cards>
		<table>
			<thead>
				<tr>
					<th>Pengguna</th>
					<th>Reputasi</th>
					<th>Laporan</th>
					<th>Poin</th>
					<th>Status</th>
					<th>Aksi</th>
				</tr>
			</thead>
			<tbody>
				{#each data.users as u (u.id)}
					<tr>
						<td data-label="Pengguna">
							<a class="font-semibold break-words text-ink hover:text-brand-700" href={`/admin/pengguna/${u.id}`}>{u.name}</a>
							<div class="text-xs break-words text-muted">{u.email}</div>
							<div class="text-[11px] text-muted">Peran: {roleLabel(u.role)}</div>
						</td>
						<td data-label="Reputasi" class="font-semibold text-ink tabular-nums">{u.reputation}</td>
						<td data-label="Laporan" class="tabular-nums">{u.reportCount}</td>
						<td data-label="Poin" class="text-xs tabular-nums">
							<div>
								<span class="font-semibold text-ink">{pointStateLabel('available')}</span>: {u.points.available}
							</div>
							<div class="text-muted">
								<span class="font-semibold">{pointStateLabel('pending')}</span>: {u.points.pending}
							</div>
						</td>
						<td data-label="Status">
							<span
								class="rounded-full px-2.5 py-1 text-[11px] font-bold {u.isBlocked
									? 'bg-rose-100 text-rose-700'
									: 'bg-emerald-100 text-emerald-800'}"
							>
								{u.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
							</span>
						</td>
						<td data-label="Aksi">
							<Button href={`/admin/pengguna/${u.id}`} size="sm" variant="secondary">Detail</Button>
						</td>
					</tr>
				{:else}
					<tr>
						<td colspan="6" class="p-4">
							<EmptyState title="Tidak ada pengguna" description="Coba ubah kata kunci pencarian." />
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</TableShell>
</div>
