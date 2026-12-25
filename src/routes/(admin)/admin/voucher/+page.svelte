<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { Ban, CheckCircle2, Gift, Pencil, Ticket, Trash2 } from '@lucide/svelte';
	import { formatNumber } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const KINDS = [
		{ value: 'makanan', label: 'Makanan' },
		{ value: 'transportasi', label: 'Transportasi' },
		{ value: 'pulsa', label: 'Pulsa' },
		{ value: 'belanja', label: 'Belanja' },
		{ value: 'lainnya', label: 'Lainnya' }
	];

	function kindLabel(kind: string): string {
		return kind.charAt(0).toUpperCase() + kind.slice(1);
	}

	const CODES_PLACEHOLDER = 'KODE-001\nKODE-002';

	let disableConfirmOpen = $state(false);
	let disableConfirmed = $state(false);
	let disableFormEl = $state<HTMLFormElement | undefined>(undefined);

	// --- Edit voucher ---
	let editTarget = $state<{ id: number; name: string; kind: string; pointCost: number } | null>(null);

	const enhanceEdit: SubmitFunction = () => {
		return async ({ result, update }) => {
			await update({ reset: false });
			if (result.type === 'success') editTarget = null;
		};
	};

	// --- Hapus voucher ---
	let deleteConfirmOpen = $state(false);
	let deleteConfirmed = $state(false);
	let deleteFormEl = $state<HTMLFormElement | undefined>(undefined);
	let deleteName = $state('');

	const enhanceDelete: SubmitFunction = ({ cancel, formElement }) => {
		if (!deleteConfirmed) {
			cancel();
			deleteFormEl = formElement;
			deleteConfirmOpen = true;
			return;
		}
		deleteConfirmed = false;
	};

	function confirmDelete() {
		deleteConfirmOpen = false;
		deleteConfirmed = true;
		deleteFormEl?.requestSubmit();
	}

	// Sukses → toast; error tetap tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	const enhanceDisable: SubmitFunction = ({ cancel, formElement }) => {
		if (!disableConfirmed) {
			cancel();
			disableFormEl = formElement;
			disableConfirmOpen = true;
			return;
		}
		disableConfirmed = false;
	};

	function confirmDisable() {
		disableConfirmOpen = false;
		disableConfirmed = true;
		disableFormEl?.requestSubmit();
	}
</script>

