<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { AlertTriangle, CheckCircle2, ClipboardCheck, Percent } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const pctManip = $derived(
		data.stats.totalSampled
			? Math.round((data.stats.manipulated / data.stats.totalSampled) * 100)
			: 0
	);
	const ratioPct = $derived(Math.round(Number(data.stats.autoVerifyPointRatio) * 100));
</script>

<svelte:head>
	<title>Sampling Auto-Verify - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Sampling Auto-Verify"
		subtitle="Audit manual laporan auto-verified. Sah = sisa poin cair. Manipulasi = sisa poin dibatalkan + penalti reputasi."
	/>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Auto-verified"
			value={data.stats.totalAuto}
			hint="Total laporan ditutup otomatis"
			icon={ClipboardCheck}
			tone="violet"
		/>
		<StatCard
			label="Sudah disampling"
			value={data.stats.totalSampled}
			hint="Sudah diputuskan admin"
			icon={CheckCircle2}
			tone="brand"
		/>
		<StatCard
			label="Manipulasi"
			value={`${data.stats.manipulated} (${pctManip}%)`}
			hint="Proporsi temuan manipulasi"
			icon={AlertTriangle}
			tone={data.stats.manipulated ? 'rose' : 'emerald'}
		/>
		<StatCard
			label="Rasio poin auto"
			value={`${ratioPct}%`}
			hint={`Sisa ${100 - ratioPct}% menunggu sampling`}
			icon={Percent}
			tone="sky"
		/>
	</div>

	{#if pctManip >= 20 && data.stats.totalSampled >= 5}
		<div class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
			Peringatan: tingkat manipulasi tinggi ({pctManip}%). Pertimbangkan mematikan `auto_verify_enabled` di Konfigurasi.
		</div>
	{/if}

	<div class="space-y-4">
		{#if data.queue.length === 0}
			<EmptyState title="Antrian sampling kosong" description="Tidak ada laporan auto-verified yang menunggu audit." />
		{/if}
		{#each data.queue as r (r.id)}
			<SectionCard
				title={`#${r.id} · ${r.title}`}
				description={r.placeLabel ?? '-'}
				icon={ClipboardCheck}
				tone="violet"
				bodyClass="p-5 pt-3"
			>
				{#snippet action()}
					<StatusBadge status={r.status} autoVerified />
				{/snippet}

				<div class="mb-4 flex flex-wrap items-center gap-2">
					<Chip tone="neutral">Pembersih: {r.cleanerName ?? '-'}</Chip>
					<Chip tone="amber">Reputasi {r.cleanerReputation ?? '-'}</Chip>
					<Chip tone="sky">Bracket final: {r.bracketFinal ?? '-'}</Chip>
				</div>

				<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
					<div>
						<div class="mb-2 text-sm font-bold text-ink">Foto bukti</div>
						<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
							{#each r.photos as p}
								<div class="rounded-2xl border border-line bg-surface p-3 text-xs">
									<div class="font-semibold text-ink">{p.stage}</div>
									<div class="mt-1 break-all text-muted">{p.r2Key}</div>
									<div class="mt-1 text-muted">hidden: {String(p.isHidden)}</div>
								</div>
							{:else}
								<p class="text-xs text-muted">Tidak ada metadata foto.</p>
							{/each}
						</div>
						<div class="mt-4">
							<div class="mb-2 text-sm font-bold text-ink">Ledger pembersih</div>
							<div class="space-y-2">
								{#each r.cleanerLedger as l}
									<div class="flex items-center justify-between rounded-xl border border-line px-3 py-2 text-xs">
										<span class="text-muted">{l.state} · {l.reason ?? '-'}</span>
										<span class="font-bold tabular-nums {l.points >= 0 ? 'text-emerald-700' : 'text-rose-700'}">{l.points > 0 ? '+' : ''}{l.points}</span>
									</div>
								{:else}
									<p class="text-xs text-muted">Tidak ada ledger pembersih.</p>
								{/each}
							</div>
						</div>
					</div>

					<form method="POST" action="?/decide" class="space-y-3 rounded-2xl border border-line p-4">
						<input type="hidden" name="reportId" value={r.id} />
						<div class="text-sm font-bold text-ink">Keputusan sampling</div>
						<label class="block">
							<span class="text-xs font-semibold text-[#52625b]">Hasil</span>
							<select name="decision" class="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
								<option value="approved">Sah (cairkan sisa poin)</option>
								<option value="manipulated">Manipulasi (revoke + penalti)</option>
							</select>
						</label>
						<label class="block">
							<span class="text-xs font-semibold text-[#52625b]">Catatan (wajib jika manipulasi)</span>
							<textarea name="note" rows="4" class="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm" placeholder="Catatan audit..."></textarea>
						</label>
						<Button type="submit">Simpan keputusan</Button>
					</form>
				</div>
			</SectionCard>
		{/each}
	</div>
</div>
