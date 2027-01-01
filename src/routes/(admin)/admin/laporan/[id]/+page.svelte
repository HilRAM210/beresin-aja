<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import {
		ledgerRoleLabel,
		photoStageLabel,
		pointStateLabel,
		RELATIONS,
		relationLabel,
		statusLabel,
		verifyResultLabel,
		VOLUME_LEVEL_PENDING,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime, formatSignedPoints } from '#lib/utils/format';
	import type { PageProps } from './$types';

	interface PhotoRow {
		id: number;
		stage: string;
		r2Key: string;
		isHidden: boolean;
		voidedAt: string | Date | null;
		createdAt: string | Date;
		url: string | null;
	}

	interface VerificationRow {
		id: number;
		result: string;
		bracketFinal: string | null;
		autoVerified: boolean;
		createdAt: string | Date;
		verifierName: string;
	}

	interface LedgerRow {
		id: number;
		role: string;
		points: number;
		state: string;
		reason: string | null;
		createdAt: string | Date;
		userName: string;
	}

	interface ReportRow {
		id: number;
		title: string;
		status: string;
		description: string | null;
		placeLabel: string | null;
		createdAt: string | Date;
		autoVerified: boolean;
		needsManualBracket: boolean;
		relationType: string | null;
		relatedReportId: number | null;
		duplicateOfId: number | null;
	}

	interface DetailRow {
		report: ReportRow;
		reporterName: string;
		photos: PhotoRow[];
		verifications: VerificationRow[];
		ledger: LedgerRow[];
	}

	let { data, form }: PageProps = $props();

	const detail = $derived((data.detail ?? null) as DetailRow | null);

	// Sukses lewat toast; error tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	let lightboxSrc = $state<string | null>(null);

	// --- Ubah status laporan ---
	let statusValue = $state('');
	let statusReason = $state('');
	let statusTarget = $state('');
	let statusConfirmOpen = $state(false);
	let statusConfirmed = $state(false);
	let statusFormEl = $state<HTMLFormElement | null>(null);
	let statusError = $state('');

	const statusConsequence = $derived(
		statusTarget === 'invalid'
			? 'Poin pelapor akan dibatalkan dan reputasinya turun.'
			: statusTarget === 'rejected_after'
				? 'Poin pembersih dibatalkan dan laporan kembali ke antrean.'
				: `Status laporan berubah menjadi ${statusLabel(statusTarget)}.`
	);

	const enhanceStatus: SubmitFunction = ({ cancel, formData, formElement }) => {
		const reason = String(formData.get('reason') ?? '').trim();
		if (!reason) {
			cancel();
			statusError = 'Alasan wajib diisi sebelum perubahan disimpan.';
			return;
		}
		statusError = '';
		if (!statusConfirmed) {
			cancel();
			statusFormEl = formElement;
			statusTarget = String(formData.get('status') ?? '');
			statusConfirmOpen = true;
			return;
		}
		statusConfirmed = false;
		return async ({ update }) => {
			await update({ reset: false });
		};
	};

	function confirmStatus() {
		statusConfirmOpen = false;
		statusConfirmed = true;
		statusFormEl?.requestSubmit();
	}

	// --- Relasi laporan ---
	let relationValue = $state('');
	let relatedValue = $state('');
	let relationReason = $state('');

	const enhanceRelation: SubmitFunction = () => {
		return async ({ update }) => {
			await update({ reset: false });
		};
	};

	// --- Foto laporan ---
	let photoTarget = $state<PhotoRow | null>(null);
	let photoConfirmOpen = $state(false);
	let photoConfirmed = $state(false);
	let photoFormEl = $state<HTMLFormElement | null>(null);

	const photoDialog = $derived(
		photoTarget?.isHidden
			? {
					title: 'Tampilkan foto ini?',
					consequence: 'Foto kembali terlihat oleh pengguna. Tindakan tercatat di Riwayat Aktivitas.',
					confirmLabel: 'Tampilkan Foto',
					tone: 'primary' as const
				}
			: {
					title: 'Turunkan foto ini?',
					consequence: 'Foto disembunyikan dari pengguna. Tindakan tercatat di Riwayat Aktivitas.',
					confirmLabel: 'Turunkan Foto',
					tone: 'danger' as const
				}
	);

	const enhancePhoto: SubmitFunction = ({ cancel, formData, formElement }) => {
		if (!photoConfirmed) {
			cancel();
			const photoId = Number(formData.get('photoId'));
			photoFormEl = formElement;
			photoTarget = detail?.photos.find((p: PhotoRow) => p.id === photoId) ?? null;
			photoConfirmOpen = true;
			return;
		}
		photoConfirmed = false;
	};

	function confirmPhoto() {
		photoConfirmOpen = false;
		photoConfirmed = true;
		photoFormEl?.requestSubmit();
	}

	// ponytail: seed form hanya saat laporan BERGANTI (id berubah), bukan tiap `detail`
	// baru — effect tanpa guard ini menghapus alasan yang baru diketik tiap invalidate.
	let seededReportId: number | null = null;
	$effect(() => {
		const report = detail?.report;
		if (!report || report.id === seededReportId) return;
		seededReportId = report.id;
		statusValue = report.status ?? '';
		statusReason = '';
		statusError = '';
		relationValue = report.relationType ?? '';
		relatedValue = String(report.relatedReportId ?? report.duplicateOfId ?? '');
		relationReason = '';
		statusConfirmOpen = false;
		photoConfirmOpen = false;
	});