<svelte:head>
	<title>Voucher - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Voucher"
		subtitle="Kelola katalog voucher dan stok kode. Setiap kode bisa ditukar satu kali."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid gap-5 xl:grid-cols-[1fr_1fr]">
		<SectionCard title="Tambah Katalog Voucher" description="Daftarkan voucher baru beserta harga poinnya." icon={Gift} tone="brand" bodyClass="p-5 pt-3">
			<form method="POST" action="?/createVoucher" use:enhance class="space-y-4">
				<Field label="Nama voucher" required><input name="name" required placeholder="Contoh: Voucher Makan Rp 10.000" /></Field>
				<Field label="Jenis" required>
					<select name="kind" required>
						<option value="">Pilih jenis</option>
						{#each KINDS as k (k.value)}
							<option value={k.value}>{k.label}</option>
						{/each}
					</select>
				</Field>
				<Field label="Harga poin" required><input name="pointCost" type="number" min="1" required placeholder="500" /></Field>
				<Button type="submit">Tambah voucher</Button>
			</form>
		</SectionCard>

		<SectionCard
			title="Tambah Stok Kode"
			description="Tulis atau tempel satu kode per baris. Bila ada kode duplikat, seluruh penambahan dibatalkan."
			icon={Ticket}
			tone="sky"
			bodyClass="p-5 pt-3"
		>
			<form method="POST" action="?/addCodes" use:enhance class="space-y-4">
				<label class="block">
					<span class="text-xs font-semibold text-[#52625b]">Voucher</span>
					<select name="voucherId" required class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm">
						<option value="">Pilih voucher</option>
						{#each data.vouchers as v (v.id)}
							<option value={v.id}>{v.name} ({formatNumber(v.pointCost)} poin)</option>
						{/each}
					</select>
				</label>
				<label class="block">
					<span class="text-xs font-semibold text-[#52625b]">Kode (satu per baris)</span>
					<textarea name="codes" rows="7" required class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" placeholder={CODES_PLACEHOLDER}></textarea>
				</label>
				<p class="rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
					{data.codeExpiryDays > 0
						? `Setiap kode kedaluwarsa ${formatNumber(data.codeExpiryDays)} hari setelah ditambahkan.`
						: 'Kode tidak punya batas kedaluwarsa.'}
				</p>
				<Button type="submit" variant="secondary">Tambah stok</Button>
			</form>
		</SectionCard>
	</div>

	<SectionCard title="Katalog & Stok" description="Ringkasan stok kode per voucher." icon={Gift} tone="brand" bodyClass="px-0 pt-2 pb-0">
		<TableShell bare cards>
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
							<td data-label="Voucher">
								<div class="font-semibold text-ink">{v.name}</div>
								<div class="text-xs text-muted">Jenis: {kindLabel(v.kind)}</div>
							</td>
							<td data-label="Harga" class="font-semibold text-ink tabular-nums">{formatNumber(v.pointCost)} poin</td>
							<td data-label="Stok" class="text-xs text-muted">
								<div>Total: <span class="font-semibold text-ink tabular-nums">{formatNumber(v.stock.total)}</span></div>
								<div>Tersedia: <span class="font-semibold text-emerald-700 tabular-nums">{formatNumber(v.stock.tersedia)}</span></div>
								<div>Tertukar: <span class="font-semibold text-ink tabular-nums">{formatNumber(v.stock.tertukar)}</span></div>
								<div>Kedaluwarsa: <span class="tabular-nums">{formatNumber(v.stock.expired)}</span></div>
								<div>Nonaktif: <span class="tabular-nums">{formatNumber(v.stock.disabled)}</span></div>
							</td>
							<td data-label="Status">
								<span class="rounded-full px-2.5 py-1 text-[11px] font-bold {v.isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'}">{v.isActive ? 'Aktif' : 'Nonaktif'}</span>
							</td>
							<td data-label="Aksi">
								<div class="flex flex-wrap gap-2">
									<button
										type="button"
										class="flex h-11 w-11 items-center justify-center rounded-xl border border-line text-muted hover:bg-surface hover:text-ink"
										title="Ubah voucher"
										aria-label="Ubah voucher {v.name}"
										onclick={() =>
											(editTarget = { id: v.id, name: v.name, kind: v.kind, pointCost: v.pointCost })}
									>
										<Pencil size={18} />
									</button>
									{#if v.isActive}
										<form method="POST" action="?/toggleVoucher" use:enhance={enhanceDisable}>
											<input type="hidden" name="id" value={v.id} />
											<button
												type="submit"
												class="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50"
												title="Nonaktifkan voucher"
												aria-label="Nonaktifkan voucher {v.name}"
											>
												<Ban size={18} />
											</button>
										</form>
									{:else}
										<form method="POST" action="?/toggleVoucher" use:enhance>
											<input type="hidden" name="id" value={v.id} />
											<button
												type="submit"
												class="flex h-11 w-11 items-center justify-center rounded-xl border border-emerald-200 text-emerald-700 hover:bg-emerald-50"
												title="Aktifkan voucher"
												aria-label="Aktifkan voucher {v.name}"
											>
												<CheckCircle2 size={18} />
											</button>
										</form>
									{/if}
									<form method="POST" action="?/deleteVoucher" use:enhance={enhanceDelete}>
										<input type="hidden" name="id" value={v.id} />
										<button
											type="submit"
											class="flex h-11 w-11 items-center justify-center rounded-xl border border-rose-200 text-rose-700 hover:bg-rose-50"
											title="Hapus voucher"
											aria-label="Hapus voucher {v.name}"
											onclick={() => (deleteName = v.name)}
										>
											<Trash2 size={18} />
										</button>
									</form>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
	</SectionCard>
</div>

<ConfirmDialog
	open={disableConfirmOpen}
	title="Nonaktifkan voucher?"
	consequence="Penukaran dihentikan. Kode yang belum ditukar tidak bisa dipakai."
	confirmLabel="Nonaktifkan"
	onconfirm={confirmDisable}
	onclose={() => (disableConfirmOpen = false)}
/>

<Modal
	open={editTarget != null}
	variant="center"
	title="Ubah voucher"
	onclose={() => (editTarget = null)}
>
	{#if editTarget}
		{@const et = editTarget}
		<form method="POST" action="?/updateVoucher" use:enhance={enhanceEdit} class="space-y-3">
			<input type="hidden" name="id" value={et.id} />
			<Field label="Nama voucher" required>
				<input name="name" required value={et.name} maxlength="120" />
			</Field>
			<Field label="Jenis" required>
				<select name="kind" required>
					{#if !KINDS.some((k) => k.value === et.kind)}
						<option value={et.kind} selected>{kindLabel(et.kind)}</option>
					{/if}
					{#each KINDS as k (k.value)}
						<option value={k.value} selected={et.kind === k.value}>{k.label}</option>
					{/each}
				</select>
			</Field>
			<Field label="Harga poin" required hint="Poin yang dibutuhkan untuk menukar satu kode.">
				<input name="pointCost" type="number" required min="1" step="1" value={et.pointCost} />
			</Field>
			<div class="flex justify-end gap-2 pt-1">
				<Button variant="secondary" onclick={() => (editTarget = null)}>Batal</Button>
				<Button type="submit">Simpan Perubahan</Button>
			</div>
		</form>
	{/if}
</Modal>

<ConfirmDialog
	open={deleteConfirmOpen}
	title="Hapus voucher?"
	consequence={`Voucher "${deleteName}" dihapus dari katalog beserta kodenya. Tindakan ini tidak bisa dibatalkan.`}
	confirmLabel="Hapus Voucher"
	onconfirm={confirmDelete}
	onclose={() => (deleteConfirmOpen = false)}
/>
