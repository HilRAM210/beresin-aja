<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import NavTabs from '#lib/components/ui/NavTabs.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { FileText } from '@lucide/svelte';
	import {
		relationLabel,
		statusLabel,
		VOLUME_LEVEL_PENDING,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const INVALID_REASONS = [
		'Foto tidak relevan',
		'Lokasi tidak sesuai',
		'Duplikat laporan lain',
		'Bukan sampah liar',
		'Lainnya'
	];

	let invalidReason = $state('');
	let invalidConfirmOpen = $state(false);
	let invalidConfirmed = $state(false);
	let invalidFormEl = $state<HTMLFormElement | undefined>(undefined);
	let lightboxSrc = $state<string | null>(null);

	const tabs = $derived([
		{ href: '/petugas/triage', label: 'Triase', badge: data.counts.all },
		{ href: '/petugas/verifikasi', label: 'Verifikasi' }
	]);

	// Sukses → toast; error tetap tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	const enhanceInvalid: SubmitFunction = ({ cancel }) => {
		if (!invalidConfirmed) {
			cancel();
			invalidConfirmOpen = true;
			return;
		}
		invalidConfirmed = false;
	};

	function confirmInvalid() {
		invalidConfirmOpen = false;
		invalidConfirmed = true;
		invalidFormEl?.requestSubmit();
	}
</script>

