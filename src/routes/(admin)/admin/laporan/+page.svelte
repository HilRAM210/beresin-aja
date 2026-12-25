<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DetailDrawer from '#lib/components/ui/DetailDrawer.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto } from '$app/navigation';
	import { FileText } from '@lucide/svelte';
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
		createdAt: string | Date;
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

	function listParams(): URLSearchParams {
		const params = new URLSearchParams();
		if (data.filters.q) params.set('q', data.filters.q);
		if (data.filters.status) params.set('status', data.filters.status);
		if (data.filters.flag) params.set('flag', data.filters.flag);
		return params;
	}

	// Tutup panel detail = kembali ke daftar dengan filter yang sama.
	const listHref = $derived.by(() => {
		const qs = listParams().toString();
		return `/admin/laporan${qs ? `?${qs}` : ''}`;
	});

	function rowHref(id: number): string {
		const params = listParams();
		params.set('id', String(id));
		return `/admin/laporan?${params.toString()}`;
	}

	// Alamat aksi ikut membawa filter dan laporan terpilih supaya tampilan tidak berubah setelah simpan.
	function actionHref(name: string, reportId: number): string {
		const params = listParams();
		params.set('id', String(reportId));
		return `?${params.toString()}&/${name}`;
	}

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

	// Nilai form selalu mengikuti laporan terpilih.
	$effect(() => {
		const report = detail?.report;
		if (!report) return;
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
	<title>Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Laporan"
		subtitle="Periksa detail laporan, perbaiki status atau relasi, dan turunkan foto bila perlu. Setiap perubahan tercatat di Riwayat Aktivitas."
	/>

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
				<span>Status</span>
				<select name="status">
					<option value="">Semua status</option>
					{#each data.statuses as s}
						<option value={s} selected={data.filters.status === s}>{statusLabel(s)}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Penanda</span>
				<select name="flag">
					<option value="">Semua</option>
					<option value="auto" selected={data.filters.flag === 'auto'}>Diverifikasi otomatis</option>
					<option value="manual" selected={data.filters.flag === 'manual'}>Butuh penentuan tingkat</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				<Button href="/admin/laporan" size="sm" variant="secondary">Hapus filter</Button>
			</div>
		</form>
	</FilterBar>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<div class="min-w-0">
			<TableShell cards>
				<table>
					<thead>
						<tr>
							<th>Laporan</th>
							<th>Status</th>
							<th>Relasi</th>
							<th>Aksi</th>
						</tr>
					</thead>
					<tbody>
						{#each data.rows as r (r.id)}
							<tr class={detail?.report.id === r.id ? 'bg-brand-50/40' : ''}>
								<td data-label="Laporan">
									<a
										class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700"
										href={rowHref(r.id)}
										title={r.title}
									>
										<span class="tabular-nums">#{r.id}</span>
										{r.title}
									</a>
									<div class="mt-0.5 truncate text-[11px] text-muted">{r.reporterName}</div>
									<div class="truncate text-[11px] text-muted">{r.placeLabel ?? '-'}</div>
									<div class="text-[11px] text-muted tabular-nums">{formatDateTime(r.createdAt)}</div>
								</td>
								<td data-label="Status" class="text-xs">
									<StatusBadge status={r.status} />
									{#if r.autoVerified}
										<div class="mt-1"><Chip tone="sky">Diverifikasi otomatis</Chip></div>
									{/if}
									{#if r.needsManualBracket}
										<div class="mt-1"><Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip></div>
									{/if}
								</td>
								<td data-label="Relasi" class="text-xs">
									{#if r.relationType}
										<span class="text-muted">
											{relationLabel(r.relationType)} ke laporan
											<span class="font-semibold text-ink tabular-nums">#{r.relatedReportId ?? r.duplicateOfId ?? '-'}</span>
										</span>
									{:else}
										<span class="text-muted">-</span>
									{/if}
								</td>
								<td data-label="Aksi">
									<Button href={rowHref(r.id)} variant="secondary" size="sm">Detail</Button>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="4" class="p-4">
									<EmptyState title="Tidak ada laporan" description="Coba ubah kata kunci atau filter." />
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</TableShell>
			<p class="mt-3 px-1 text-xs text-muted">Menampilkan {data.rows.length} laporan terbaru.</p>
		</div>

		<DetailDrawer open={Boolean(detail)} onclose={() => goto(listHref)}>
			<SectionCard
				title="Detail Laporan"
				description="Periksa data laporan, lalu ambil tindakan bila perlu."
				icon={FileText}
				tone="brand"
				bodyClass="p-5 pt-3"
			>
				{#snippet action()}
					{#if detail}
						<Button href={listHref} variant="secondary" size="sm">Tutup</Button>
					{/if}
				{/snippet}

				{#if detail}
					{@const r = detail.report}
					<div class="space-y-4">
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

						<form
							method="POST"
							action={actionHref('overrideStatus', r.id)}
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
							action={actionHref('overrideRelation', r.id)}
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

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Foto laporan</div>
							<div class="space-y-2">
								{#each detail.photos as p (p.id)}
									<div class="rounded-xl border border-line p-3 text-xs">
										<div class="flex flex-wrap items-center gap-2">
											<span class="font-semibold text-ink tabular-nums">Foto #{p.id}</span>
											<Chip tone="neutral">{photoStageLabel(p.stage)}</Chip>
											<Chip tone={p.isHidden ? 'rose' : 'emerald'}>
												{p.isHidden ? 'Disembunyikan' : 'Tampil'}
											</Chip>
										</div>
										<div class="mt-1 text-muted tabular-nums">{formatDateTime(p.createdAt)}</div>
										<form
											method="POST"
											action={actionHref('takedownPhoto', r.id)}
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

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Riwayat verifikasi</div>
							<div class="max-h-56 space-y-2 overflow-auto">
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
							<div class="max-h-56 space-y-2 overflow-auto">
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
				{:else}
					<p class="py-4 text-sm text-muted">Pilih salah satu baris untuk melihat detail.</p>
				{/if}
			</SectionCard>
		</DetailDrawer>
	</div>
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
