<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Segment from '#lib/components/ui/Segment.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Timeline from '#lib/components/ui/Timeline.svelte';
	import TimelineItem from '#lib/components/ui/TimelineItem.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import CameraCapture from '#lib/components/user/CameraCapture.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import {
		photoStageLabel,
		statusLabel,
		verifyResultLabel,
		VOLUME_LEVEL_PENDING,
		volumeLevelLabel
	} from '#lib/labels';
	import { formatDateTime, formatDistance, formatSignedPoints } from '#lib/utils/format';
	import { getClientPosition } from '#lib/utils/geo';
	import {
		Check,
		ChevronLeft,
		Clock,
		FileText,
		Hand,
		Info,
		MapPin,
		ShieldCheck,
		Upload
	} from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const v = $derived(data.view);
	const r = $derived(v?.report ?? null);
	const cfg = $derived(v?.config ?? null);
	const serverNow = $derived(v?.now ?? null);

	// Sukses lewat toast; error tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	// --- Bagian halaman (Ringkasan, Kronologi, Foto, Aksi) ---
	let tab = $state('ringkasan');
	const TABS = [
		{ value: 'ringkasan', label: 'Ringkasan' },
		{ value: 'kronologi', label: 'Kronologi' },
		{ value: 'foto', label: 'Foto' },
		{ value: 'aksi', label: 'Aksi' }
	];

	// --- status turunan & guard aksi (logika tidak berubah) ---
	const isReporter = $derived(v?.isReporter ?? false);
	const isCleaner = $derived(v?.isCleaner ?? false);
	const isClaiming = $derived(r?.status === 'claimed' && isCleaner);
	const canClaim = $derived.by(() => {
		if (!r || !v) return false;
		if (r.status !== 'valid') return false;
		if (isReporter) return false;
		if (r.relationType === 'duplicate' && r.duplicateOfId != null) return false;
		return true;
	});
	const canVerify = $derived.by(() => {
		if (!r || !v || !cfg) return false;
		if (r.status !== 'cleaned' && r.status !== 'overdue_verification') return false;
		if (isReporter || isCleaner) return false;
		if (v.viewer.role !== 'user') return false;
		if (v.viewer.reputation < cfg.verifierMinReputation) return false;
		return true;
	});
	const verifyBlockReason = $derived.by(() => {
		if (!r || !v || !cfg) return '';
		if (r.status !== 'cleaned' && r.status !== 'overdue_verification')
			return 'Laporan belum menunggu verifikasi.';
		if (isReporter) return 'Pelapor tidak boleh memverifikasi laporannya sendiri.';
		if (isCleaner) return 'Pembersih tidak boleh memverifikasi laporannya sendiri.';
		if (v.viewer.role !== 'user') return 'Gunakan panel petugas untuk verifikasi.';
		if (v.viewer.reputation < cfg.verifierMinReputation)
			return `Reputasi minimal ${cfg.verifierMinReputation} untuk memverifikasi. Reputasimu ${v.viewer.reputation}.`;
		return '';
	});

	// --- hitung mundur tenggat (WS7) ---
	const deadline = $derived.by(() => {
		if (!r || !v) return null;
		if (r.status === 'reported') return r.slaDeadline ?? null;
		if (r.status === 'claimed' && isClaiming) return r.claimedExpiresAt ?? null;
		if (r.status === 'cleaned' || r.status === 'overdue_verification')
			return v.verificationDueAt ?? r.verificationDueAt ?? null;
		return null;
	});
	const deadlineLabel = $derived(
		r?.status === 'reported' ? 'batas triase' : r?.status === 'claimed' ? 'batas klaim' : 'batas verifikasi'
	);
	const deadlineConsequence = $derived(
		r?.status === 'reported'
			? 'Segera diperiksa petugas'
			: r?.status === 'claimed'
				? 'Klaim dilepas otomatis'
				: 'Akan diverifikasi otomatis bila belum diperiksa'
	);

	// --- foto per tahap ---
	const beforeReporter = $derived(v?.photos.beforeReporter ?? []);
	const beforeCleaner = $derived(v?.photos.beforeCleaner ?? []);
	const afterPhotos = $derived(v?.photos.after ?? []);
	const allPhotos = $derived([...beforeReporter, ...beforeCleaner, ...afterPhotos]);
	const hasBeforeCleaner = $derived(beforeCleaner.length > 0);
	const hasAfter = $derived(afterPhotos.length > 0);
	let lightboxSrc = $state<string | null>(null);
	const PHOTO_STAGE_KEYS = ['before_reporter', 'before_cleaner', 'after'] as const;

	// --- peta ---
	const mapPins = $derived(
		r ? [{ id: r.id, lat: r.lat, lng: r.lng, title: r.title, color: '#f43f5e' }] : []
	);

	// --- tingkat volume ---
	const volumeEstimateLabel = $derived(
		r?.bracketAi
			? volumeLevelLabel(r.bracketAi)
			: r?.needsManualBracket
				? VOLUME_LEVEL_PENDING
				: '-'
	);
	const volumeEstimateNote = $derived(
		r?.confidence != null
			? `Keyakinan ${Math.round(r.confidence * 100)}%`
			: r?.needsManualBracket
				? 'Ditentukan petugas saat triase.'
				: 'Estimasi awal belum tersedia.'
	);

	// --- poin ---
	const cleanerBracket = $derived(r?.bracketFinal ?? r?.bracketCleaner ?? r?.bracketAi ?? null);
	const cleanerPointsPreview = $derived.by(() => {
		if (!cfg || !cleanerBracket) return null;
		return cfg.pointCleaner[cleanerBracket as 'ringan' | 'sedang' | 'berat'] ?? null;
	});
	const pointStateText = $derived(
		r?.status === 'verified_clean'
			? r.autoVerified
				? 'Sebagian poin cair otomatis. Sisanya menunggu pemeriksaan admin.'
				: 'Poin sudah cair.'
			: r?.status === 'invalid'
				? 'Poin pelapor dibatalkan.'
				: 'Poin tertunda sampai laporan selesai.'
	);

	const reporterInitials = $derived(
		(v?.reporter?.name ?? v?.reporterName ?? '?')
			.split(/\s+/)
			.map((w: string) => w[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);

	// --- kronologi ---
	interface TimelineEntry {
		title: string;
		time?: string;
		lines: string[];
		done: boolean;
	}

	const timeline = $derived.by<TimelineEntry[]>(() => {
		if (!r || !v) return [];
		const items: TimelineEntry[] = [];
		items.push({
			title: 'Laporan dibuat',
			time: formatDateTime(r.createdAt),
			lines: [`Pelapor: ${v.reporterName}`],
			done: true
		});
		if (!r.needsManualBracket && r.bracketAi) {
			const lines = [`Tingkat volume estimasi awal: ${volumeLevelLabel(r.bracketAi)}`];
			if (r.confidence != null) lines.push(`Keyakinan ${Math.round(r.confidence * 100)}%`);
			lines.push('Menunggu konfirmasi.');
			items.push({ title: 'Estimasi awal diterima', lines, done: true });
		} else if (r.needsManualBracket) {
			items.push({
				title: 'Estimasi awal belum tersedia',
				lines: ['Petugas menentukan tingkat volume saat triase.'],
				done: true
			});
		}
		if (r.triagedAt) {
			items.push({
				title:
					r.status === 'invalid'
						? 'Triase: laporan tidak sah'
						: r.status === 'expired'
							? 'Laporan kedaluwarsa saat triase'
							: 'Laporan dinyatakan sah',
				time: formatDateTime(r.triagedAt),
				lines: [],
				done: true
			});
		} else if (r.status === 'reported') {
			items.push({
				title: 'Menunggu triase petugas',
				lines: r.slaDeadline ? [`Batas triase ${formatDateTime(r.slaDeadline)}`] : [],
				done: false
			});
		}
		if (r.claimedAt) {
			items.push({
				title: `Diklaim oleh ${v.claimedByUser?.name ?? 'pembersih'}`,
				time: formatDateTime(r.claimedAt),
				lines:
					r.claimedExpiresAt && r.status === 'claimed'
						? [`Batas klaim ${formatDateTime(r.claimedExpiresAt)}`]
						: [],
				done: true
			});
		}
		if (hasBeforeCleaner) {
			items.push({
				title: 'Foto sebelum dibersihkan diunggah',
				lines: r.bracketCleaner
					? [`Tingkat volume: ${volumeLevelLabel(r.bracketCleaner)}`]
					: ['Tingkat volume belum ditentukan.'],
				done: true
			});
		}
		if (r.cleanedAt) {
			items.push({
				title: 'Foto sesudah dibersihkan diunggah',
				time: formatDateTime(r.cleanedAt),
				lines: ['Menunggu verifikasi.'],
				done: true
			});
		}
		if (r.status === 'overdue_verification') {
			items.push({
				title: statusLabel(r.status),
				time: formatDateTime(r.overdueAt ?? r.updatedAt),
				lines: ['Masuk antrean prioritas petugas.'],
				done: false
			});
		}
		// riwayat verifikasi, urut waktu dari yang paling lama
		for (const ver of [...v.verifications].reverse()) {
			const lines = [`Oleh ${ver.verifierName}`];
			if (ver.bracketFinal) lines.push(`Tingkat volume akhir: ${volumeLevelLabel(ver.bracketFinal)}`);
			if (ver.note) lines.push(`Catatan: ${ver.note}`);
			items.push({
				title: ver.autoVerified ? 'Diverifikasi otomatis' : verifyResultLabel(ver.result),
				time: formatDateTime(ver.createdAt),
				lines,
				done: true
			});
		}
		if (r.status === 'verified_clean') {
			items.push({
				title: 'Laporan selesai',
				time: formatDateTime(r.verifiedAt ?? r.updatedAt),
				lines: v.verifierUser?.name ? [`Oleh ${v.verifierUser.name}`] : [],
				done: true
			});
		}
		if (r.status === 'invalid') {
			items.push({ title: 'Laporan tidak sah', lines: [], done: true });
		}
		if (r.status === 'expired') {
			items.push({
				title: 'Laporan kedaluwarsa',
				lines: ['Tidak ada aktivitas sampai batas waktu.'],
				done: true
			});
		}
		if (r.status === 'valid' && !r.claimedAt) {
			items.push({
				title: 'Menunggu diklaim pembersih',
				lines: ['Belum ada yang mengklaim.'],
				done: false
			});
		}
		return items;
	});

	// --- aksi: klaim (konfirmasi dulu) ---
	let claimConfirmOpen = $state(false);
	let claimConfirmed = $state(false);
	let claimFormEl = $state<HTMLFormElement | null>(null);
	const claimConsequence = $derived(
		`Klaim berlaku untuk satu orang, dengan batas waktu ${cfg?.claimTimeoutHours ?? '-'} jam. Lewat batas waktu, klaim dilepas otomatis dan laporan dibuka kembali.`
	);

	const enhanceClaim: SubmitFunction = ({ cancel, formElement }) => {
		if (!claimConfirmed) {
			cancel();
			claimFormEl = formElement;
			claimConfirmOpen = true;
			return;
		}
		claimConfirmed = false;
	};

	function confirmClaim() {
		claimConfirmOpen = false;
		claimConfirmed = true;
		claimFormEl?.requestSubmit();
	}

	// --- aksi: verifikasi (tolak bukti perlu konfirmasi) ---
	let verifyOpen = $state(false);
	let verifyPoint = $state<{ lat: number; lng: number } | null>(null);
	let verifyLocError = $state<string | null>(null);
	let verifyLocating = $state(false);
	let bracketFinal = $state('');
	let verifyNote = $state('');
	let verifyFormEl = $state<HTMLFormElement | null>(null);
	let rejectConfirmOpen = $state(false);
	let rejectConfirmed = $state(false);
	let rejectSubmitterEl = $state<HTMLButtonElement | null>(null);

	const bracketHelp = $derived.by(() => {
		if (!r || !cfg) return '';
		const base = r.bracketCleaner ?? r.bracketAi;
		const basePart = base ? ` (${volumeLevelLabel(base)})` : '';
		const aiPart = r.bracketAi ? ` (${volumeLevelLabel(r.bracketAi)})` : '';
		return `Nilai awal dari estimasi pembersih${basePart}. Bisa disesuaikan, maksimal ${cfg.bracketCapStep} tingkat di atas estimasi pelapor${aiPart}.`;
	});

	async function openVerify() {
		verifyOpen = true;
		verifyPoint = null;
		verifyLocError = null;
		bracketFinal = r?.bracketCleaner ?? r?.bracketAi ?? '';
		verifyNote = '';
		verifyLocating = true;
		try {
			// check-in GPS baru dicatat server saat keputusan dikirim
			const pos = await getClientPosition({ fresh: true });
			verifyPoint = { lat: pos.lat, lng: pos.lng };
			if (r && cfg) {
				const { distanceMeters } = await import('#lib/utils/geo');
				const d = distanceMeters(pos, { lat: r.lat, lng: r.lng });
				if (d > cfg.verifierCheckinRadiusM) {
					verifyLocError = `Kamu berada ${formatDistance(d)} dari titik laporan. Check-in harus maksimal ${cfg.verifierCheckinRadiusM} meter.`;
				}
			}
		} catch (err) {
			verifyLocError = err instanceof Error ? err.message : 'Gagal mengambil lokasi untuk check-in.';
		} finally {
			verifyLocating = false;
		}
	}

	const enhanceVerify: SubmitFunction = ({ cancel, formElement, submitter }) => {
		if (
			submitter instanceof HTMLButtonElement &&
			submitter.value === 'rejected_after' &&
			!rejectConfirmed
		) {
			cancel();
			verifyFormEl = formElement;
			rejectSubmitterEl = submitter;
			rejectConfirmOpen = true;
			return;
		}
		rejectConfirmed = false;
		return async ({ result, update }) => {
			if (result.type === 'success') verifyOpen = false;
			await update({ reset: false });
		};
	};

	function confirmReject() {
		rejectConfirmOpen = false;
		rejectConfirmed = true;
		if (verifyFormEl && rejectSubmitterEl) verifyFormEl.requestSubmit(rejectSubmitterEl);
	}

	// --- aksi: foto lewat kamera ---
	let cameraStage = $state<'before_cleaner' | 'after' | null>(null);
	let uploading = $state(false);
	let uploadError = $state<string | null>(null);

	async function onCameraCapture(blob: Blob) {
		const stage = cameraStage;
		if (!stage || !r) return;
		// Tutup kamera langsung. GPS lalu unggah berjalan di latar.
		cameraStage = null;
		uploading = true;
		uploadError = null;
		try {
			const pos = await getClientPosition();
			const fd = new FormData();
			fd.set('stage', stage);
			fd.set('fromCamera', 'true');
			fd.append('photos', blob, `${stage}.jpg`);
			fd.set('photoGps', JSON.stringify([{ lat: pos.lat, lng: pos.lng }]));
			const res = await fetch(`/api/reports/${r.id}/photos`, { method: 'POST', body: fd });
			const body = await res.json().catch(() => ({}));
			if (res.status === 413) {
				throw new Error('Ukuran foto terlalu besar. Coba foto dengan ukuran lebih kecil.');
			}
			if (!res.ok) throw new Error(body.message ?? 'Gagal mengunggah foto.');
			toast.show(
				body.message ??
					(stage === 'after'
						? 'Foto sesudah dibersihkan berhasil diunggah. Menunggu verifikasi.'
						: 'Foto sebelum dibersihkan berhasil diunggah.')
			);
			await invalidateAll();
		} catch (err) {
			uploadError = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
			toast.show(uploadError);
		} finally {
			uploading = false;
		}
	}

	function onCameraClose() {
		cameraStage = null;
	}
</script>

<svelte:head>
	<title>{r ? `Laporan #${r.id}` : 'Detail Laporan'} - Beresin Aja</title>
</svelte:head>

{#if data.notFound || !v || !r || !cfg}
	<section class="px-5 pt-5">
		<a href="/laporan" class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
			<ChevronLeft size={18} /> Kembali ke daftar
		</a>
		<EmptyState title="Laporan tidak ditemukan" description="Mungkin laporan sudah dihapus atau tautannya salah.">
			{#snippet icon()}<FileText size={22} />{/snippet}
			{#snippet action()}<Button href="/laporan" variant="secondary">Kembali ke daftar</Button>{/snippet}
		</EmptyState>
	</section>
{:else}
	<section class="space-y-4 px-5 pt-5 pb-10">
		<a href="/laporan" class="inline-flex items-center gap-2 text-sm font-semibold text-muted">
			<ChevronLeft size={18} /> Kembali ke daftar
		</a>

		<PageHeader title="Laporan #{r.id}" subtitle={r.title}>
			{#snippet actions()}
				<StatusBadge status={r.status} autoVerified={r.autoVerified} />
			{/snippet}
		</PageHeader>

		{#if form?.message && !form?.ok}
			<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
				{form.message}
			</div>
		{/if}

		<Segment items={TABS} bind:value={tab} />

		{#if tab === 'ringkasan'}
			<div class="space-y-4">
				{#if r.relationType === 'duplicate' && r.duplicateOfId}
					<div class="flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
						<Info size={16} class="mt-0.5 shrink-0" />
						<p>
							Laporan ini duplikat dari laporan utama
							<a class="font-bold underline" href={`/laporan/${r.duplicateOfId}`}>Laporan #{r.duplicateOfId}</a>.
							Poin pelapor hanya berlaku untuk laporan utama.
						</p>
					</div>
				{/if}
				{#if r.relationType === 'recurrence' && r.relatedReportId}
					<div class="flex items-start gap-2 rounded-2xl bg-surface px-4 py-3 text-xs text-[#52625b]">
						<Info size={16} class="mt-0.5 shrink-0" />
						<p>
							Sampah muncul lagi di titik yang sama, berulang dari
							<a class="font-bold text-brand-700 underline" href={`/laporan/${r.relatedReportId}`}>Laporan #{r.relatedReportId}</a>.
							Ini tanda lokasi rawan sampah, bukan sanksi.
						</p>
					</div>
				{/if}

				<!-- Tenggat -->
				<Card>
					<div class="flex flex-wrap items-center justify-between gap-3 p-4">
						<p class="text-sm font-bold text-ink">Tenggat</p>
						{#if deadline}
							<DeadlineChip
								{deadline}
								label={deadlineLabel}
								consequence={deadlineConsequence}
								expiredMode="processing"
								{serverNow}
							/>
						{:else}
							<p class="text-xs text-muted">Tidak ada tenggat yang berlaku.</p>
						{/if}
					</div>
				</Card>

				<!-- Lokasi -->
				<Card>
					<div class="p-4">
						<h3 class="font-bold text-ink">Lokasi</h3>
						<p class="mt-1 text-sm text-[#52625b]">{r.placeLabel ?? 'Tanpa patokan lokasi'}</p>
						{#if v.distanceM != null}
							<p class="mt-1 text-sm text-muted">
								Jarak kamu ke titik laporan:
								<span class="font-semibold text-ink">{formatDistance(v.distanceM)}</span>
							</p>
						{/if}
						<div class="relative mt-3">
							<MapView
								pins={mapPins}
								height="144px"
								center={{ lat: r.lat, lng: r.lng }}
								zoom={16}
								autoFit={false}
							/>
							<div class="pointer-events-none absolute right-3 bottom-3 rounded-lg border border-white/70 bg-white/80 px-2.5 py-1.5 text-[10px] font-semibold text-ink backdrop-blur tabular-nums">
								{r.lat.toFixed(5)}, {r.lng.toFixed(5)}
							</div>
						</div>
						<a
							href={`https://www.google.com/maps?q=${r.lat},${r.lng}`}
							target="_blank"
							rel="noopener noreferrer"
							class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 py-3 text-sm font-bold text-ink hover:bg-surface"
						>
							<MapPin size={18} /> Buka Navigasi
						</a>
					</div>
				</Card>

				<!-- Deskripsi -->
				<Card>
					<div class="p-4">
						<h3 class="font-bold text-ink">Deskripsi</h3>
						<p class="mt-2 text-sm leading-relaxed text-[#52625b]">
							{r.description || 'Pelapor tidak menambahkan deskripsi.'}
						</p>
						<div class="mt-4 flex items-center gap-2">
							<div class="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
								{reporterInitials}
							</div>
							<div>
								<p class="text-sm font-semibold text-ink">{v.reporter?.name ?? v.reporterName}</p>
								<p class="text-xs text-muted">Pelapor</p>
							</div>
							{#if isReporter}
								<Chip tone="brand">Milikmu</Chip>
							{/if}
						</div>
						{#if v.reporter?.reputation != null}
							<p class="mt-2 text-xs text-muted">Reputasi: {v.reporter.reputation}</p>
						{/if}
						<p class="mt-1 text-xs text-muted">Dibuat {formatDateTime(r.createdAt)}</p>
					</div>
				</Card>

				<!-- Tingkat volume -->
				<Card>
					<div class="p-4">
						<h3 class="font-bold text-ink">Tingkat volume</h3>
						<div class="mt-3 space-y-2 text-sm">
							<div class="flex items-center justify-between">
								<span class="text-muted">Estimasi awal</span>
								<span class="font-semibold text-ink">{volumeEstimateLabel}</span>
							</div>
							<p class="text-xs text-muted">{volumeEstimateNote}</p>
							{#if r.bracketFinal}
								<div class="flex items-center justify-between">
									<span class="text-muted">Tingkat volume akhir</span>
									<span class="font-semibold text-violet-700">{volumeLevelLabel(r.bracketFinal)}</span>
								</div>
							{/if}
						</div>
					</div>
				</Card>

				<!-- Poin -->
				<Card>
					<div class="p-4">
						<h3 class="font-bold text-ink">Poin</h3>
						<div class="mt-3 space-y-1.5 text-sm">
							<p>
								<span class="font-semibold text-ink">Pelapor:</span>
								<span class="text-brand-700">{formatSignedPoints(cfg.pointReporter)} poin</span>
							</p>
							<p>
								<span class="font-semibold text-ink">Pembersih:</span>
								<span class="text-brand-700">
									{cleanerPointsPreview != null
										? `${formatSignedPoints(cleanerPointsPreview)} poin`
										: 'menunggu tingkat volume akhir'}
								</span>
							</p>
							<p>
								<span class="font-semibold text-ink">Verifikator:</span>
								<span class="text-brand-700">
									{formatSignedPoints(cfg.pointVerifier)} poin (masuk setelah laporan selesai)
								</span>
							</p>
						</div>
						<p class="mt-3 text-xs text-muted">Poin cair setelah laporan selesai.</p>
						<p class="mt-1 text-xs font-semibold text-ink">{pointStateText}</p>
					</div>
				</Card>
			</div>
		{:else if tab === 'kronologi'}
			<Card>
				<div class="p-5">
					<h3 class="font-bold text-ink">Kronologi</h3>
					<div class="mt-4">
						<Timeline>
							{#each timeline as item, i (i)}
								<TimelineItem title={item.title} meta={item.time} done={item.done}>
									{#each item.lines as line, j (j)}
										<p class="text-xs text-muted">{line}</p>
									{/each}
								</TimelineItem>
							{/each}
						</Timeline>
					</div>
				</div>
			</Card>
		{:else if tab === 'foto'}
			{#if allPhotos.length === 0}
				<EmptyState title="Belum ada foto" description="Foto laporan akan tampil di sini.">
					{#snippet icon()}<FileText size={22} />{/snippet}
				</EmptyState>
			{:else}
				<div class="space-y-4">
					{#each PHOTO_STAGE_KEYS as stage (stage)}
						{@const photos =
							stage === 'before_reporter' ? beforeReporter : stage === 'before_cleaner' ? beforeCleaner : afterPhotos}
						<Card>
							<div class="p-4">
								<p class="text-sm font-bold text-ink">{photoStageLabel(stage)}</p>
								{#if photos.length === 0}
									<p class="mt-2 text-xs text-muted">Belum ada foto.</p>
								{:else}
									<div class="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
										{#each photos as p (p.id)}
											{#if p.url}
												<button type="button" class="cursor-zoom-in" onclick={() => (lightboxSrc = p.url)}>
													<img
														src={p.url}
														alt={photoStageLabel(stage)}
														class="aspect-square w-full rounded-xl border border-line object-cover"
													/>
												</button>
											{:else}
												<div class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[11px] text-muted">
													Tidak ada gambar
												</div>
											{/if}
										{/each}
									</div>
								{/if}
							</div>
						</Card>
					{/each}
				</div>
			{/if}
		{:else}
			<div class="space-y-4">
				<Card>
					<div class="space-y-3 p-5">
						<h3 class="font-bold text-ink">Aksi</h3>
						<p class="text-sm text-[#52625b]">
							{#if r.status === 'reported'}
								Laporan menunggu triase petugas. Kamu belum bisa mengklaim laporan ini.
							{:else if r.status === 'valid' && canClaim}
								Kamu bisa mengklaim laporan ini untuk dibersihkan.
							{:else if r.status === 'valid' && isReporter}
								Ini laporan milikmu. Kamu tidak bisa mengklaim laporan sendiri.
							{:else if r.status === 'valid'}
								Laporan ini belum bisa diklaim, misalnya karena duplikat non-utama.
							{:else if r.status === 'claimed'}
								{#if isCleaner}
									Kamu memegang klaim laporan ini. Unggah foto sebelum dibersihkan di lokasi, lalu
									bersihkan dan unggah foto sesudahnya.
								{:else}
									Sudah diklaim {v.claimedByUser?.name ?? 'pembersih lain'}. Cari laporan lain yang
									bisa dikerjakan.
								{/if}
							{:else if r.status === 'cleaned' || r.status === 'overdue_verification'}
								{#if canVerify}
									Laporan sudah dibersihkan. Lakukan check-in GPS di lokasi, lalu nyatakan bersih atau
									tolak bukti.
								{:else}
									Menunggu verifikasi.
								{/if}
								{#if r.status === 'overdue_verification'}Masuk antrean prioritas petugas.{/if}
							{:else if r.status === 'verified_clean'}
								Laporan sudah selesai. Tidak ada aksi lanjutan.
							{:else if r.status === 'invalid'}
								Laporan dinyatakan tidak sah oleh petugas.
							{:else if r.status === 'expired'}
								Laporan kedaluwarsa karena tidak ada aktivitas.
							{/if}
						</p>

						{#if r.status === 'valid' && canClaim}
							<form method="POST" action="?/claim" use:enhance={enhanceClaim} bind:this={claimFormEl}>
								<Button type="submit" full><Hand size={18} /> Klaim Laporan</Button>
							</form>
							<p class="text-center text-xs text-muted">
								Klaim berlaku untuk satu orang, dengan batas waktu {cfg.claimTimeoutHours} jam.
							</p>
						{:else if isClaiming}
							{#if !hasBeforeCleaner}
								<Button full disabled={uploading} onclick={() => (cameraStage = 'before_cleaner')}>
									<Upload size={18} />
									{uploading ? 'Mengunggah…' : 'Ambil Foto Sebelum Dibersihkan'}
								</Button>
								<p class="text-center text-xs text-muted">
									Unggah foto kondisi sampah saat tiba di lokasi.
								</p>
							{:else if !hasAfter}
								<Button full disabled={uploading} onclick={() => (cameraStage = 'after')}>
									<Upload size={18} />
									{uploading ? 'Mengunggah…' : 'Ambil Foto Sesudah Dibersihkan'}
								</Button>
								<Button
									full
									variant="secondary"
									disabled={uploading}
									onclick={() => (cameraStage = 'before_cleaner')}
								>
									Tambah Foto Sebelum Dibersihkan
								</Button>
								<p class="text-center text-xs text-muted">
									Setelah foto sesudah dibersihkan diunggah, laporan menunggu verifikasi.
								</p>
							{:else}
								<p class="text-center text-xs text-muted">
									Foto sebelum dan sesudah dibersihkan sudah diunggah. Menunggu verifikasi.
								</p>
							{/if}
							{#if !hasBeforeCleaner || !hasAfter}
								<p class="text-center text-xs text-muted">
									Ambil lewat kamera saat di lokasi. Maksimal {cfg.photoRadiusM} meter dari titik laporan.
								</p>
							{/if}
							{#if uploadError}
								<p class="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">
									{uploadError}
								</p>
							{/if}
						{:else if canVerify}
							<Button full onclick={openVerify}><ShieldCheck size={18} /> Verifikasi Kebersihan</Button>
						{:else if r.status === 'cleaned' || r.status === 'overdue_verification'}
							<button
								type="button"
								disabled
								class="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-muted opacity-80"
							>
								<ShieldCheck size={18} /> Nyatakan Bersih
							</button>
							<p class="text-center text-xs text-muted">{verifyBlockReason || 'Menunggu verifikasi.'}</p>
						{:else if r.status === 'reported'}
							<button
								type="button"
								disabled
								class="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-muted opacity-80"
							>
								<Clock size={18} /> Menunggu triase petugas
							</button>
						{:else if r.status === 'verified_clean'}
							<button
								type="button"
								disabled
								class="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-brand-700 opacity-90"
							>
								<Check size={18} /> Laporan Selesai
							</button>
						{/if}

						{#if r.status === 'valid' && !isReporter && !canClaim}
							<p class="text-center text-[11px] text-muted">
								Laporan duplikat non-utama tidak bisa diklaim.
							</p>
						{/if}
						<p class="text-center text-[11px] text-muted">
							Pelapor, pembersih, dan verifikator harus orang yang berbeda. Petugas dikecualikan.
						</p>
					</div>
				</Card>

				<!-- Konfirmasi klaim -->
				<ConfirmDialog
					open={claimConfirmOpen}
					title="Klaim laporan ini?"
					consequence={claimConsequence}
					confirmLabel="Klaim Laporan"
					tone="primary"
					onconfirm={confirmClaim}
					onclose={() => (claimConfirmOpen = false)}
				/>

				<!-- Konfirmasi tolak bukti -->
				<ConfirmDialog
					open={rejectConfirmOpen}
					title="Tolak bukti ini?"
					consequence="Poin pembersih dibatalkan dan reputasinya turun. Laporan kembali terbuka untuk diklaim ulang."
					confirmLabel="Tolak Bukti"
					onconfirm={confirmReject}
					onclose={() => (rejectConfirmOpen = false)}
				/>

				<!-- Verifikasi kebersihan -->
				<Modal open={verifyOpen} title="Verifikasi kebersihan" onclose={() => (verifyOpen = false)}>
					<p class="mt-2 text-sm leading-relaxed text-muted">
						Pastikan kamu berada di lokasi, bukan pelapor atau pembersih, dan lokasi sudah
						benar-benar bersih.
					</p>
					<div class="mt-4 space-y-2 text-sm">
						<div class="flex items-center justify-between border-b border-[#edf2ef] py-2">
							<span class="text-muted">Check-in GPS</span>
							{#if verifyLocating}
								<span class="font-semibold text-muted">Mengambil lokasi…</span>
							{:else if verifyPoint && !verifyLocError}
								<span class="font-semibold text-brand-700">Sudah di lokasi</span>
							{:else}
								<span class="max-w-[60%] text-right font-semibold text-rose-600">
									{verifyLocError ?? 'Belum check-in'}
								</span>
							{/if}
						</div>
						<div class="flex items-center justify-between py-2">
							<span class="text-muted">Reputasi kamu</span>
							<span class="font-semibold text-ink">
								{v.viewer.reputation} (minimal {cfg.verifierMinReputation})
							</span>
						</div>
					</div>

					<form
						method="POST"
						action="?/verify"
						use:enhance={enhanceVerify}
						bind:this={verifyFormEl}
						class="mt-4 space-y-4"
					>
						<input type="hidden" name="checkinLat" value={verifyPoint?.lat ?? ''} />
						<input type="hidden" name="checkinLng" value={verifyPoint?.lng ?? ''} />
						<div>
							<Field label="Tingkat volume akhir">
								<select bind:value={bracketFinal} name="bracketFinal">
									<option value="ringan">Ringan</option>
									<option value="sedang">Sedang</option>
									<option value="berat">Berat</option>
								</select>
							</Field>
							<p class="mt-1 text-[11px] text-muted">{bracketHelp}</p>
						</div>
						<Field label="Catatan (opsional)">
							<textarea
								bind:value={verifyNote}
								name="note"
								maxlength="500"
								class="min-h-[72px]"
								placeholder="Contoh: lokasi sudah bersih, dicek jam 10.30"
							></textarea>
						</Field>
						<div class="space-y-3">
							<button
								type="submit"
								name="result"
								value="clean"
								disabled={!verifyPoint || !!verifyLocError || verifyLocating}
								class="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm leading-snug font-bold text-white shadow-soft transition-colors hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
							>
								Nyatakan Bersih
							</button>
							<button
								type="submit"
								name="result"
								value="rejected_after"
								disabled={!verifyPoint || !!verifyLocError || verifyLocating}
								class="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white px-5 py-3.5 text-sm leading-snug font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:pointer-events-none disabled:opacity-50"
							>
								Tolak Bukti
							</button>
							<Button type="button" full variant="secondary" onclick={() => (verifyOpen = false)}>
								Batal
							</Button>
						</div>
					</form>
				</Modal>

				<!-- Kamera untuk foto pembersih -->
				{#if cameraStage}
					<CameraCapture
						open={cameraStage != null}
						title={photoStageLabel(cameraStage)}
						hint={cameraStage === 'before_cleaner'
							? 'Ambil foto kondisi sampah saat tiba di lokasi.'
							: 'Ambil foto lokasi setelah dibersihkan.'}
						oncapture={onCameraCapture}
						onclose={onCameraClose}
					/>
				{/if}
			</div>
		{/if}

		<Lightbox bind:src={lightboxSrc} />
	</section>
{/if}
