<script lang="ts">
	import { goto } from '$app/navigation';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import {
		Check,
		ChevronLeft,
		Copy,
		Gift,
		ShieldCheck,
		Sparkles
	} from '@lucide/svelte';
	import {
		LEDGER_ROLE_LABELS,
		LEDGER_STATE_LABELS,
		formatDateTime,
		formatNumber,
		formatSignedPoints
	} from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const ledgerIcon = (role: string) =>
		role === 'cleaner' ? Check : role === 'verifier' ? ShieldCheck : role === 'redemption' ? Gift : Sparkles;

	let copiedCode = $state<string | null>(null);

	async function copyCode(code: string) {
		try {
			await navigator.clipboard.writeText(code);
			copiedCode = code;
			toast.show('Kode voucher disalin.');
			setTimeout(() => {
				if (copiedCode === code) copiedCode = null;
			}, 1800);
		} catch {
			toast.show('Gagal menyalin. Salin kode secara manual.');
		}
	}
</script>

<svelte:head>
	<title>Riwayat Poin - Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<button
		type="button"
		onclick={() => goto('/profil')}
		class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted"
	>
		<ChevronLeft size={18} /> Kembali
	</button>
	<h2 class="text-2xl font-extrabold text-ink">Riwayat Kontribusi</h2>
	<p class="mt-1 text-sm text-muted">
		Semua poin yang kamu peroleh dan tukarkan. Saldo tersedia
		<b class="text-brand-700">{formatNumber(data.summary.balance.available)}</b>. Poin menunggu
		<b class="text-amber-600">{formatNumber(data.summary.balance.pending)}</b>.
	</p>

	<div class="mt-5">
		<h3 class="mb-3 font-extrabold text-ink">Penukaran voucher</h3>
		{#if data.redemptions.length === 0}
			<EmptyState title="Belum ada penukaran" description="Tukar poinmu menjadi voucher di halaman Voucher." />
		{:else}
			<div class="space-y-3">
				{#each data.redemptions as rd (rd.id)}
					<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
						<div class="flex items-start justify-between gap-3">
							<div class="min-w-0">
								<p class="truncate text-sm font-bold text-ink">{rd.voucherName}</p>
								<p class="mt-0.5 text-xs text-muted">{formatDateTime(rd.createdAt)}</p>
							</div>
							<div class="shrink-0 text-right">
								<Chip tone="brand">Berhasil ditukar</Chip>
								<p class="mt-1 text-xs font-bold text-orange-700">−{formatNumber(rd.pointsSpent)}</p>
							</div>
						</div>
						<button
							type="button"
							onclick={() => copyCode(rd.code)}
							class="mt-3 flex w-full items-center justify-between gap-3 rounded-2xl border border-dashed border-brand-300 bg-brand-50 px-3 py-2.5 text-left"
							aria-label={`Salin kode voucher ${rd.code}`}
						>
							<span class="min-w-0">
								<span class="block text-[10px] font-bold tracking-wide text-brand-700 uppercase">Kode voucher</span>
								<span class="block truncate font-mono text-sm font-extrabold text-ink">{rd.code}</span>
							</span>
							<span class="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-brand-700">
								{#if copiedCode === rd.code}
									<Check size={12} /> Disalin
								{:else}
									<Copy size={12} /> Salin
								{/if}
							</span>
						</button>
					</div>
				{/each}
			</div>
		{/if}
	</div>

	<div class="mt-5">
		<h3 class="mb-3 font-extrabold text-ink">Semua perolehan poin</h3>
		{#if data.ledger.length === 0}
			<EmptyState title="Belum ada riwayat poin" description="Lapor, bersihkan, atau verifikasi laporan untuk mulai mengumpulkan poin." />
		{:else}
			<div class="overflow-hidden rounded-3xl border border-line bg-white shadow-card">
				<div class="divide-y divide-[#edf2ef]">
					{#each data.ledger as row (row.id)}
						{@const Icon = ledgerIcon(row.role)}
						<a href={row.reportId ? `/laporan/${row.reportId}` : '/voucher'} class="flex items-center justify-between gap-3 p-4">
							<div class="flex min-w-0 items-center gap-3">
								<span
									class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {row.role === 'cleaner'
										? 'bg-brand-50 text-brand-700'
										: row.role === 'verifier'
											? 'bg-sky-50 text-sky-700'
											: row.role === 'redemption'
												? 'bg-orange-50 text-orange-700'
												: 'bg-amber-50 text-amber-700'}"
								>
									<Icon size={18} />
								</span>
								<div class="min-w-0">
									<p class="truncate text-sm font-semibold text-ink">
										{LEDGER_ROLE_LABELS[row.role] ?? row.role}
									</p>
									{#if row.reportTitle}
										<p class="truncate text-xs text-muted">{row.reportTitle}</p>
									{/if}
									<p class="truncate text-xs text-muted">{LEDGER_STATE_LABELS[row.state] ?? row.state}</p>
									<p class="truncate text-xs text-muted">{formatDateTime(row.createdAt)}</p>
									{#if row.reason}
										<p class="truncate text-xs text-muted">{row.reason}</p>
									{/if}
								</div>
							</div>
							<span class="shrink-0 text-sm font-extrabold tabular-nums {row.points > 0
								? row.state === 'available'
									? 'text-brand-700'
									: row.state === 'pending'
										? 'text-amber-600'
										: 'text-muted line-through'
								: 'text-orange-700'}">
								{formatSignedPoints(row.points)}
							</span>
						</a>
					{/each}
				</div>
			</div>
		{/if}
	</div>
	<p class="mt-3 text-center text-[11px] text-muted">Poin menunggu cair setelah laporan selesai. Poin dibatalkan bila laporan tidak valid.</p>
</section>
