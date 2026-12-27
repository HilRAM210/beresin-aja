<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { page } from '$app/state';
	import { enhance, type SubmitFunction } from '$app/forms';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Lightbox from '#lib/components/ui/Lightbox.svelte';
	import NavTabs from '#lib/components/ui/NavTabs.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import CameraCapture from '#lib/components/user/CameraCapture.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { getClientPosition } from '#lib/utils/geo';
	import { BookOpen, Camera, ClipboardList, Inbox } from '@lucide/svelte';
	import { VOLUME_LEVEL_PENDING, volumeLevelLabel } from '#lib/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const tabs = [
		{ href: '/petugas/tugas', label: 'Klaim Aktif', match: '/petugas/tugas' },
		{ href: '/petugas/tugas?tab=ambil', label: 'Siap Diambil', match: '/petugas/tugas?tab=ambil' },
		{ href: '/petugas/riwayat', label: 'Riwayat', match: '/petugas/riwayat' }
	];

	const activeTab = $derived(page.url.searchParams.get('tab') === 'ambil' ? 'ambil' : 'aktif');

	type CameraStage = 'before_cleaner' | 'after';
	let cameraTarget = $state<{ reportId: number; title: string; stage: CameraStage } | null>(null);
	let uploading = $state(false);
	let uploadError = $state<{ reportId: number; message: string } | null>(null);
	let lightboxSrc = $state<string | null>(null);

	let claimConfirmOpen = $state(false);
	let claimConfirmed = $state(false);
	let claimFormEl = $state<HTMLFormElement | undefined>(undefined);

	// Sukses klaim ditampilkan sebagai toast; error tetap tampil sebagai banner.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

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

	function openCamera(task: { id: number; title: string }, stage: CameraStage) {
		if (uploading) return;
		uploadError = null;
		cameraTarget = { reportId: task.id, title: task.title, stage };
	}

	function closeCamera() {
		if (!uploading) cameraTarget = null;
	}

	async function onCameraCapture(blob: Blob) {
		const target = cameraTarget;
		if (!target) return;
		// Tutup kamera langsung; GPS + upload jalan di latar.
		cameraTarget = null;
		uploading = true;
		uploadError = null;
		try {
			// GPS saat foto diambil dipakai server untuk memeriksa jarak ke titik laporan.
			const pos = await getClientPosition();
			const fd = new FormData();
			fd.set('stage', target.stage);
			fd.set('fromCamera', 'true');
			fd.append('photos', blob, `${target.stage}.jpg`);
			fd.set('photoGps', JSON.stringify([{ lat: pos.lat, lng: pos.lng }]));
			const res = await fetch(`/api/reports/${target.reportId}/photos`, { method: 'POST', body: fd });
			const body = await res.json().catch(() => ({}));
			if (res.status === 413) {
				throw new Error('Ukuran foto terlalu besar. Coba unggah foto dengan ukuran lebih kecil.');
			}
			if (!res.ok) throw new Error(body.message ?? 'Gagal mengunggah foto.');
			toast.show(
				target.stage === 'after'
					? 'Foto sesudah terunggah. Laporan siap diverifikasi.'
					: 'Foto sebelum terunggah. Silakan bersihkan lokasi lalu ambil foto sesudah.'
			);
			await invalidateAll();
		} catch (err) {
			const message = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
			uploadError = { reportId: target.reportId, message };
			toast.show(message);
		} finally {
			uploading = false;
		}
	}
</script>

