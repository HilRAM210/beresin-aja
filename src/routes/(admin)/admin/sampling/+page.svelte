<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const pctManip = $derived(data.stats.totalSampled ? Math.round((data.stats.manipulated / data.stats.totalSampled) * 100) : 0);
</script>

<svelte:head>
	<title>Sampling Auto-Verify - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Sampling Auto-Verify</h1>
		<p class="mt-1 text-sm text-muted">Audit manual laporan yang auto-verified. Sah = sisa poin cair. Manipulasi = sisa poin dibatalkan + penalti reputasi.</p>
	</div>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<div class="grid gap-4 md:grid-cols-4">
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Auto-verified</div><div class="mt-2 text-2xl font-extrabold text-ink">{data.stats.totalAuto}</div></Card>
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Sudah disampling</div><div class="mt-2 text-2xl font-extrabold text-ink">{data.stats.totalSampled}</div></Card>
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Manipulasi</div><div class="mt-2 text-2xl font-extrabold {data.stats.manipulated ? 'text-rose-700' : 'text-emerald-700'}">{data.stats.manipulated} ({pctManip}%)</div></Card>
		<Card class="p-4"><div class="text-xs font-bold uppercase tracking-wide text-muted">Rasio poin auto</div><div class="mt-2 text-2xl font-extrabold text-ink">{Math.round(Number(data.stats.autoVerifyPointRatio) * 100)}%</div><div class="text-xs text-muted">Sisa {100 - Math.round(Number(data.stats.autoVerifyPointRatio) * 100)}% menunggu sampling.</div></Card>
	</div>

	{#if pctManip >= 20 && data.stats.totalSampled >= 5}
		<div class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
			Peringatan: tingkat manipulasi tinggi ({pctManip}%). Pertimbangkan mematikan `auto_verify_enabled` di Konfigurasi.
		</div>
	{/if}

	<div class="space-y-4">
		{#each data.queue as r (r.id)}
			<Card class="p-5">
				<div class="flex flex-wrap items-start justify-between gap-3">
					<div>
						<div class="text-lg font-extrabold text-ink">#{r.id} - {r.title}</div>
						<div class="text-sm text-muted">{r.placeLabel ?? '-'} · status {r.status}</div>
						<div class="mt-1 text-xs text-muted">Pembersih: {r.cleanerName ?? '-'} (rep {r.cleanerReputation ?? '-'}) · Bracket final: {r.bracketFinal ?? '-'}</div>
					</div>
					<div class="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700">auto-verified</div>
				</div>

				<div class="mt-4 grid gap-4 lg:grid-cols-[1fr_320px]">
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
										<span class="font-bold {l.points >= 0 ? 'text-emerald-700' : 'text-rose-700'}">{l.points > 0 ? '+' : ''}{l.points}</span>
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
			</Card>
		{:else}
			<EmptyState title="Antrian sampling kosong" description="Tidak ada laporan auto-verified yang menunggu audit." />
		{/each}
	</div>
</div>
