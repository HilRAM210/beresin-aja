<script lang="ts">
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidateAll } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import Modal from '#lib/components/ui/Modal.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import CameraCapture from '#lib/components/user/CameraCapture.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { getClientPosition } from '#lib/utils/geo';
	import { describeActionResultError } from '#lib/utils/forms';
	import {
		bracketLabel,
		formatDateTime,
		formatDistance,
		formatNumber,
		formatRemaining,
		timeAgo
	} from '#lib/utils/format';
	import {
		Check,
		ChevronLeft,
		ChevronRight,
		Clock,
		FileText,
		Hand,
		Info,
		MapPin,
		ShieldCheck,
		Upload,
		X
	} from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const v = $derived(data.view);
	const r = $derived(v?.report ?? null);
	const cfg = $derived(v?.config ?? null);

	let claimOpen = $state(false);
	let verifyOpen = $state(false);
	let cameraStage = $state<'before_cleaner' | 'after' | null>(null);
	let uploading = $state(false);
	let uploadError = $state<string | null>(null);

	const mapPins = $derived(
		r ? [{ id: r.id, lat: r.lat, lng: r.lng, title: r.title, color: '#f43f5e' }] : []
	);

	// --- status turunan ---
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
			return `Reputasi minimal ${cfg.verifierMinReputation} untuk memverifikasi (reputasimu ${v.viewer.reputation}).`;
		return '';
	});

	const claimRemaining = $derived(
		r?.claimedExpiresAt ? new Date(r.claimedExpiresAt).getTime() - Date.now() : null
	);

	const beforeReporter = $derived(v?.photos.beforeReporter ?? []);
	const beforeCleaner = $derived(v?.photos.beforeCleaner ?? []);
	const afterPhotos = $derived(v?.photos.after ?? []);
	const allPhotos = $derived([...beforeReporter, ...beforeCleaner, ...afterPhotos]);
	const hasBeforeCleaner = $derived(beforeCleaner.length > 0);
	const hasAfter = $derived(afterPhotos.length > 0);

	// Galeri foto: indeks aktif + geser (swipe) / klik thumbnail
	let photoIndex = $state(0);
	const safeIndex = $derived(
		allPhotos.length === 0 ? 0 : Math.min(Math.max(photoIndex, 0), allPhotos.length - 1)
	);
	const heroPhoto = $derived(allPhotos[safeIndex]?.url ?? null);
	const heroStage = $derived(allPhotos[safeIndex]?.stage ?? 'before_reporter');

	const STAGE_LABELS: Record<string, string> = {
		before_reporter: 'Foto Before',
		before_cleaner: 'Before Pembersih',
		after: 'Foto After'
	};
	const heroStageLabel = $derived(STAGE_LABELS[heroStage] ?? 'Foto');

	function goPhoto(i: number) {
		if (allPhotos.length === 0) return;
		photoIndex = (i + allPhotos.length) % allPhotos.length;
	}

	let swipeStartX: number | null = null;
	let swipeStartY: number | null = null;
	function onHeroPointerDown(e: PointerEvent) {
		swipeStartX = e.clientX;
		swipeStartY = e.clientY;
	}
	function onHeroPointerUp(e: PointerEvent) {
		if (swipeStartX == null || swipeStartY == null) return;
		const dx = e.clientX - swipeStartX;
		const dy = e.clientY - swipeStartY;
		swipeStartX = null;
		swipeStartY = null;
		if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
		goPhoto(safeIndex + (dx < 0 ? 1 : -1));
	}

	// bracket kandidat poin pembersih
	const cleanerBracket = $derived(r?.bracketFinal ?? r?.bracketCleaner ?? r?.bracketAi ?? null);
	const cleanerPointsPreview = $derived.by(() => {
		if (!cfg || !cleanerBracket) return null;
		return cfg.pointCleaner[cleanerBracket as 'ringan' | 'sedang' | 'berat'] ?? null;
	});

	// timeline
	const timeline = $derived.by(() => {
		if (!r || !v || !cfg) return [] as Array<{ title: string; meta: string; done: boolean }>;
		const items: Array<{ title: string; meta: string; done: boolean }> = [];
		items.push({
			title: 'Laporan dibuat',
			meta: `${formatDateTime(r.createdAt)} · oleh ${v.reporterName}`,
			done: true
		});
		if (!r.needsManualBracket && r.bracketAi) {
			items.push({
				title: 'Estimasi AI diterima',
				meta: `Bracket: ${bracketLabel(r.bracketAi)}${r.confidence != null ? ` (${Math.round(r.confidence * 100)}%)` : ''} · pending konfirmasi`,
				done: true
			});
		} else if (r.needsManualBracket) {
			items.push({
				title: 'Estimasi AI belum tersedia',
				meta: 'Petugas akan menentukan bracket saat triase',
				done: true
			});
		}
		if (r.triagedAt) {
			items.push({
				title:
					r.status === 'invalid' || r.status === 'expired'
						? `Triage: ${r.status === 'invalid' ? 'INVALID' : 'KEDALUWARSA'}`
						: 'Divalidasi petugas',
				meta: `${formatDateTime(r.triagedAt)} · status ${r.status === 'invalid' ? 'INVALID' : 'VALID'}`,
				done: true
			});
		} else if (r.status === 'reported') {
			items.push({
				title: 'Menunggu triage petugas',
				meta: `Batas SLA triage ${formatDateTime(r.slaDeadline)}`,
				done: false
			});
		}
		if (r.claimedAt) {
			items.push({
				title: `Diklaim oleh ${v.claimedByUser?.name ?? 'pembersih'}`,
				meta: `${formatDateTime(r.claimedAt)}${r.claimedExpiresAt ? ` · batas klaim ${formatDateTime(r.claimedExpiresAt)}` : ''}`,
				done: true
			});
		}
		if (hasBeforeCleaner) {
			items.push({
				title: 'Foto before pembersih diunggah',
				meta: r.bracketCleaner
					? `Bracket kandidat: ${bracketLabel(r.bracketCleaner)}`
					: 'Bracket kandidat menunggu (manual/verifikator)',
				done: true
			});
		}
		if (r.cleanedAt) {
			items.push({
				title: 'Foto after diunggah — CLEANED',
				meta: `${formatDateTime(r.cleanedAt)} · menunggu verifikasi`,
				done: true
			});
		}
		if (r.status === 'overdue_verification') {
			items.push({
				title: 'Overdue verifikasi',
				meta: `Masuk antrian prioritas petugas sejak ${formatDateTime(r.overdueAt)}`,
				done: false
			});
		}
		// riwayat verifikasi (termasuk rejected_after sebelumnya)
		for (const ver of v.verifications) {
			items.push({
				title:
					ver.result === 'clean'
						? `Verifikasi bersih${ver.autoVerified ? ' (otomatis)' : ''}`
						: 'Bukti after ditolak (REJECTED_AFTER)',
				meta: `${formatDateTime(ver.createdAt)} · oleh ${ver.verifierName}${ver.bracketFinal ? ` · bracket final ${bracketLabel(ver.bracketFinal)}` : ''}${ver.note ? ` · "${ver.note}"` : ''}`,
				done: true
			});
		}
		if (r.status === 'verified_clean') {
			items.push({
				title: r.autoVerified ? 'Selesai — verifikasi otomatis' : 'Selesai — VERIFIED_CLEAN',
				meta: r.autoVerified
					? `Poin pembersih cair ${Math.round(cfg.autoVerifyPointRatio * 100)}%, sisanya menunggu audit admin`
					: 'Semua poin pending cair',
				done: true
			});
		}
		if (r.status === 'invalid') {
			items.push({
				title: 'Laporan tidak valid',
				meta: 'Poin pelapor dibatalkan, reputasi pelapor turun',
				done: true
			});
		}
		if (r.status === 'expired') {
			items.push({ title: 'Laporan kedaluwarsa', meta: 'Tanpa aktivitas dalam batas waktu', done: true });
		}
		if (r.status === 'valid' && !r.claimedAt) {
			items.push({
				title: 'Menunggu diklaim pembersih',
				meta: 'Belum ada yang klaim. Klaim eksklusif + batas waktu.',
				done: false
			});
		}
		return items;
	});

	// tampilkan riwayat penolakan sebelumnya (bukan status baru)
	const lastRejection = $derived(v?.verifications.find((x) => x.result === 'rejected_after') ?? null);

	// --- aksi ---
	const submitClaim: SubmitFunction = () => async ({ result, update }) => {
		if (result.type === 'success') {
			claimOpen = false;
			const msg = (result.data as any)?.message;
			if (msg) toast.show(msg);
			await update();
			await invalidateAll();
		} else if (result.type === 'failure') {
			const msg = (result.data as any)?.message ?? 'Gagal mengklaim laporan.';
			toast.show(msg);
			await update({ reset: false });
		} else {
			toast.show(describeActionResultError(result, 'Gagal mengklaim laporan.'));
			await update();
		}
	};

	let verifyPoint = $state<{ lat: number; lng: number } | null>(null);
	let verifyLocError = $state<string | null>(null);
	let verifyLocating = $state(false);
	let bracketFinal = $state('');
	let verifyNote = $state('');

	async function openVerify() {
		verifyOpen = true;
		verifyPoint = null;
		verifyLocError = null;
		bracketFinal = r?.bracketCleaner ?? r?.bracketAi ?? '';
		verifyNote = '';
		verifyLocating = true;
		try {
			// check-in GPS fresh (maximumAge 0) — lokasi dicatat server saat submit
			const pos = await getClientPosition({ fresh: true });
			verifyPoint = { lat: pos.lat, lng: pos.lng };
			if (r && cfg) {
				const { distanceMeters } = await import('#lib/utils/geo');
				const d = distanceMeters(pos, { lat: r.lat, lng: r.lng });
				if (d > cfg.verifierCheckinRadiusM) {
					verifyLocError = `Kamu berada ${formatDistance(d)} dari titik laporan — check-in butuh ≤ ${cfg.verifierCheckinRadiusM} m.`;
				}
			}
		} catch (err) {
			verifyLocError = err instanceof Error ? err.message : 'Gagal check-in GPS.';
		} finally {
			verifyLocating = false;
		}
	}

	const submitVerify: SubmitFunction = () => async ({ result, update }) => {
		if (result.type === 'success') {
			verifyOpen = false;
			const msg = (result.data as any)?.message;
			if (msg) toast.show(msg);
			await update();
			await invalidateAll();
		} else if (result.type === 'failure') {
			const msg = (result.data as any)?.message ?? 'Verifikasi gagal.';
			toast.show(msg);
			await update({ reset: false });
		} else {
			toast.show(describeActionResultError(result, 'Verifikasi gagal.'));
			await update();
		}
	};

	async function onCameraCapture(blob: Blob) {
		const stage = cameraStage;
		if (!stage || !r) return;
		// Tutup kamera langsung — proses GPS + upload berjalan di latar, tombol aksi menampilkan status.
		cameraStage = null;
		uploading = true;
		uploadError = null;
		try {
			// GPS saat foto diambil = lokasi in-app; maximumAge 60 dtk cukup untuk validasi radius 100 m
			const pos = await getClientPosition();
			const fd = new FormData();
			fd.set('stage', stage);
			fd.set('fromCamera', 'true');
			fd.append('photos', blob, `${stage}.jpg`);
			fd.set('photoGps', JSON.stringify([{ lat: pos.lat, lng: pos.lng }]));
			const res = await fetch(`/api/reports/${r.id}/photos`, { method: 'POST', body: fd });
			const body = await res.json().catch(() => ({}));
			if (res.status === 413) {
				throw new Error('Ukuran foto terlalu besar untuk server. Coba foto lain atau naikkan BODY_SIZE_LIMIT.');
			}
			if (!res.ok) throw new Error(body.message ?? 'Gagal mengunggah foto.');
			toast.show(body.message ?? (stage === 'after' ? 'Foto after terunggah. Menunggu verifikasi.' : 'Foto before pembersih terunggah.'));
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
	<title>{r?.title ?? 'Detail Laporan'} — Beresin Aja</title>
</svelte:head>

{#if data.notFound || !v || !r || !cfg}
	<section class="px-5 pt-5">
		<a href="/laporan" class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
			<ChevronLeft size={18} /> Kembali ke daftar
		</a>
		<div class="rounded-3xl border border-line bg-white p-6 text-center shadow-card">
			<p class="font-extrabold text-ink">Laporan tidak ditemukan</p>
			<p class="mt-1 text-sm text-muted">Mungkin laporan sudah dihapus atau tautannya salah.</p>
		</div>
	</section>
{:else}
	<section class="px-5 pt-5">
		<a href="/laporan" class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
			<ChevronLeft size={18} /> Kembali ke daftar
		</a>

		<div class="flex items-start justify-between gap-3">
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<StatusBadge status={r.status} autoVerified={r.autoVerified} />
					<span class="text-xs font-medium text-muted">#RPT-{r.id}</span>
					{#if r.needsManualBracket}
						<Chip tone="amber">Bracket manual</Chip>
					{/if}
				</div>
				<h2 class="mt-2 text-2xl leading-tight font-extrabold text-ink">{r.title}</h2>
				<p class="mt-2 text-sm text-muted">
					{r.placeLabel ?? 'Tanpa patokan lokasi'}
					{#if v.distanceM != null}
						· {formatDistance(v.distanceM)} dari kamu
					{/if}
					· {timeAgo(r.createdAt)}
				</p>
			</div>
		</div>

		{#if form?.message}
			<div class="mt-4 rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
				{form.message}
			</div>
		{/if}

		{#if r.relationType === 'duplicate' && r.duplicateOfId}
			<div class="mt-4 flex items-start gap-2 rounded-2xl bg-amber-50 px-4 py-3 text-xs text-amber-800">
				<Info size={16} class="mt-0.5 shrink-0" />
				<p>
					Laporan ini terdeteksi <b>duplikat</b> dari laporan utama
					<a class="font-bold underline" href={`/laporan/${r.duplicateOfId}`}>#{r.duplicateOfId}</a>.
					Poin pelapor hanya berlaku untuk laporan utama.
				</p>
			</div>
		{/if}
		{#if r.relationType === 'recurrence' && r.relatedReportId}
			<div class="mt-4 flex items-start gap-2 rounded-2xl bg-surface px-4 py-3 text-xs text-[#52625b]">
				<Info size={16} class="mt-0.5 shrink-0" />
				<p>
					Sampah muncul lagi di titik yang sama (recurrence dari
					<a class="font-bold text-brand-700 underline" href={`/laporan/${r.relatedReportId}`}>laporan #{r.relatedReportId}</a>).
					Ini sinyal hotspot, bukan sanksi.
				</p>
			</div>
		{/if}

		<!-- Photo hero -->
		<div class="mt-4 overflow-hidden rounded-3xl border border-line bg-white shadow-card">
			{#if heroPhoto}
				<div
					class="relative h-56 touch-pan-y bg-cover bg-center select-none"
					style={`background-image:url('${heroPhoto}')`}
					role="img"
					aria-label="Foto laporan"
					onpointerdown={onHeroPointerDown}
					onpointerup={onHeroPointerUp}
					onpointercancel={() => { swipeStartX = null; swipeStartY = null; }}
				>
					<div class="absolute top-3 left-3 flex gap-2">
						<span class="rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-ink backdrop-blur">
							{heroStageLabel}
						</span>
					</div>
					<div class="absolute right-3 bottom-3 rounded-full border border-white/70 bg-white/80 px-3 py-1.5 text-[11px] font-bold text-ink backdrop-blur tabular-nums">
						{safeIndex + 1} / {allPhotos.length || 1}
					</div>
					{#if allPhotos.length > 1}
						<button
							type="button"
							onclick={() => goPhoto(safeIndex - 1)}
							class="absolute top-1/2 left-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/40 text-white shadow-card backdrop-blur"
							aria-label="Foto sebelumnya"
						>
							<ChevronLeft size={18} />
						</button>
						<button
							type="button"
							onclick={() => goPhoto(safeIndex + 1)}
							class="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/50 bg-black/40 text-white shadow-card backdrop-blur"
							aria-label="Foto berikutnya"
						>
							<ChevronRight size={18} />
						</button>
					{/if}
				</div>
			{:else}
				<div class="flex h-40 flex-col items-center justify-center gap-2 bg-surface text-xs font-semibold text-muted">
					<FileText size={22} /> Belum ada foto
				</div>
			{/if}
			{#if allPhotos.length > 1}
				<div class="flex gap-2 overflow-x-auto p-3">
					{#each allPhotos as p, i (p.id)}
						<button
							type="button"
							onclick={() => (photoIndex = i)}
							class="h-16 w-16 shrink-0 rounded-xl border-2 bg-cover bg-center {i === safeIndex
								? 'border-brand-500'
								: 'border-line'}"
							style={p.url ? `background-image:url('${p.url}')` : ''}
							title={STAGE_LABELS[p.stage] ?? p.stage}
							aria-label={`Lihat foto ${i + 1} (${STAGE_LABELS[p.stage] ?? p.stage})`}
						></button>
					{/each}
				</div>
			{/if}
		</div>

		<!-- AI + poin cards -->
		<div class="mt-4 grid grid-cols-2 gap-3">
			<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
				<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Estimasi AI</p>
				<p class="mt-1 text-lg font-extrabold text-ink">
					{#if r.bracketAi}
						{bracketLabel(r.bracketAi)}
					{:else if r.needsManualBracket}
						Manual
					{:else}
						-
					{/if}
				</p>
				<p class="mt-1 text-xs text-muted">
					{#if r.confidence != null}
						Confidence {Math.round(r.confidence * 100)}%
					{:else if r.needsManualBracket}
						Petugas menentukan saat triase
					{:else}
						Menunggu hasil AI
					{/if}
				</p>
				<p class="mt-2 text-[11px] font-semibold text-violet-700">
					{r.bracketFinal
						? `Bracket final: ${bracketLabel(r.bracketFinal)}`
						: 'Bracket final oleh verifikator'}
				</p>
			</div>
			<div class="rounded-3xl border border-line bg-white p-4 shadow-card">
				<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Poin pembersih</p>
				<p class="mt-1 text-lg font-extrabold text-brand-700">
					{cleanerPointsPreview != null ? `+${cleanerPointsPreview}` : '-'}
				</p>
				<p class="mt-1 text-xs text-muted">
					Pelapor +{cfg.pointReporter} · Verifikator +{cfg.pointVerifier}
				</p>
				<p class="mt-2 text-[11px] font-semibold {r.status === 'verified_clean' ? 'text-brand-700' : 'text-amber-700'}">
					{r.status === 'verified_clean'
						? r.autoVerified
							? 'Cair sebagian (auto-verify) — sisa menunggu audit'
							: 'Poin sudah cair'
						: 'Pending sampai verified clean'}
				</p>
			</div>
		</div>

		<!-- Description -->
		<div class="mt-4 rounded-3xl border border-line bg-white p-4 shadow-card">
			<h3 class="font-bold text-ink">Deskripsi</h3>
			<p class="mt-2 text-sm leading-relaxed text-[#52625b]">
				{r.description || 'Pelapor tidak menambahkan deskripsi.'}
			</p>
			<div class="mt-4 flex flex-wrap items-center gap-3 text-xs text-muted">
				<div class="flex items-center gap-2">
					<div class="flex h-7 w-7 items-center justify-center rounded-full bg-amber-100 text-[10px] font-bold text-amber-800">
						{v.reporter?.name
							?.split(/\s+/)
							.map((w: string) => w[0])
							.slice(0, 2)
							.join('')
							.toUpperCase() ?? '?'}
					</div>
					<span>{v.reporter?.name ?? v.reporterName} · Pelapor</span>
				</div>
				{#if v.reporter?.reputation != null}
					<span>•</span>
					<span>Reputasi {v.reporter.reputation}</span>
				{/if}
				{#if isReporter}
					<Chip tone="brand">Milikmu</Chip>
				{/if}
			</div>
		</div>

		<!-- Lokasi & radius -->
		<div class="mt-4 rounded-3xl border border-line bg-white p-4 shadow-card">
			<div class="flex items-center justify-between gap-3">
				<h3 class="font-bold text-ink">Lokasi &amp; radius</h3>
				<span class="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">Dalam Banten</span>
			</div>
			<div class="relative mt-3">
				<MapView pins={mapPins} height="144px" center={{ lat: r.lat, lng: r.lng }} zoom={16} />
				<div class="pointer-events-none absolute right-3 bottom-3 rounded-lg border border-white/70 bg-white/80 px-2.5 py-1.5 text-[10px] font-semibold text-ink backdrop-blur tabular-nums">
					{r.lat.toFixed(5)}, {r.lng.toFixed(5)}
				</div>
			</div>
			<div class="mt-3 space-y-2 text-sm">
				{#if v.distanceM != null}
					<div class="flex items-center justify-between">
						<span class="text-muted">Jarak kamu ke titik laporan</span>
						<span class="font-semibold text-ink">{formatDistance(v.distanceM)}</span>
					</div>
				{/if}
				<div class="flex items-center justify-between">
					<span class="text-muted">Radius validasi foto</span>
					<span class="font-semibold text-ink">≤ {cfg.photoRadiusM} m</span>
				</div>
				<div class="flex items-center justify-between">
					<span class="text-muted">Check-in verifikator</span>
					<span class="font-semibold text-ink">≤ {cfg.verifierCheckinRadiusM} m</span>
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

		<!-- Timeline -->
		<div class="mt-4 rounded-3xl border border-line bg-white p-4 shadow-card">
			<h3 class="font-bold text-ink">Status &amp; timeline</h3>
			<div class="mt-4 space-y-4">
				{#each timeline as item, i (i)}
					<div class="relative flex gap-3">
						<div class="flex flex-col items-center">
							<span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full {item.done ? 'bg-brand-600 text-white' : 'border border-[#dbe7e1] bg-[#e9efec] text-xs font-bold text-muted'}">
								{#if item.done}
									<Check size={14} />
								{:else}
									{i + 1}
								{/if}
							</span>
							{#if i < timeline.length - 1}
								<span class="mt-1 w-0.5 flex-1 bg-line"></span>
							{/if}
						</div>
						<div class="min-w-0 pb-1">
							<p class="text-sm font-semibold {item.done ? 'text-ink' : 'text-muted'}">{item.title}</p>
							<p class="mt-0.5 text-xs text-muted">{item.meta}</p>
						</div>
					</div>
				{/each}
			</div>
		</div>

		<!-- Before / After -->
		<div class="mt-4 rounded-3xl border border-line bg-white p-4 shadow-card">
			<div class="flex items-center justify-between gap-3">
				<h3 class="font-bold text-ink">Before / After</h3>
				<span class="text-[11px] font-semibold text-muted">After wajib kamera in-app</span>
			</div>
			<div class="mt-4 grid grid-cols-2 gap-3">
				<div>
					<p class="mb-2 text-xs font-semibold text-muted">Before (Pelapor)</p>
					{#if beforeReporter[0]?.url}
						<div class="aspect-[4/5] rounded-2xl border border-line bg-cover bg-center" style={`background-image:url('${beforeReporter[0].url}')`} role="img" aria-label="Foto before pelapor"></div>
					{:else}
						<div class="flex aspect-[4/5] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#cfe0d7] bg-[#f4faf7] p-3 text-center text-[11px] text-muted">
							Belum ada foto pelapor
						</div>
					{/if}
				</div>
				<div>
					<p class="mb-2 text-xs font-semibold text-muted">Before (Pembersih)</p>
					{#if beforeCleaner[0]?.url}
						<div class="aspect-[4/5] rounded-2xl border border-line bg-cover bg-center" style={`background-image:url('${beforeCleaner[0].url}')`} role="img" aria-label="Foto before pembersih"></div>
					{:else}
						<div class="flex aspect-[4/5] flex-col items-center justify-center gap-1 rounded-2xl border border-dashed border-[#cfe0d7] bg-[#f4faf7] p-3 text-center text-[11px] text-muted">
							Belum ada bukti before pembersih
						</div>
					{/if}
				</div>
				<div class="col-span-2">
					<p class="mb-2 text-xs font-semibold text-muted">After</p>
					{#if afterPhotos[0]?.url}
						<div class="aspect-[16/9] rounded-2xl border border-line bg-cover bg-center" style={`background-image:url('${afterPhotos[0].url}')`} role="img" aria-label="Foto after"></div>
					{:else}
						<div class="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[#cfe0d7] bg-[#f4faf7] p-5 text-center">
							<div class="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-white text-muted">
								<Upload size={18} />
							</div>
							<p class="text-xs font-semibold text-[#52625b]">Belum ada bukti bersih</p>
							<p class="text-[11px] text-muted">Ambil foto saat berada di lokasi (≤ {cfg.photoRadiusM} m)</p>
						</div>
					{/if}
				</div>
			</div>
		</div>

		<!-- AKSI -->
		<div class="mt-4 space-y-3 pb-2">
			<div class="rounded-3xl border border-brand-100 bg-brand-50/60 p-4">
				<p class="font-bold text-ink">Aksi tersedia</p>
				<p class="mt-1 text-sm text-[#52625b]">
					{#if r.status === 'reported'}
						Laporan menunggu triage petugas. Kamu belum bisa klaim sekarang.
						{#if r.slaDeadline} Batas SLA triage: {formatDateTime(r.slaDeadline)}.{/if}
					{:else if r.status === 'valid' && canClaim}
						Kamu bisa klaim laporan ini untuk dibersihkan. Klaim eksklusif + batas waktu {cfg.claimTimeoutHours} jam.
					{:else if r.status === 'valid' && isReporter}
						Ini laporan milikmu — kamu tidak bisa mengklaim laporan sendiri.
					{:else if r.status === 'valid'}
						Laporan ini belum bisa diklaim (mis. duplikat non-utama).
					{:else if r.status === 'claimed'}
						{#if isCleaner}
							Laporan ini kamu klaim. Unggah foto <b>before pembersih</b> di lokasi, lalu bersihkan dan unggah foto <b>after</b>.
						{:else}
							Sudah di-claim oleh {v.claimedByUser?.name ?? 'pembersih lain'} — cari laporan lain.
						{/if}
					{:else if r.status === 'cleaned' || r.status === 'overdue_verification'}
						{#if canVerify}
							Laporan sudah dibersihkan. Check-in GPS (≤ {cfg.verifierCheckinRadiusM} m) lalu nyatakan bersih atau tolak bukti after.
						{:else}
							{verifyBlockReason || 'Menunggu verifikasi.'}
							{#if r.status === 'overdue_verification'} Masuk antrian prioritas petugas.{/if}
						{/if}
					{:else if r.status === 'verified_clean'}
						Laporan sudah selesai dan poin sudah cair. Tidak ada aksi lanjutan.
					{:else if r.status === 'invalid'}
						Laporan tidak valid (diputuskan petugas). Poin pelapor dibatalkan.
					{:else if r.status === 'expired'}
						Laporan kedaluwarsa tanpa aktivitas.
					{/if}
				</p>
			</div>

			{#if r.status === 'valid' && canClaim}
				<button
					type="button"
					onclick={() => (claimOpen = true)}
					class="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700"
				>
					<Hand size={18} /> Klaim &amp; Bersihkan
				</button>
			{:else if isClaiming}
				{#if !hasBeforeCleaner}
					<button
						type="button"
						onclick={() => (cameraStage = 'before_cleaner')}
						disabled={uploading}
						class="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-60"
					>
						<Upload size={18} /> {uploading ? 'Mengunggah…' : 'Ambil Foto Before Pembersih'}
					</button>
					<p class="text-center text-xs text-muted">
						Wajib kamera in-app saat tiba di lokasi (≤ {cfg.photoRadiusM} m). Batas claim:
						<span class="font-semibold {claimRemaining != null && claimRemaining < 0 ? 'text-rose-600' : 'text-ink'}">{formatRemaining(claimRemaining)}</span>
					</p>
				{:else if !hasAfter}
					<button
						type="button"
						onclick={() => (cameraStage = 'after')}
						disabled={uploading}
						class="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700 disabled:opacity-60"
					>
						<Upload size={18} /> {uploading ? 'Mengunggah…' : 'Ambil Foto After (Selesai Membersihkan)'}
					</button>
					<button
						type="button"
						onclick={() => (cameraStage = 'before_cleaner')}
						disabled={uploading}
						class="flex w-full items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3 text-sm font-bold text-ink hover:bg-surface disabled:opacity-60"
					>
						Tambah Foto Before Lagi
					</button>
					<p class="text-center text-xs text-muted">
						After wajib kamera in-app, GPS aktif, dalam radius {cfg.photoRadiusM} m. Setelah after terunggah status menjadi CLEANED.
					</p>
				{:else}
					<p class="text-center text-xs text-muted">
						Foto before &amp; after sudah terunggah. Menunggu verifikasi — poin pembersih masih pending.
					</p>
				{/if}
				{#if uploadError}
					<p class="rounded-xl bg-rose-50 px-3 py-2 text-center text-xs font-semibold text-rose-700">{uploadError}</p>
				{/if}
			{:else if canVerify}
				<button
					type="button"
					onclick={openVerify}
					class="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700"
				>
					<ShieldCheck size={18} /> Verifikasi Kebersihan
				</button>
			{:else if r.status === 'cleaned' || r.status === 'overdue_verification'}
				<button
					type="button"
					disabled
					class="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-muted opacity-80"
				>
					<Clock size={18} /> {verifyBlockReason || 'Menunggu verifikasi'}
				</button>
			{:else if r.status === 'reported'}
				<button
					type="button"
					disabled
					class="flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-muted opacity-80"
				>
					<Clock size={18} /> Menunggu Triage Petugas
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
				<p class="text-center text-[11px] text-muted">Laporan duplikat non-utama tidak bisa diklaim.</p>
			{/if}
			<p class="text-center text-[11px] text-muted">Aturan: pelapor ≠ pembersih ≠ verifikator pada laporan yang sama (kecuali petugas).</p>
		</div>
	</section>

	<!-- Modal klaim -->
	<Modal open={claimOpen} title="Klaim laporan ini?" onclose={() => (claimOpen = false)}>
		<p class="mt-2 text-sm leading-relaxed text-muted">
			Klaim bersifat eksklusif dengan batas waktu {cfg.claimTimeoutHours} jam. Setelah klaim, kamu perlu
			mengunggah foto before pembersih (kamera in-app di lokasi), membersihkan, lalu foto after.
		</p>
		<div class="mt-4 space-y-2 text-sm">
			<div class="flex items-center justify-between border-b border-[#edf2ef] py-2">
				<span class="text-muted">Jarakmu ke lokasi</span>
				<span class="font-semibold text-ink">{formatDistance(v.distanceM)}</span>
			</div>
			<div class="flex items-center justify-between border-b border-[#edf2ef] py-2">
				<span class="text-muted">Batas waktu klaim</span>
				<span class="font-semibold text-ink">{cfg.claimTimeoutHours} jam</span>
			</div>
			<div class="flex items-center justify-between py-2">
				<span class="text-muted">Poin pembersih (pending)</span>
				<span class="font-semibold text-brand-700">{cleanerPointsPreview != null ? `+${cleanerPointsPreview}` : 'menunggu bracket'}</span>
			</div>
		</div>
		<form method="POST" action="?/claim" use:enhance={submitClaim} class="mt-5 space-y-3">
			<Button type="submit" full>Konfirmasi Klaim</Button>
			<Button type="button" full variant="secondary" onclick={() => (claimOpen = false)}>Batal</Button>
		</form>
	</Modal>

	<!-- Modal verifikasi -->
	<Modal open={verifyOpen} title="Verifikasi kebersihan" onclose={() => (verifyOpen = false)}>
		<p class="mt-2 text-sm leading-relaxed text-muted">
			Pastikan kamu berada di lokasi (check-in GPS), bukan pelapor/pembersih, dan lokasi benar-benar bersih.
		</p>
		<div class="mt-4 space-y-2 text-sm">
			<div class="flex items-center justify-between border-b border-[#edf2ef] py-2">
				<span class="text-muted">Check-in GPS</span>
				{#if verifyLocating}
					<span class="font-semibold text-muted">Mengambil lokasi…</span>
				{:else if verifyPoint && !verifyLocError}
					<span class="font-semibold text-brand-700">Dalam radius {cfg.verifierCheckinRadiusM} m ✓</span>
				{:else}
					<span class="max-w-[60%] text-right font-semibold text-rose-600">{verifyLocError ?? 'Belum check-in'}</span>
				{/if}
			</div>
			<div class="flex items-center justify-between border-b border-[#edf2ef] py-2">
				<span class="text-muted">Reputasi kamu</span>
				<span class="font-semibold text-ink">{v.viewer.reputation} (min. {cfg.verifierMinReputation})</span>
			</div>
			<div class="flex items-center justify-between py-2">
				<span class="text-muted">Poin verifikator</span>
				<span class="font-semibold text-brand-700">+{cfg.pointVerifier} (pending→cair)</span>
			</div>
		</div>

		<form method="POST" action="?/verify" use:enhance={submitVerify} class="mt-4 space-y-4">
			<input type="hidden" name="checkinLat" value={verifyPoint?.lat ?? ''} />
			<input type="hidden" name="checkinLng" value={verifyPoint?.lng ?? ''} />
			<div>
				<Field label="Konfirmasi bracket final">
					<select bind:value={bracketFinal} name="bracketFinal">
						<option value="ringan">Ringan (+{cfg.pointCleaner.ringan})</option>
						<option value="sedang">Sedang (+{cfg.pointCleaner.sedang})</option>
						<option value="berat">Berat (+{cfg.pointCleaner.berat})</option>
					</select>
				</Field>
				<p class="mt-1 text-[11px] text-muted">
					Default dari bracket kandidat ({bracketLabel(r.bracketCleaner ?? r.bracketAi)}). Kenaikan maks. {cfg.bracketCapStep} tingkat di atas estimasi pelapor ({bracketLabel(r.bracketAi)}).
				</p>
			</div>
			<Field label="Catatan (opsional)">
				<textarea bind:value={verifyNote} name="note" maxlength="500" class="min-h-[72px]" placeholder="Contoh: lokasi sudah bersih, dicek jam 10.30"></textarea>
			</Field>
			<div class="space-y-3">
				<button
					type="submit"
					name="result"
					value="clean"
					disabled={!verifyPoint || !!verifyLocError || verifyLocating}
					class="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm leading-snug font-bold text-white shadow-soft transition-colors hover:bg-brand-700 disabled:pointer-events-none disabled:opacity-50"
				>
					Nyatakan Bersih (VERIFIED)
				</button>
				<button
					type="submit"
					name="result"
					value="rejected_after"
					disabled={!verifyPoint || !!verifyLocError || verifyLocating}
					class="inline-flex w-full max-w-full min-w-0 items-center justify-center gap-2 rounded-2xl border border-rose-200 bg-white px-5 py-3.5 text-sm leading-snug font-bold text-rose-600 transition-colors hover:bg-rose-50 disabled:pointer-events-none disabled:opacity-50"
				>
					Tolak Bukti After
				</button>
				<Button type="button" full variant="secondary" onclick={() => (verifyOpen = false)}>Batal</Button>
			</div>
		</form>
	</Modal>

	<!-- Kamera in-app untuk foto pembersih -->
	{#if cameraStage}
		<CameraCapture
			open={cameraStage != null}
			title={cameraStage === 'before_cleaner' ? 'Foto Before Pembersih' : 'Foto After'}
			hint={cameraStage === 'before_cleaner'
				? `Ambil foto kondisi sampah saat tiba di lokasi. GPS dicatat server & wajib ≤ ${cfg.photoRadiusM} m dari titik laporan.`
				: `Ambil foto lokasi setelah dibersihkan. Wajib kamera in-app & ≤ ${cfg.photoRadiusM} m dari titik laporan.`}
			oncapture={onCameraCapture}
			onclose={onCameraClose}
		/>
	{/if}
{/if}
