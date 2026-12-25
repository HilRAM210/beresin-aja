<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { describeActionResultError } from '#lib/utils/forms';
	import { formatDateTime, formatNumber } from '#lib/utils/format';
	import { ChevronLeft, ChevronRight, Check, Copy, Gift, Soup, Car, Ticket, Smartphone, ShoppingBag } from '@lucide/svelte';
	import { canonicalVoucherKind, voucherKindLabel } from '#lib/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let selected = $state<(typeof data.catalog)[number] | null>(null);
	let redeemError = $state<string | null>(null);
	let result = $state<{ voucherName: string; code: string; pointsSpent: number; remainingBalance: number } | null>(null);
	let copied = $state(false);
	let copiedHistoryCode = $state<string | null>(null);

	async function copyHistoryCode(code: string) {
		try {
			await navigator.clipboard.writeText(code);
			copiedHistoryCode = code;
			toast.show('Kode voucher disalin.');
			setTimeout(() => {
				if (copiedHistoryCode === code) copiedHistoryCode = null;
			}, 1800);
		} catch {
			toast.show('Gagal menyalin. Salin kode secara manual.');
		}
	}

	// Ikon & warna per jenis voucher (kanonik via #lib/labels; alias data lama ikut didukung).
	const KIND_ICONS: Record<string, typeof Soup> = {
		makanan: Soup,
		transportasi: Car,
		pulsa: Smartphone,
		belanja: ShoppingBag,
		lainnya: Ticket
	};
	const KIND_CLASSES: Record<string, string> = {
		makanan: 'bg-orange-50 text-orange-600',
		transportasi: 'bg-sky-50 text-sky-700',
		pulsa: 'bg-violet-50 text-violet-700',
		belanja: 'bg-brand-50 text-brand-700',
		lainnya: 'bg-slate-100 text-slate-600'
	};

	const kindIcon = (kind: string) => KIND_ICONS[canonicalVoucherKind(kind)] ?? Ticket;
	const kindClass = (kind: string) =>
		KIND_CLASSES[canonicalVoucherKind(kind)] ?? KIND_CLASSES.lainnya;

	const available = $derived(data.summary.balance.available);
	const canAfford = (cost: number) => available >= cost;
	/** Label tombol saat poin belum cukup, lengkap dengan selisihnya. */
	const shortLabel = (cost: number) => {
		const deficit = cost - available;
		return deficit > 0 ? `Poin kurang ${formatNumber(deficit)}` : 'Poin belum cukup';
	};

	const submitRedeem: SubmitFunction = () => async ({ result: res, update }) => {
		if (res.type === 'success') {
			const d = res.data as any;
			result = {
				voucherName: d.voucherName,
				code: d.code,
				pointsSpent: d.pointsSpent,
				remainingBalance: d.remainingBalance
			};
			selected = null;
			redeemError = null;
			await update({ reset: false });
			await invalidateAll();
		} else if (res.type === 'failure') {
			const msg = (res.data as any)?.message ?? 'Penukaran gagal.';
			redeemError = msg;
			toast.show(msg);
			await update({ reset: false });
		} else if (res.type === 'redirect') {
			await update();
		} else {
			redeemError = describeActionResultError(res);
			toast.show(redeemError);
		}
	};

	async function copyCode() {
		if (!result) return;
		try {
			await navigator.clipboard.writeText(result.code);
			copied = true;
			toast.show('Kode voucher disalin.');
			setTimeout(() => (copied = false), 1800);
		} catch {
			toast.show('Gagal menyalin. Salin kode secara manual.');
		}
	}
</script>

