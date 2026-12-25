<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { toneClasses } from '#lib/components/ui/tones';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { AlertTriangle, CheckCircle2, ClipboardCheck, Percent } from '@lucide/svelte';
	import { photoStageLabel, pointStateLabel, volumeLevelLabel } from '#lib/labels';
	import { formatNumber, formatSignedPoints } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const pctManip = $derived(
		data.stats.totalSampled
			? Math.round((data.stats.manipulated / data.stats.totalSampled) * 100)
			: 0
	);
	const ratioPct = $derived(Math.round(Number(data.stats.autoVerifyPointRatio) * 100));

	let lightboxSrc = $state<string | null>(null);
	let decisions = $state<Record<number, string>>({});
	let confirmOpen = $state(false);
	let confirmArmed = $state(false);
	let pendingForm = $state<HTMLFormElement | null>(null);
	let confirmTarget = $state<{ cleanerName: string | null; pendingPoints: number } | null>(null);

	const confirmConsequence = $derived(
		confirmTarget
			? `Sisa poin pembersih ${formatNumber(confirmTarget.pendingPoints)} akan dibatalkan dan reputasi ${confirmTarget.cleanerName ?? 'pembersih'} turun.`
			: ''
	);

	// Sukses ditampilkan sebagai toast; error tetap tampil sebagai banner.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	// Keputusan Manipulasi butuh konfirmasi: batalkan submit, buka dialog,
	// lalu submit ulang setelah dikonfirmasi.
	const enhanceDecide: SubmitFunction = ({ formData, cancel, formElement }) => {
		const decision = String(formData.get('decision') ?? '');
		if (decision === 'manipulated' && !confirmArmed) {
			cancel();
			const reportId = Number(formData.get('reportId'));
			const row = data.queue.find((r) => r.id === reportId);
			if (row) {
				pendingForm = formElement;
				confirmTarget = {
					cleanerName: row.cleanerName,
					pendingPoints: row.cleanerLedger
						.filter((l) => l.state === 'pending')
						.reduce((sum, l) => sum + l.points, 0)
				};
				confirmOpen = true;
			}
			return;
		}
		confirmArmed = false;
	};

	function confirmDecide() {
		confirmOpen = false;
		confirmArmed = true;
		pendingForm?.requestSubmit();
	}
</script>