</script>

<svelte:head>
	<title>Detail Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	{#if detail}
		{@const r = detail.report}
		<PageHeader
			eyebrow="Manajemen"
			title="Laporan #{r.id}"
			subtitle="{r.placeLabel ?? '-'} · {detail.reporterName}"
		>
			{#snippet actions()}
				<StatusBadge status={r.status} />
				<Button href="/admin/laporan" variant="secondary" size="sm">Kembali ke daftar</Button>
			{/snippet}
		</PageHeader>

		{#if form?.message && !form?.ok}
			<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
				{form.message}
			</div>
		{/if}

		<div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
			<div class="min-w-0 space-y-4">
				<div class="rounded-2xl bg-surface p-4 text-sm">
					<div class="font-bold break-words text-ink">
						<span class="tabular-nums">#{r.id}</span>
						{r.title}
					</div>
					<div class="mt-1 text-xs text-muted">{detail.reporterName}</div>
					<div class="text-xs text-muted">{r.placeLabel ?? '-'}</div>
					<div class="text-xs text-muted tabular-nums">{formatDateTime(r.createdAt)}</div>
					<div class="mt-2 flex flex-wrap items-center gap-2">
						<StatusBadge status={r.status} />
						{#if r.autoVerified}<Chip tone="sky">Diverifikasi otomatis</Chip>{/if}
						{#if r.needsManualBracket}<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>{/if}
						{#if r.relationType}
							<Chip tone="sky">
								{relationLabel(r.relationType)} ke laporan #{r.relatedReportId ?? r.duplicateOfId ?? '-'}
							</Chip>
						{/if}
					</div>
					{#if r.description}<p class="mt-2 text-xs text-muted">{r.description}</p>{/if}
				</div>

				<div>
					<div class="mb-2 text-sm font-bold text-ink">Foto laporan</div>
					{#if detail.photos.length === 0}
						<p class="text-xs text-muted">Belum ada foto.</p>
					{:else}
						<div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
							{#each detail.photos as p (p.id)}
								{#if p.url}
									<button type="button" class="cursor-zoom-in" onclick={() => (lightboxSrc = p.url)}>
										<img src={p.url} alt="Foto laporan" class="aspect-square w-full rounded-xl border border-line object-cover" />
									</button>
								{:else}
									<div class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[11px] text-muted">Tidak ada gambar</div>
								{/if}
							{/each}
						</div>
					{/if}
				</div>

				<div>
					<div class="mb-2 text-sm font-bold text-ink">Riwayat verifikasi</div>
					<div class="max-h-56 space-y-2 overflow-auto overscroll-contain">
						{#each detail.verifications as v (v.id)}
							<div class="rounded-xl border border-line px-3 py-2 text-xs">
								<div class="flex flex-wrap items-center gap-2">
									<span class="font-semibold text-ink">{verifyResultLabel(v.result)}</span>
									{#if v.autoVerified}<Chip tone="sky">Otomatis</Chip>{/if}
								</div>
								<div class="mt-1 text-muted">Tingkat volume: {volumeLevelLabel(v.bracketFinal)}</div>
								<div class="text-muted">{v.verifierName}</div>
								<div class="text-muted tabular-nums">{formatDateTime(v.createdAt)}</div>
							</div>
						{:else}
							<p class="text-xs text-muted">Belum ada verifikasi.</p>
						{/each}
					</div>
				</div>

				<div>
					<div class="mb-2 text-sm font-bold text-ink">Riwayat poin</div>
					<div class="max-h-56 space-y-2 overflow-auto overscroll-contain">
						{#each detail.ledger as l (l.id)}
							<div class="rounded-xl border border-line px-3 py-2 text-xs">
								<div class="flex flex-wrap items-center gap-2">
									<span class="font-semibold text-ink">{l.userName}</span>
									<Chip tone="neutral">{ledgerRoleLabel(l.role)}</Chip>
								</div>
								<div class="mt-1 flex flex-wrap items-center gap-2">
									<span class="font-bold text-ink tabular-nums">{formatSignedPoints(l.points)} poin</span>
									<Chip
										tone={l.state === 'revoked' ? 'rose' : l.state === 'available' ? 'emerald' : 'amber'}
									>
										{pointStateLabel(l.state)}
									</Chip>
								</div>
								<div class="mt-1 text-muted">{l.reason ?? '-'}</div>
								<div class="text-muted tabular-nums">{formatDateTime(l.createdAt)}</div>
							</div>
						{:else}
							<p class="text-xs text-muted">Belum ada riwayat poin.</p>
						{/each}
					</div>
				</div>
			</div>

			<div class="space-y-4 lg:sticky lg:top-24">
				<form
					method="POST"
					action="?/overrideStatus"
					use:enhance={enhanceStatus}
					class="space-y-2 rounded-2xl border border-line p-4"
				>
					<input type="hidden" name="reportId" value={r.id} />
					<div class="text-sm font-bold text-ink">Ubah status laporan</div>
					<label class="block text-xs font-semibold text-muted">
						Status baru
						<select
							name="status"
							bind:value={statusValue}
							class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
						>
							{#each data.statuses as s}
								<option value={s}>{statusLabel(s)}</option>
							{/each}
						</select>
					</label>
					<label class="block text-xs font-semibold text-muted">
						Alasan
						<input
							name="reason"
							required
							bind:value={statusReason}
							placeholder="Alasan perubahan"
							class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
						/>
					</label>
					<p class="text-[11px] text-muted">
						Koreksi operasional. Perubahan besar seperti penolakan tetap membatalkan poin terkait.
					</p>
					{#if statusError}
						<p class="text-xs font-semibold text-rose-700">{statusError}</p>
					{/if}
					<Button type="submit" size="sm" variant="warn">Simpan Perubahan</Button>
				</form>

				<form
					method="POST"
					action="?/overrideRelation"
					use:enhance={enhanceRelation}
					class="space-y-2 rounded-2xl border border-line p-4"
				>
					<input type="hidden" name="reportId" value={r.id} />
					<div class="text-sm font-bold text-ink">Relasi laporan</div>
					<p class="text-[11px] text-muted">
						Tandai laporan ini sebagai duplikat atau laporan berulang dari laporan lain.
					</p>
					<label class="block text-xs font-semibold text-muted">
						Jenis
						<select
							name="relationType"
							bind:value={relationValue}
							class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm"
						>
							<option value="">Tidak ada</option>
							{#each Object.entries(RELATIONS) as [value, label]}
								<option {value}>{label}</option>
							{/each}
						</select>
					</label>
					<label class="block text-xs font-semibold text-muted">
						Nomor laporan terkait
						<input
							name="relatedReportId"
							type="number"
							bind:value={relatedValue}
							placeholder="Misalnya: 123"
							class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
						/>
					</label>
					<label class="block text-xs font-semibold text-muted">
						Alasan
						<input
							name="reason"
							required
							bind:value={relationReason}
							placeholder="Alasan perubahan"
							class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
						/>
					</label>
					<p class="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-bold text-amber-800">
						Bila ditandai duplikat ke laporan utama, poin tertunda pelapor laporan ini dibatalkan.
					</p>
					<Button type="submit" size="sm" variant="secondary">Simpan Relasi</Button>
				</form>

				<div class="space-y-2">
					{#each detail.photos as p (p.id)}
						<div class="rounded-xl border border-line p-3 text-xs">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-semibold text-ink tabular-nums">Foto #{p.id}</span>
								<Chip tone="neutral">{photoStageLabel(p.stage)}</Chip>
								<Chip tone={p.isHidden ? 'rose' : 'emerald'}>
									{p.isHidden ? 'Disembunyikan' : 'Tampil'}
								</Chip>
								{#if p.voidedAt}
									<Chip tone="amber">Arsip bukti ditolak</Chip>
								{/if}
							</div>
							<div class="mt-1 text-muted tabular-nums">{formatDateTime(p.createdAt)}</div>
							<form
								method="POST"
								action="?/takedownPhoto"
								use:enhance={enhancePhoto}
								class="mt-2 space-y-2"
							>
								<input type="hidden" name="photoId" value={p.id} />
								<input type="hidden" name="reportId" value={r.id} />
								<label class="block text-xs font-semibold text-muted">
									Alasan penurunan foto
									<input
										name="reason"
										required
										placeholder="Misalnya: memuat data pribadi"
										class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
									/>
								</label>
								<Button type="submit" size="sm" variant={p.isHidden ? 'secondary' : 'danger'} full>
									{p.isHidden ? 'Tampilkan Kembali' : 'Turunkan Foto'}
								</Button>
							</form>
						</div>
					{:else}
						<p class="text-xs text-muted">Belum ada foto.</p>
					{/each}
				</div>
			</div>
		</div>
	{/if}
</div>

<ConfirmDialog
	open={statusConfirmOpen}
	title="Ubah status laporan?"
	consequence={statusConsequence}
	confirmLabel="Simpan Perubahan"
	tone={statusTarget === 'invalid' || statusTarget === 'rejected_after' ? 'danger' : 'primary'}
	onconfirm={confirmStatus}
	onclose={() => (statusConfirmOpen = false)}
/>

<ConfirmDialog
	open={photoConfirmOpen}
	title={photoDialog.title}
	consequence={photoDialog.consequence}
	confirmLabel={photoDialog.confirmLabel}
	tone={photoDialog.tone}
	onconfirm={confirmPhoto}
	onclose={() => (photoConfirmOpen = false)}
/>

<Lightbox bind:src={lightboxSrc} />