<svelte:head>
	<title>Tukar Voucher - Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<button
		type="button"
		onclick={() => goto('/profil')}
		class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted"
	>
		<ChevronLeft size={18} /> Kembali
	</button>
	<div class="flex items-end justify-between gap-4">
		<div class="min-w-0">
			<h2 class="text-2xl font-extrabold text-ink">Tukar Voucher</h2>
			<p class="mt-1 text-sm text-muted">Tukar poin yang tersedia menjadi voucher.</p>
		</div>
		<div class="shrink-0 text-right">
			<p class="text-[11px] font-semibold tracking-wide text-muted uppercase">Saldo</p>
			<p class="text-xl font-extrabold text-brand-700 tabular-nums">{formatNumber(available)}</p>
		</div>
	</div>

	{#if form?.message}
		<p class="mt-4 rounded-2xl px-4 py-3 text-sm font-semibold {form?.ok ? 'bg-brand-50 text-brand-800' : 'bg-rose-50 text-rose-700'}">
			{form.message}
		</p>
	{/if}

	<div class="mt-5 space-y-3">
		{#each data.catalog as v (v.id)}
			{@const Icon = kindIcon(v.kind)}
			<div class="flex items-center gap-4 rounded-3xl border border-line bg-white p-4 shadow-card">
				<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl {kindClass(v.kind)}">
					<Icon size={24} />
				</div>
				<div class="min-w-0 flex-1">
					<p class="text-[15px] leading-snug font-bold text-ink">{v.name}</p>
					<p class="mt-1 text-xs text-muted">
						Voucher {voucherKindLabel(v.kind)}
					</p>
					<p class="mt-0.5 text-xs text-muted">Stok: {v.stock}</p>
					<p class="mt-2 text-sm font-extrabold text-brand-700 tabular-nums">{formatNumber(v.pointCost)} poin</p>
				</div>
				<button
					type="button"
					disabled={v.stock <= 0 || !canAfford(v.pointCost)}
					onclick={() => { selected = v; redeemError = null; }}
					class="shrink-0 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-bold text-white disabled:cursor-not-allowed disabled:bg-[#e9efec] disabled:text-muted"
				>
					{v.stock <= 0 ? 'Habis' : !canAfford(v.pointCost) ? shortLabel(v.pointCost) : 'Tukar'}
				</button>
			</div>
		{:else}
			<div class="rounded-3xl border border-dashed border-[#cfe0d7] bg-white p-6 text-center">
				<p class="text-sm font-bold text-ink">Belum ada voucher aktif</p>
				<p class="mt-1 text-xs text-muted">Admin belum menambahkan katalog voucher.</p>
			</div>
		{/each}
	</div>

	<!-- Riwayat penukaran -->
	<div class="mt-5 rounded-3xl border border-line bg-surface p-4">
		<p class="font-bold text-ink">Riwayat penukaran</p>
		{#if data.redemptions.length === 0}
			<p class="mt-2 text-xs text-muted">Belum ada penukaran. Kode voucher hasil tukar akan tampil di sini.</p>
		{:else}
			<div class="mt-3 space-y-3">
				{#each data.redemptions as rd (rd.id)}
					<div class="flex items-center justify-between gap-3 text-sm">
						<div class="min-w-0">
							<p class="truncate font-semibold text-ink">{rd.voucherName}</p>
							<p class="mt-0.5 text-xs text-muted">{formatDateTime(rd.createdAt)}</p>
							<button
								type="button"
								onclick={() => copyHistoryCode(rd.code)}
								class="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-lg border border-dashed border-brand-300 bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700"
								aria-label={`Salin kode voucher ${rd.code}`}
							>
								<span class="truncate font-mono text-ink">{rd.code}</span>
								<span class="inline-flex shrink-0 items-center gap-1">
									{#if copiedHistoryCode === rd.code}
										<Check size={12} /> Disalin
									{:else}
										<Copy size={12} /> Salin
									{/if}
								</span>
							</button>
						</div>
						<Chip tone="brand">Berhasil ditukar</Chip>
					</div>
				{/each}
			</div>
		{/if}
		<a href="/profil/riwayat" class="mt-3 inline-flex items-center gap-1 text-xs font-bold text-brand-700">
			Riwayat lengkap <ChevronRight size={12} />
		</a>
	</div>

	<p class="mt-4 text-[11px] leading-relaxed text-muted">
		Voucher memakai stok kode dari admin. Satu kode hanya bisa ditukar satu kali, dan poin langsung
		terpotong saat penukaran berhasil.
	</p>
</section>

<!-- Konfirmasi tukar -->
<Modal open={selected != null} title="Tukar voucher?" onclose={() => (selected = null)}>
	{#if selected}
		<p class="mt-2 text-sm text-muted">{selected.name}</p>
		<div class="mt-4 space-y-2 rounded-2xl border border-line bg-surface p-4 text-sm">
			<div class="flex items-center justify-between">
				<span class="text-muted">Harga</span>
				<span class="font-semibold text-ink">{formatNumber(selected.pointCost)} poin</span>
			</div>
			<div class="flex items-center justify-between">
				<span class="text-muted">Saldo kamu</span>
				<span class="font-semibold text-ink">{formatNumber(available)} poin</span>
			</div>
			<div class="flex items-center justify-between border-t border-line pt-2">
				<span class="text-muted">Sisa saldo</span>
				<span class="font-extrabold text-brand-700">{formatNumber(available - selected.pointCost)} poin</span>
			</div>
		</div>
		{#if redeemError}
			<p class="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">{redeemError}</p>
		{/if}
		<p class="mt-3 text-xs text-muted">Kode voucher diambil dari stok dan poinmu langsung terpotong. Pastikan pilihanmu sudah benar.</p>
		<form method="POST" action="?/redeem" use:enhance={submitRedeem} class="mt-5 space-y-3">
			<input type="hidden" name="voucherId" value={selected.id} />
			<Button type="submit" full>Konfirmasi Tukar</Button>
			<Button type="button" full variant="secondary" onclick={() => (selected = null)}>Batal</Button>
		</form>
	{/if}
</Modal>

<!-- Hasil penukaran -->
<Modal open={result != null} title="Voucher berhasil ditukar" onclose={() => (result = null)}>
	{#if result}
		<div class="text-center">
			<div class="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
				<Gift size={28} />
			</div>
			<p class="mt-4 text-lg font-extrabold text-ink">{result.voucherName}</p>
			<p class="mt-2 text-xs text-muted">Potong {formatNumber(result.pointsSpent)} poin</p>
			<p class="text-xs text-muted">Sisa {formatNumber(result.remainingBalance)} poin</p>
			<button
				type="button"
				onclick={copyCode}
				class="mt-4 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50 px-4 py-3 text-left"
			>
				<span class="min-w-0">
					<span class="block text-[10px] font-bold tracking-wide text-brand-700 uppercase">Kode voucher</span>
					<span class="block truncate font-mono text-lg font-extrabold text-ink">{result.code}</span>
				</span>
				<span class="shrink-0 rounded-lg bg-white px-2.5 py-1.5 text-[11px] font-bold text-brand-700">
					{copied ? 'Disalin ✓' : 'Salin'}
				</span>
			</button>
			<p class="mt-3 text-xs leading-relaxed text-muted">
				Tunjukkan kode ini ke mitra atau penyedia voucher. Simpan kode ini dengan baik. Kode hanya
				bisa ditukar satu kali.
			</p>
		</div>
		<div class="mt-5 space-y-2">
			<Button full onclick={() => (result = null)}>Selesai</Button>
			<a href="/profil/riwayat" class="block text-center text-sm font-bold text-brand-700">
				Lihat riwayat
			</a>
		</div>
	{/if}
</Modal>