<svelte:head>
	<title>Pemeriksaan Otomatis - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Pemeriksaan Otomatis"
		subtitle="Periksa laporan yang diverifikasi otomatis, lalu tetapkan sah atau manipulasi."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Diverifikasi otomatis"
			value={data.stats.totalAuto}
			hint="Laporan yang ditutup otomatis"
			icon={ClipboardCheck}
			tone="violet"
		/>
		<StatCard
			label="Sudah diperiksa"
			value={data.stats.totalSampled}
			hint="Keputusan sudah ditetapkan"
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
			label="Rasio poin otomatis"
			value={`${ratioPct}%`}
			hint={`${100 - ratioPct}% laporan belum diperiksa.`}
			icon={Percent}
			tone="sky"
		/>
	</div>

	{#if pctManip >= 20 && data.stats.totalSampled >= 5}
		<div class="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
			Peringatan: tingkat manipulasi tinggi ({pctManip}%). Pertimbangkan mematikan verifikasi otomatis di
			halaman Konfigurasi.
		</div>
	{/if}

	<div class="space-y-4">
		{#if data.queue.length === 0}
			<EmptyState
				title="Tidak ada laporan yang perlu diperiksa"
				description="Semua laporan yang diverifikasi otomatis sudah diperiksa."
			/>
		{/if}
		{#each data.queue as r (r.id)}
			{@const keputusan = decisions[r.id] ?? 'approved'}
			<Card class="h-full overflow-hidden">
				<div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-4 pb-1">
					<div class="flex min-w-0 flex-1 items-start gap-3">
						<span
							class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneClasses.violet.icon}"
						>
							<ClipboardCheck size={17} />
						</span>
						<div class="min-w-0 flex-1">
							<h2
								class="line-clamp-2 text-base leading-tight font-extrabold break-words text-ink"
								title={r.title}
							>
								<span class="tabular-nums">#{r.id}</span>
								{r.title}
							</h2>
							<p class="mt-0.5 line-clamp-2 text-xs break-words text-muted">{r.placeLabel ?? '-'}</p>
						</div>
					</div>
					<div class="flex shrink-0 items-center gap-2">
						<StatusBadge status={r.status} autoVerified />
					</div>
				</div>

				<div class="p-5 pt-3">
					<div class="mb-4 flex flex-wrap items-center gap-2">
						<Chip tone="neutral">Pembersih: {r.cleanerName ?? '-'}</Chip>
						<Chip tone="amber">Reputasi {r.cleanerReputation ?? '-'}</Chip>
						<Chip tone="sky">Tingkat volume akhir: {volumeLevelLabel(r.bracketFinal)}</Chip>
					</div>

					<div class="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
						<div>
							<div class="mb-2 text-sm font-bold text-ink">Foto bukti</div>
							{#if r.photos.length === 0}
								<p class="text-xs text-muted">Belum ada foto bukti.</p>
							{:else}
								<div class="grid grid-cols-2 gap-2 lg:grid-cols-3">
									{#each r.photos as p (p.id)}
										<div>
											{#if p.isHidden}
												<div
													class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[11px] text-muted"
												>
													Disembunyikan
												</div>
											{:else if p.url}
												<button
													type="button"
													class="block w-full cursor-zoom-in"
													onclick={() => (lightboxSrc = p.url)}
												>
													<img
														src={p.url}
														alt={photoStageLabel(p.stage)}
														class="aspect-square w-full rounded-xl border border-line object-cover"
													/>
												</button>
											{:else}
												<div
													class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[11px] text-muted"
												>
													Foto tidak tersedia
												</div>
											{/if}
											<div class="mt-1.5 text-xs font-semibold text-ink">
												{photoStageLabel(p.stage)}
											</div>
										</div>
									{/each}
								</div>
							{/if}

							<div class="mt-4">
								<div class="mb-2 text-sm font-bold text-ink">Riwayat poin pembersih</div>
								<div class="space-y-2">
									{#each r.cleanerLedger as l}
										<div
											class="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-xs"
										>
											<div class="min-w-0">
												<div class="font-semibold text-ink">{pointStateLabel(l.state)}</div>
												<div class="truncate text-muted">{l.reason ?? 'Tanpa keterangan'}</div>
											</div>
											<span
												class="font-bold tabular-nums {l.points >= 0
													? 'text-emerald-700'
													: 'text-rose-700'}">{formatSignedPoints(l.points)}</span
											>
										</div>
									{:else}
										<p class="text-xs text-muted">Belum ada riwayat poin.</p>
									{/each}
								</div>
							</div>
						</div>

						<form
							method="POST"
							action="?/decide"
							use:enhance={enhanceDecide}
							class="space-y-3 rounded-2xl border border-line p-4"
						>
							<input type="hidden" name="reportId" value={r.id} />
							<div class="text-sm font-bold text-ink">Tetapkan keputusan</div>
							<label class="block">
								<span class="text-xs font-semibold text-[#52625b]">Keputusan</span>
								<select
									name="decision"
									class="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
									onchange={(e) => (decisions[r.id] = e.currentTarget.value)}
								>
									<option value="approved">Sah</option>
									<option value="manipulated">Manipulasi</option>
								</select>
								<span class="mt-1 block text-[11px] text-muted">
									Sah: sisa poin dicairkan. Manipulasi: sisa poin dibatalkan dan reputasi pembersih
									turun.
								</span>
							</label>
							<label class="block">
								<span class="text-xs font-semibold text-[#52625b]">
									Catatan{#if keputusan === 'manipulated'}<span class="text-rose-600"> *</span>{/if}
								</span>
								<textarea
									name="note"
									rows="4"
									required={keputusan === 'manipulated'}
									class="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm"
									placeholder="Catatan pemeriksaan..."
								></textarea>
								<span class="mt-1 block text-[11px] text-muted">
									Wajib diisi untuk keputusan Manipulasi.
								</span>
							</label>
							<Button type="submit">Simpan keputusan</Button>
						</form>
					</div>
				</div>
			</Card>
		{/each}
	</div>
</div>

<ConfirmDialog
	open={confirmOpen}
	title="Tandai sebagai manipulasi?"
	consequence={confirmConsequence}
	confirmLabel="Tandai Manipulasi"
	onconfirm={confirmDecide}
	onclose={() => (confirmOpen = false)}
/>

<Lightbox bind:src={lightboxSrc} />