<svelte:head>
	<title>Tugas Saya - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title="Tugas Saya"
		subtitle="Laporan yang sedang kamu tangani, dan laporan yang siap diklaim."
	/>

	<NavTabs items={tabs} />

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
		<div class="min-w-0">
			{#if activeTab === 'ambil'}
				<SectionCard
					title="Siap Diambil"
					description="Laporan sah yang siap kamu klaim."
					icon={Inbox}
					tone="sky"
					bodyClass="p-4 pt-3"
				>
					{#if data.available.length === 0}
						<EmptyState
							title="Belum ada laporan yang siap diklaim."
							description="Laporan baru muncul setelah diperiksa dan dinyatakan sah."
						/>
					{:else}
						<div class="space-y-3">
							{#each data.available as r (r.id)}
								<article class="rounded-2xl border border-line bg-white p-4">
									<div class="flex items-start gap-3">
										{#if r.thumbUrl}
											<img
												src={r.thumbUrl}
												alt="Foto laporan"
												class="h-14 w-14 shrink-0 rounded-xl border border-line object-cover"
											/>
										{:else}
											<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">
												-
											</div>
										{/if}
										<div class="min-w-0 flex-1">
											<a
												class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700"
												href={`/petugas/peta?id=${r.id}`}
												title={r.title}
											>
												<span class="tabular-nums">#{r.id}</span>
												{r.title}
											</a>
											<div class="text-xs text-muted">{r.placeLabel ?? '-'}</div>
											<div class="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
												<span class="text-muted">Estimasi awal</span>
												{#if r.needsManualBracket}
													<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
												{:else}
													<span class="font-semibold text-ink">{volumeLevelLabel(r.bracketAi)}</span>
												{/if}
											</div>
										</div>
									</div>
									<form method="POST" action="?/claim" use:enhance={enhanceClaim} class="mt-3">
										<input type="hidden" name="reportId" value={r.id} />
										<Button type="submit" size="sm" full>Klaim Laporan</Button>
									</form>
								</article>
							{/each}
						</div>
					{/if}
				</SectionCard>
			{:else}
				<SectionCard
					title="Klaim Aktif"
					description="Laporan yang sedang kamu tangani."
					icon={ClipboardList}
					tone="brand"
					bodyClass="p-4 pt-3"
				>
					{#if data.tasks.length === 0}
						<EmptyState
							title="Belum ada laporan yang sedang kamu tangani"
							description="Ambil laporan dari tab Siap Diambil."
						/>
					{:else}
						<div class="space-y-3">
							{#each data.tasks as t (t.id)}
								<article class="rounded-2xl border border-line bg-white p-4">
									<div class="flex items-start gap-3">
										{#if t.beforePhotos[0]?.url || t.afterPhotos[0]?.url}
											<div class="flex shrink-0 -space-x-2">
												{#if t.beforePhotos[0]?.url}
													<button
														type="button"
														class="cursor-zoom-in"
														aria-label="Perbesar foto sebelum"
														onclick={() => (lightboxSrc = t.beforePhotos[0].url)}
													>
														<img
															src={t.beforePhotos[0].url}
															alt="Foto sebelum"
															class="h-12 w-12 rounded-xl border-2 border-white object-cover shadow-card"
														/>
													</button>
												{/if}
												{#if t.afterPhotos[0]?.url}
													<button
														type="button"
														class="cursor-zoom-in"
														aria-label="Perbesar foto sesudah"
														onclick={() => (lightboxSrc = t.afterPhotos[0].url)}
													>
														<img
															src={t.afterPhotos[0].url}
															alt="Foto sesudah"
															class="h-12 w-12 rounded-xl border-2 border-white object-cover shadow-card"
														/>
													</button>
												{/if}
											</div>
										{/if}
										<div class="min-w-0 flex-1">
											<a
												class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700"
												href={`/petugas/peta?id=${t.id}`}
												title={t.title}
											>
												<span class="tabular-nums">#{t.id}</span>
												{t.title}
											</a>
											<div class="text-xs text-muted">{t.placeLabel ?? '-'}</div>
											<div class="mt-1.5">
												<StatusBadge status={t.status} />
											</div>
										</div>
									</div>

									<div class="mt-3 flex flex-wrap gap-1.5">
										{#if t.beforeCount > 0}
											<Chip tone="brand">Sebelum: {t.beforeCount} foto</Chip>
										{:else}
											<Chip tone="amber">Belum ada foto sebelum</Chip>
										{/if}
										{#if t.afterCount > 0}
											<Chip tone="emerald">Sesudah: {t.afterCount} foto</Chip>
										{:else}
											<Chip tone="neutral">Belum ada foto sesudah</Chip>
										{/if}
									</div>

									<div class="mt-3">
										{#if t.status === 'claimed' && t.claimedExpiresAt}
											<DeadlineChip
												deadline={t.claimedExpiresAt}
												label="batas klaim"
												consequence="Klaim dilepas otomatis"
												expiredMode="processing"
											/>
										{:else if t.status !== 'claimed' && t.verificationDueAt}
											<DeadlineChip
												deadline={t.verificationDueAt}
												label="batas verifikasi"
												consequence="Akan diverifikasi otomatis"
												expiredMode="processing"
											/>
										{/if}
									</div>

									<div class="mt-3 space-y-1.5">
										{#if t.status === 'claimed'}
											{#if t.beforeCount === 0}
												<Button
													type="button"
													size="sm"
													full
													disabled={uploading}
													onclick={() => openCamera(t, 'before_cleaner')}
												>
													<Camera size={14} /> {uploading ? 'Mengunggah…' : 'Ambil Foto Sebelum'}
												</Button>
											{:else if t.afterCount === 0}
												<Button
													type="button"
													size="sm"
													full
													disabled={uploading}
													onclick={() => openCamera(t, 'after')}
												>
													<Camera size={14} /> {uploading ? 'Mengunggah…' : 'Ambil Foto Sesudah'}
												</Button>
												<Button
													type="button"
													size="sm"
													variant="secondary"
													full
													disabled={uploading || t.beforeCount >= data.limits.maxPhotos}
													onclick={() => openCamera(t, 'before_cleaner')}
												>
													Tambah Foto Sebelum
												</Button>
											{:else}
												<Button
													type="button"
													size="sm"
													full
													disabled={uploading}
													onclick={() => openCamera(t, 'after')}
												>
													<Camera size={14} /> {uploading ? 'Mengunggah…' : 'Ambil Foto Sesudah & Selesaikan'}
												</Button>
												<Button
													type="button"
													size="sm"
													variant="secondary"
													full
													disabled={uploading || t.beforeCount >= data.limits.maxPhotos}
													onclick={() => openCamera(t, 'before_cleaner')}
												>
													Tambah Foto Sebelum
												</Button>
											{/if}
										{:else}
											<Button href={`/petugas/verifikasi?id=${t.id}`} size="sm" full>
												Verifikasi Kebersihan
											</Button>
										{/if}
										{#if uploadError?.reportId === t.id}
											<p class="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
												{uploadError.message}
											</p>
										{/if}
									</div>
								</article>
							{/each}
						</div>
					{/if}
				</SectionCard>
			{/if}
		</div>

		<SectionCard
			title="Panduan Cepat"
			description="Aturan penting saat bertugas."
			icon={BookOpen}
			tone="amber"
			bodyClass="p-5 pt-3"
		>
			<div class="space-y-4 text-[13px] leading-relaxed">
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">1</div>
					<p class="text-[#52625b]">
						Ambil foto sebelum dan sesudah dari kamera aplikasi, maksimal
						<span class="font-semibold text-ink tabular-nums">{data.limits.photoRadiusM} m</span>
						dari titik laporan.
					</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">2</div>
					<p class="text-[#52625b]">
						<span class="font-semibold text-ink">Klaim dilepas otomatis</span>
						bila melewati batas waktu; laporan kembali ke antrean.
					</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">3</div>
					<p class="text-[#52625b]">
						Petugas yang membersihkan boleh memverifikasi laporannya sendiri,
						kecuali bila kamu pelapornya.
					</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">4</div>
					<p class="text-[#52625b]">
						Saat verifikasi, pastikan lokasi benar-benar bersih. Bila foto sesudah ditolak,
						<span class="font-semibold text-ink">poin pembersih dibatalkan</span>
						dan reputasinya turun.
					</p>
				</div>
			</div>
		</SectionCard>
	</div>
</div>

<ConfirmDialog
	open={claimConfirmOpen}
	title="Klaim laporan ini?"
	consequence="Kamu wajib mengunggah foto sebelum dan sesudah dari kamera aplikasi, lalu membersihkan lokasinya. Klaim dilepas otomatis bila melewati batas waktu."
	confirmLabel="Klaim Laporan"
	tone="primary"
	onconfirm={confirmClaim}
	onclose={() => (claimConfirmOpen = false)}
/>

{#if cameraTarget}
	<CameraCapture
		open={true}
		title={cameraTarget.stage === 'before_cleaner' ? 'Foto Sebelum Dibersihkan' : 'Foto Sesudah Dibersihkan'}
		hint={cameraTarget.stage === 'before_cleaner'
			? `Ambil foto kondisi sampah saat tiba di lokasi. Dari kamera aplikasi, maksimal ${data.limits.photoRadiusM} m dari titik laporan.`
			: `Ambil foto lokasi setelah dibersihkan. Dari kamera aplikasi, maksimal ${data.limits.photoRadiusM} m dari titik laporan.`}
		oncapture={onCameraCapture}
		onclose={closeCamera}
	/>
{/if}

<Lightbox bind:src={lightboxSrc} />
