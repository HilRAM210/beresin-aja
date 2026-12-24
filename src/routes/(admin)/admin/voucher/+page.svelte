<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import { Gift, Ticket } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Voucher - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Voucher"
		subtitle="Kelola katalog voucher dan stok kode. 1 kode hanya bisa ditukar 1 kali."
	/>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<div class="grid gap-5 xl:grid-cols-[1fr_1fr]">
		<SectionCard title="Tambah Katalog Voucher" description="Daftarkan voucher baru beserta harga poinnya." icon={Gift} tone="brand" bodyClass="p-5 pt-3">
			<form method="POST" action="?/createVoucher" class="space-y-4">
				<Field label="Nama voucher"><input name="name" required placeholder="Contoh: Voucher Makan Rp 10.000" /></Field>
				<Field label="Jenis"><input name="kind" required placeholder="makanan / gojek / ..." /></Field>
				<Field label="Harga poin"><input name="pointCost" type="number" min="1" required placeholder="500" /></Field>
				<Button type="submit">Tambah voucher</Button>
			</form>
		</SectionCard>

		<SectionCard title="Tambah Stok Kode" description="Tempel satu kode per baris. Kode duplikat akan ditolak." icon={Ticket} tone="sky" bodyClass="p-5 pt-3">
			<form method="POST" action="?/addCodes" class="space-y-4">
				<label class="block">
					<span class="text-xs font-semibold text-[#52625b]">Voucher</span>
					<select name="voucherId" required class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm">
						<option value="">Pilih voucher</option>
						{#each data.vouchers as v}
							<option value={v.id}>{v.name} ({v.pointCost} poin)</option>
						{/each}
					</select>
				</label>
				<label class="block">
					<span class="text-xs font-semibold text-[#52625b]">Kode (satu per baris)</span>
					<textarea name="codes" rows="7" required class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" placeholder="KODE-001&#10;KODE-002"></textarea>
				</label>
				<Button type="submit" variant="secondary">Tambah stok</Button>
			</form>
		</SectionCard>
	</div>

	<SectionCard title="Katalog & Stok" description="Ringkasan stok kode per voucher." icon={Gift} tone="brand" bodyClass="px-0 pt-2 pb-0">
		<TableShell bare stickyFirst>
			<table>
				<thead>
					<tr>
						<th>Voucher</th>
						<th>Harga</th>
						<th>Stok</th>
						<th>Status</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.vouchers as v (v.id)}
						<tr>
							<td>
								<div class="font-semibold text-ink">{v.name}</div>
								<div class="text-xs text-muted">Jenis: {v.kind}</div>
							</td>
							<td class="font-semibold text-ink tabular-nums">{v.pointCost} poin</td>
							<td class="text-xs text-muted tabular-nums">
								<div>Total: <span class="font-semibold text-ink">{v.stock.total}</span></div>
								<div>Tersedia: <span class="font-semibold text-emerald-700">{v.stock.tersedia}</span> · Tertukar: {v.stock.tertukar}</div>
								<div>Expired: {v.stock.expired} · Disabled: {v.stock.disabled}</div>
							</td>
							<td>
								<span class="rounded-full px-2.5 py-1 text-[11px] font-bold {v.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">{v.isActive ? 'Aktif' : 'Nonaktif'}</span>
							</td>
							<td>
								<form method="POST" action="?/toggleVoucher">
									<input type="hidden" name="id" value={v.id} />
									<button type="submit" class="rounded-xl border px-3 py-2 text-xs font-bold {v.isActive ? 'border-rose-200 text-rose-700 hover:bg-rose-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'}">
										{v.isActive ? 'Nonaktifkan' : 'Aktifkan'}
									</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
	</SectionCard>
</div>