<svelte:head>
	<title>Triase Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Antrian"
		title="Triase Laporan"
		subtitle="Periksa laporan baru, lalu tetapkan sah atau tidak sah."
	>
		{#snippet actions()}
			<Chip tone="amber">{data.counts.all} perlu diperiksa</Chip>
			<Chip tone="rose">{data.counts.urgent} lewat batas waktu</Chip>
		{/snippet}
	</PageHeader>

	<NavTabs items={tabs} />

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field" style="min-width: 240px; flex: 2 1 0">
				<span>Cari</span>
				<input name="q" value={data.filters.q} placeholder="Judul, lokasi, atau nama pelapor" />
			</label>
			<label class="filter-field">
				<span>Antrean</span>
				<select name="filter">
					<option value="all" selected={data.filters.filter === 'all'}>Semua</option>
					<option value="urgent" selected={data.filters.filter === 'urgent'}>Lewat batas waktu</option>
					<option value="normal" selected={data.filters.filter === 'normal'}>Dalam batas waktu</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				<Button href="/petugas/triage" variant="secondary" size="sm">Hapus filter</Button>
			</div>
		</form>
	</FilterBar>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell cards>
			<table>
				<thead>
					<tr>
						<th>Laporan</th>
						<th>Estimasi</th>
						<th>Waktu</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class={data.detail?.report.id === r.id ? 'bg-brand-50/40' : ''}>
							<td data-label="Laporan">
								<div class="flex items-center gap-3">
									{#if r.thumbUrl}
										<img src={r.thumbUrl} alt="Foto laporan" class="h-12 w-12 shrink-0 rounded-xl border border-line object-cover" />
									{:else}
										<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface text-[11px] text-muted">—</div>
									{/if}
									<div class="min-w-0">
										<a class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`} title={r.title}>
											<span class="tabular-nums">#{r.id}</span>
											{r.title}
										</a>
										<div class="mt-0.5 truncate text-[11px] text-muted">{r.reporterName}</div>
										<div class="truncate text-[11px] text-muted">{r.placeLabel ?? '-'}</div>
										<div class="text-[11px] text-muted tabular-nums">{formatDateTime(r.createdAt)}</div>
									</div>
								</div>
							</td>
							<td data-label="Estimasi" class="text-xs">
								{#if r.needsManualBracket}
									<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
								{:else if r.bracketAi}
									<div class="font-semibold text-ink">{volumeLevelLabel(r.bracketAi)}</div>
									{#if r.confidence != null}
										<div class="text-muted tabular-nums">Keyakinan {Math.round(r.confidence * 100)}%</div>
									{/if}
								{:else}
									<span class="text-muted">—</span>
								{/if}
							</td>
							<td data-label="Waktu" class="text-xs">
								<DeadlineChip
									deadline={r.deadlineAt}
									label="batas triase"
									consequence="Naik ke antrean prioritas"
									expiredMode="overdue"
								/>
							</td>
							<td data-label="Aksi">
								<Button href={`/petugas/triage?id=${r.id}`} variant="secondary" size="sm">Periksa</Button>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="4" class="p-4">
								<EmptyState title="Tidak ada laporan menunggu triase" description="Coba ubah kata kunci atau filter." />
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		<SectionCard
			title="Detail Laporan"
			description="Periksa bukti, lalu ambil keputusan."
			icon={FileText}
			tone="brand"
			bodyClass="p-5 pt-3"
			class={data.detail ? 'order-first min-w-0 2xl:order-none' : 'hidden min-w-0 2xl:block'}
		>
			{#snippet action()}
				{#if data.detail}
					<Button href="/petugas/triage" variant="secondary" size="sm">Tutup</Button>
				{/if}
			{/snippet}

			{#if data.detail}
				{@const detail = data.detail}
				{@const report = detail.report}
				<h2 class="line-clamp-2 text-base leading-snug font-extrabold break-words text-ink" title={report.title}>
					<span class="tabular-nums">#{report.id}</span>
					{report.title}
				</h2>
				<p class="mt-1 text-xs text-muted">{detail.reporterName}</p>
				<p class="text-xs text-muted">{report.placeLabel ?? '-'}</p>

				<div class="mt-3 flex flex-wrap items-center gap-2">
					<StatusBadge status={report.status} />
					{#if report.needsManualBracket}
						<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
					{/if}
					{#if report.relationType}
						<Chip tone="sky">
							{relationLabel(report.relationType)} dari #{report.duplicateOfId ?? report.relatedReportId}
						</Chip>
					{/if}
				</div>

				{#if detail.relatedTitle}
					<p class="mt-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
						Terkait laporan: <span class="font-semibold text-ink">{detail.relatedTitle}</span>
					</p>
				{/if}

				<!-- Bukti foto lebih dulu — ini yang menentukan keputusan -->
				<div class="mt-4">
					<p class="mb-1.5 text-xs font-bold text-muted">Foto laporan</p>
					{#if detail.photos.beforeReporter.length > 0}
						<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
							{#each detail.photos.beforeReporter as p (p.id)}
								{#if p.url}
									<button type="button" class="cursor-zoom-in" onclick={() => (lightboxSrc = p.url)}>
										<img src={p.url} alt="Foto laporan" class="aspect-square w-full rounded-xl border border-line object-cover" />
									</button>
								{:else}
									<div class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[11px] text-muted">Tidak ada gambar</div>
								{/if}
							{/each}
						</div>
					{:else}
						<p class="text-xs text-muted">Belum ada foto laporan.</p>
					{/if}
				</div>

				<p class="mt-4 text-sm text-muted">{report.description ?? 'Tanpa deskripsi.'}</p>

				<!-- Lokasi & cross-check foto (pendukung) -->
				<div class="mt-4 rounded-2xl border border-line bg-surface p-3 text-xs">
					<p class="font-bold text-ink">Lokasi & data foto</p>
					<p class="mt-1 text-muted">
						Titik laporan: <span class="tabular-nums">{report.lat.toFixed(5)}, {report.lng.toFixed(5)}</span>
						({report.placeLabel ?? '-'})
					</p>
					{#each detail.photos.beforeReporter as p (p.id)}
						{#if p.exifDistanceM != null}
							<p class="mt-1 text-muted">
								Foto diambil sekitar <span class="tabular-nums">{p.exifDistanceM} m</span> dari titik laporan
							</p>
						{/if}
					{/each}
				</div>

				{#if report.status === 'reported'}
					<div class="mt-4 space-y-3">
						<form method="POST" action="?/valid" use:enhance>
							<input type="hidden" name="reportId" value={report.id} />
							{#if report.needsManualBracket}
								<label class="mb-2 block text-xs font-semibold text-muted">
									Tingkat volume sampah
									<select name="bracketManual" required class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
										<option value="">Pilih…</option>
										<option value="ringan">Ringan</option>
										<option value="sedang">Sedang</option>
										<option value="berat">Berat</option>
									</select>
									<span class="mt-1 block font-normal text-muted">
										Estimasi otomatis gagal, jadi tingkat volume ditentukan dari foto.
									</span>
								</label>
							{/if}
							<Button type="submit" full>Tandai Sah</Button>
							<p class="mt-1.5 text-[11px] text-muted">
								Laporan terbuka untuk diklaim pembersih.
							</p>
						</form>

						<form
							method="POST"
							action="?/invalid"
							use:enhance={enhanceInvalid}
							bind:this={invalidFormEl}
							class="rounded-2xl border border-rose-200 bg-rose-50/50 p-3"
						>
							<input type="hidden" name="reportId" value={report.id} />
							<p class="text-xs font-bold text-rose-700">Tandai Tidak Sah</p>
							<label class="mt-2 block text-xs font-semibold text-muted">
								Alasan
								<select name="reason" required bind:value={invalidReason} class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
									<option value="">Pilih alasan…</option>
									{#each INVALID_REASONS as reason}
										<option value={reason}>{reason}</option>
									{/each}
								</select>
							</label>
							<label class="mt-2 block text-xs font-semibold text-muted">
								Catatan{#if invalidReason === 'Lainnya'}<span class="text-rose-600"> *</span>{/if}
								<textarea
									name="note"
									rows="2"
									required={invalidReason === 'Lainnya'}
									class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
									placeholder={invalidReason === 'Lainnya'
										? 'Jelaskan alasan penolakan…'
										: 'Keterangan tambahan (opsional)'}
								></textarea>
							</label>
							<div class="mt-2">
								<Button type="submit" variant="danger" size="sm" full>Tandai Tidak Sah</Button>
							</div>
						</form>
					</div>
				{:else}
					<p class="mt-4 rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
						Laporan sudah berstatus <span class="font-bold text-ink">{statusLabel(report.status)}</span>.
						{#if report.status === 'valid'}
							Buka <a class="font-bold text-brand-700" href="/petugas/tugas">Tugas Saya</a> untuk mengklaim.
						{:else if report.status === 'cleaned' || report.status === 'overdue_verification'}
							Buka halaman <a class="font-bold text-brand-700" href={`/petugas/verifikasi?id=${report.id}`}>Verifikasi</a>.
						{:else}
							Tidak ada aksi lanjutan di halaman triase.
						{/if}
					</p>
				{/if}
			{:else}
				<p class="py-4 text-sm text-muted">
					Pilih salah satu laporan untuk melihat foto, data lokasi, dan aksi triase.
				</p>
			{/if}
		</SectionCard>
	</div>
</div>

<ConfirmDialog
	open={invalidConfirmOpen}
	title="Tandai laporan tidak sah?"
	consequence="Poin pelapor akan dibatalkan dan reputasinya turun. Tindakan ini tidak bisa dibatalkan."
	confirmLabel="Tandai Tidak Sah"
	onconfirm={confirmInvalid}
	onclose={() => (invalidConfirmOpen = false)}
/>

<Lightbox bind:src={lightboxSrc} />
