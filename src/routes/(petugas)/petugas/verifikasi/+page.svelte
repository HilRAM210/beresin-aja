<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import NavTabs from '#lib/components/ui/NavTabs.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { CheckCircle2 } from '@lucide/svelte';
	import {
		photoStageShort,
		relationLabel,
		statusLabel,
		VOLUME_LEVEL_PENDING,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const VERIFICATION_RESULT_LABELS: Record<string, string> = {
		clean: 'Dinyatakan bersih',
		rejected_after: 'Bukti ditolak'
	};

	let lightboxSrc = $state<string | null>(null);
	let rejectConfirmOpen = $state(false);
	let rejectConfirmed = $state(false);
	let rejectFormEl = $state<HTMLFormElement | undefined>(undefined);
	let rejectBtnEl = $state<HTMLButtonElement | undefined>(undefined);

	const tabs = $derived([
		{ href: '/petugas/triage', label: 'Triase' },
		{ href: '/petugas/verifikasi', label: 'Verifikasi', badge: data.counts.total }
	]);

	// Sukses → toast; error tetap tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	// Keputusan "Tolak Bukti" butuh konfirmasi dulu sebelum form terkirim.
	const enhanceVerify: SubmitFunction = ({ formData, cancel }) => {
		if (formData.get('result') === 'rejected_after' && !rejectConfirmed) {
			cancel();
			rejectConfirmOpen = true;
			return;
		}
		rejectConfirmed = false;
	};

	function confirmReject() {
		rejectConfirmOpen = false;
		rejectConfirmed = true;
		rejectFormEl?.requestSubmit(rejectBtnEl);
	}
</script>

<svelte:head>
	<title>Verifikasi Kebersihan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Antrian"
		title="Verifikasi Kebersihan"
		subtitle="Periksa bukti kebersihan, lalu nyatakan bersih atau tolak bukti."
	>
		{#snippet actions()}
			<Chip tone="amber">{data.counts.total} menunggu keputusan</Chip>
			<Chip tone="rose">{data.counts.overdue} lewat tenggat</Chip>
			<Chip tone="amber">{data.counts.escalated} lewat batas verifikasi</Chip>
		{/snippet}
	</PageHeader>

	<NavTabs items={tabs} />

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_420px]">
		<div class="min-w-0 space-y-4">
			{#if data.queue.length === 0}
				<EmptyState
					title="Tidak ada laporan menunggu verifikasi"
					description="Laporan yang bukti kebersihannya sudah diunggah akan muncul di sini."
				/>
			{/if}

			<div class="grid gap-4 md:grid-cols-2">
				{#each data.queue as item (item.id)}
					<Card class="overflow-hidden {data.detail?.report.id === item.id ? 'ring-2 ring-brand-400' : ''}">
						<div class="grid grid-cols-2 gap-px bg-line">
							<div class="relative bg-surface">
								{#if item.beforePhotos[0]}
									<img src={item.beforePhotos[0]} alt="Foto sebelum dibersihkan" class="h-36 w-full object-cover" />
								{:else}
									<div class="flex h-36 items-center justify-center px-2 text-center text-[11px] text-muted">Belum ada foto sebelum/sesudah</div>
								{/if}
								<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-0.5 text-[10px] font-bold text-white">{photoStageShort('before_cleaner')}</span>
							</div>
							<div class="relative bg-surface">
								{#if item.afterPhotos[0]}
									<img src={item.afterPhotos[0]} alt="Foto sesudah dibersihkan" class="h-36 w-full object-cover" />
								{:else}
									<div class="flex h-36 items-center justify-center px-2 text-center text-[11px] text-muted">Belum ada foto sebelum/sesudah</div>
								{/if}
								<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-0.5 text-[10px] font-bold text-white">{photoStageShort('after')}</span>
							</div>
						</div>
						<div class="space-y-2 p-4">
							<div class="flex flex-wrap items-start justify-between gap-1.5">
								<a class="line-clamp-2 min-w-0 flex-1 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/verifikasi?id=${item.id}`} title={item.title}>
									<span class="tabular-nums">#{item.id}</span>
									{item.title}
								</a>
								<StatusBadge status={item.status} />
							</div>
							<div class="space-y-0.5 text-xs text-muted">
								<p>{item.placeLabel ?? '-'}</p>
								<p>Pembersih: {item.cleanerName ?? '-'}</p>
							</div>
							<div class="flex flex-wrap items-center gap-2 text-[11px]">
								{#if item.needsManualBracket}
									<Chip tone="amber">Wajib tentukan tingkat volume</Chip>
								{:else if item.bracketCleaner || item.bracketAi}
									<Chip tone="neutral">Tingkat volume: {volumeLevelLabel(item.bracketCleaner ?? item.bracketAi)}</Chip>
								{/if}
								{#if item.isOverdueStatus}
									<Chip tone="rose">Lewat batas verifikasi {item.overdueHours} jam</Chip>
								{:else if item.deadlineAt}
									<DeadlineChip
										deadline={item.deadlineAt}
										label="batas verifikasi"
										consequence="Naik ke antrean prioritas"
										expiredMode="overdue"
									/>
								{/if}
							</div>
							<div class="pt-1">
								<Button href={`/petugas/verifikasi?id=${item.id}`} size="sm">Periksa</Button>
							</div>
						</div>
					</Card>
				{/each}
			</div>
		</div>

		<div class={data.detail ? 'order-first min-w-0 2xl:order-none' : 'hidden min-w-0 2xl:block'}>
			{#if data.detail}
				{@const detail = data.detail}
				{@const report = detail.report}
				{@const item = data.detailItem}
				<SectionCard
					title="Detail Verifikasi"
					description="Periksa foto sebelum/sesudah dibersihkan, lalu ambil keputusan."
					icon={CheckCircle2}
					tone="brand"
					bodyClass="p-5 pt-3"
				>
					{#snippet action()}
						<Button href="/petugas/verifikasi" variant="secondary" size="sm">Tutup</Button>
					{/snippet}

					<h2 class="line-clamp-2 text-base leading-snug font-extrabold break-words text-ink" title={report.title}>
						<span class="tabular-nums">#{report.id}</span>
						{report.title}
					</h2>
					<div class="mt-1 space-y-0.5 text-xs text-muted">
						<p>Pembersih: <span class="font-semibold text-ink">{detail.claimedByUser?.name ?? '-'}</span></p>
						<p>{report.placeLabel ?? '-'}</p>
					</div>

					<p class="mt-3 text-sm text-[#52625b]">{report.description ?? 'Tanpa deskripsi.'}</p>

					<div class="mt-3 flex flex-wrap items-center gap-2">
						<StatusBadge status={report.status} autoVerified={report.autoVerified} />
						{#if report.needsManualBracket}
							<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
						{/if}
						{#if report.relationType}
							<Chip tone="sky">
								{relationLabel(report.relationType)} dari <span class="tabular-nums">#{report.duplicateOfId ?? report.relatedReportId}</span>
							</Chip>
						{/if}
					</div>

					{#if report.reporterId === data.user.id}
						<p class="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
							Kamu pelapor laporan ini, jadi tidak bisa memverifikasinya.
						</p>
					{:else if detail.claimedByUser?.id === data.user.id}
						<p class="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
							Kamu pembersih laporan ini, jadi boleh memverifikasinya sendiri. Poin pembersih dan poin verifikator tetap tercatat terpisah.
						</p>
					{/if}

					<!-- Bukti foto di atas: ini yang menentukan keputusan. -->
					<div class="mt-4 space-y-3">
						<div>
							<p class="mb-1.5 text-xs font-bold text-[#52625b]">Sebelum dibersihkan</p>
							{#if detail.photos.beforeCleaner.length > 0}
								<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
									{#each detail.photos.beforeCleaner as p (p.id)}
										{#if p.url}
											<button type="button" class="cursor-zoom-in" onclick={() => (lightboxSrc = p.url)}>
												<img src={p.url} alt="Foto sebelum dibersihkan" class="aspect-square w-full rounded-xl border border-line object-cover" />
											</button>
										{/if}
									{/each}
								</div>
							{:else}
								<p class="text-xs text-muted">Belum ada foto sebelum/sesudah</p>
							{/if}
						</div>
						<div>
							<p class="mb-1.5 text-xs font-bold text-[#52625b]">Sesudah dibersihkan</p>
							{#if detail.photos.after.length > 0}
								<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
									{#each detail.photos.after as p (p.id)}
										{#if p.url}
											<button type="button" class="cursor-zoom-in" onclick={() => (lightboxSrc = p.url)}>
												<img src={p.url} alt="Foto sesudah dibersihkan" class="aspect-square w-full rounded-xl border border-line object-cover" />
											</button>
										{/if}
									{/each}
								</div>
							{:else}
								<p class="text-xs text-muted">Belum ada foto sebelum/sesudah</p>
							{/if}
						</div>
					</div>

					<div class="mt-4 grid grid-cols-2 gap-3 text-xs">
						<div class="rounded-xl border border-line bg-surface p-2">
							<p class="font-bold text-ink">Dibersihkan</p>
							<p class="mt-0.5 text-muted tabular-nums">{formatDateTime(report.cleanedAt)}</p>
						</div>
						<div class="rounded-xl border border-line bg-surface p-2">
							{#if item?.isOverdueStatus}
								<Chip tone="rose">Lewat batas verifikasi {item.overdueHours} jam</Chip>
								<p class="mt-1 text-[11px] text-muted">Akan diverifikasi otomatis bila tidak ada keputusan.</p>
							{:else if detail.verificationDueAt}
								<DeadlineChip
									deadline={detail.verificationDueAt}
									label="batas verifikasi"
									consequence="Naik ke antrean prioritas"
									expiredMode="overdue"
								/>
							{:else}
								<p class="text-muted">-</p>
							{/if}
						</div>
					</div>

					{#if report.bracketAi || report.bracketCleaner || report.needsManualBracket}
						<div class="mt-3 rounded-xl border border-line bg-surface p-3 text-xs text-muted">
							<p>
								Estimasi awal:
								<span class="font-semibold text-ink">
									{report.bracketAi ? volumeLevelLabel(report.bracketAi) : 'tidak tersedia'}
								</span>
							</p>
							<p class="mt-1">
								Tingkat pembersih:
								<span class="font-semibold text-ink">
									{report.bracketCleaner ? volumeLevelLabel(report.bracketCleaner) : 'belum ditentukan'}
								</span>
							</p>
						</div>
					{/if}

					{#if report.status === 'cleaned' || report.status === 'overdue_verification'}
						<form
							method="POST"
							action="?/verify"
							use:enhance={enhanceVerify}
							bind:this={rejectFormEl}
							class="mt-5 space-y-3 rounded-2xl border border-line p-4"
						>
							<input type="hidden" name="reportId" value={report.id} />
							<label class="block text-xs font-semibold text-[#52625b]">
								Tingkat volume akhir
								<select name="bracketFinal" required class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
									{#if !report.bracketCleaner && !report.bracketAi}
										<option value="">Pilih tingkat volume…</option>
									{/if}
									<option value="ringan" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'ringan'}>Ringan</option>
									<option value="sedang" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'sedang'}>Sedang</option>
									<option value="berat" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'berat'}>Berat</option>
								</select>
								<span class="mt-1 block font-normal text-muted">
									Disesuaikan bila berbeda dengan hasil pembersih.
								</span>
							</label>
							{#if report.needsManualBracket}
								<p class="text-[11px] font-semibold text-amber-700">
									Estimasi awal AI gagal, jadi tingkat volume akhir wajib dipilih manual.
								</p>
							{/if}
							<label class="block text-xs font-semibold text-[#52625b]">
								Catatan verifikator (opsional)
								<textarea
									name="note"
									rows="2"
									class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
									placeholder="Misalnya: area sudah dibersihkan dan dicek ulang."
								></textarea>
							</label>
							<div class="grid gap-2 sm:grid-cols-2">
								<div>
									<button
										type="submit"
										name="result"
										value="clean"
										class="inline-flex w-full items-center justify-center rounded-2xl bg-brand-600 px-4 py-3 text-sm font-bold whitespace-nowrap text-white shadow-soft hover:bg-brand-700"
									>
										Nyatakan Bersih
									</button>
									<p class="mt-1.5 text-[11px] text-muted">Semua poin tertunda cair.</p>
								</div>
								<div>
									<button
										type="submit"
										name="result"
										value="rejected_after"
										bind:this={rejectBtnEl}
										class="inline-flex w-full items-center justify-center rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-bold whitespace-nowrap text-rose-600 hover:bg-rose-50"
									>
										Tolak Bukti
									</button>
									<p class="mt-1.5 text-[11px] text-muted">Laporan kembali ke antrean pembersihan dan poin pembersih dibatalkan.</p>
								</div>
							</div>
						</form>
					{:else}
						<p class="mt-4 rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
							Laporan sudah berstatus <span class="font-bold text-ink">{statusLabel(report.status)}</span>.
							Tidak ada aksi verifikasi.
						</p>
					{/if}

					{#if detail.verifications.length > 0}
						<div class="mt-4">
							<p class="text-xs font-bold text-[#52625b]">Riwayat verifikasi</p>
							<ul class="mt-2 space-y-2">
								{#each detail.verifications as v (v.id)}
									<li class="rounded-xl bg-surface px-3 py-2 text-xs">
										<p class="font-semibold text-ink">{VERIFICATION_RESULT_LABELS[v.result] ?? v.result}</p>
										{#if v.bracketFinal}
											<p class="text-muted">Tingkat volume: {volumeLevelLabel(v.bracketFinal)}</p>
										{/if}
										<p class="text-muted">{v.verifierName}, {formatDateTime(v.createdAt)}</p>
										{#if v.note}
											<p class="mt-1 text-muted">Catatan: {v.note}</p>
										{/if}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</SectionCard>
			{:else}
				<Card class="p-6">
					<h3 class="text-lg font-extrabold text-ink">Detail Verifikasi</h3>
					<p class="mt-1 text-sm text-muted">
						Pilih salah satu kartu laporan untuk memeriksa foto sebelum/sesudah dibersihkan dan mengambil keputusan.
					</p>
				</Card>
			{/if}
		</div>
	</div>
</div>

<ConfirmDialog
	open={rejectConfirmOpen}
	title="Tolak bukti kebersihan?"
	consequence="Laporan kembali ke antrean pembersihan dan poin pembersih dibatalkan."
	confirmLabel="Tolak Bukti"
	onconfirm={confirmReject}
	onclose={() => (rejectConfirmOpen = false)}
/>

<Lightbox bind:src={lightboxSrc} />
