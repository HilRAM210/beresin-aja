<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import CameraCapture from '#lib/components/user/CameraCapture.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { getClientPosition } from '#lib/utils/geo';
	import { BookOpen, Camera, ClipboardList, Inbox } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const bracketLabel: Record<string, string> = {
		ringan: 'Ringan',
		sedang: 'Sedang',
		berat: 'Berat'
	};

	type CameraStage = 'before_cleaner' | 'after';
	let cameraTarget = $state<{ reportId: number; title: string; stage: CameraStage } | null>(null);
	let uploading = $state(false);
	let uploadError = $state<string | null>(null);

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
			// GPS saat foto diambil = lokasi in-app (validasi radius server)
			const pos = await getClientPosition();
			const fd = new FormData();
			fd.set('stage', target.stage);
			fd.set('fromCamera', 'true');
			fd.append('photos', blob, `${target.stage}.jpg`);
			fd.set('photoGps', JSON.stringify([{ lat: pos.lat, lng: pos.lng }]));
			const res = await fetch(`/api/reports/${target.reportId}/photos`, { method: 'POST', body: fd });
			const body = await res.json().catch(() => ({}));
			if (res.status === 413) {
				throw new Error('Ukuran foto terlalu besar untuk server. Coba foto lain atau naikkan BODY_SIZE_LIMIT.');
			}
			if (!res.ok) throw new Error(body.message ?? 'Gagal mengunggah foto.');
			toast.show(
				target.stage === 'after'
					? 'Foto after terunggah. Laporan siap diverifikasi (self-verify).'
					: 'Foto before pembersih terunggah. Silakan bersihkan lokasi lalu ambil foto after.'
			);
			await invalidateAll();
		} catch (err) {
			uploadError = err instanceof Error ? err.message : 'Gagal mengunggah foto.';
			toast.show(uploadError);
		} finally {
			uploading = false;
		}
	}

	function fmtTime(date: Date | string | null | undefined): string {
		if (!date) return '-';
		return new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
	}

	function fmtRemaining(ms: number | null): string {
		if (ms == null) return '-';
		const abs = Math.abs(ms);
		const totalMinutes = Math.floor(abs / 60000);
		const h = Math.floor(totalMinutes / 60);
		const m = totalMinutes % 60;
		const label = h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}
</script>

<svelte:head>
	<title>Tugas Saya — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title="Tugas Saya"
		subtitle="Laporan yang kamu klaim sebagai pembersih/petugas lapangan."
	/>

	{#if form?.message}
		<div
			class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-rose-200 bg-rose-50 text-rose-700'}"
		>
			{form.message}
		</div>
	{/if}

	{#if uploadError}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{uploadError}
		</div>
	{/if}

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_340px]">
		<div class="min-w-0 space-y-5">
			<SectionCard
				title="Klaim Aktif"
				description="Ambil foto before/after lewat kamera in-app di lokasi. Claim kedaluwarsa otomatis kembali ke daftar VALID."
				icon={ClipboardList}
				tone="brand"
				bodyClass="px-0 pt-2 pb-0"
			>
				<TableShell bare stickyFirst>
					<table>
						<thead>
							<tr>
								<th>Laporan</th>
								<th>Status</th>
								<th>Deadline</th>
								<th>Aksi</th>
							</tr>
						</thead>
						<tbody>
							{#each data.tasks as t (t.id)}
								<tr>
									<td>
										<div class="flex items-start gap-3">
											{#if t.beforePhotos[0]?.url || t.afterPhotos[0]?.url}
												<div class="flex shrink-0 -space-x-2">
													{#if t.beforePhotos[0]?.url}
														<img src={t.beforePhotos[0].url} alt="Foto before" title="Foto before" class="h-10 w-10 rounded-lg border-2 border-white object-cover shadow-card" />
													{/if}
													{#if t.afterPhotos[0]?.url}
														<img src={t.afterPhotos[0].url} alt="Foto after" title="Foto after" class="h-10 w-10 rounded-lg border-2 border-white object-cover shadow-card" />
													{/if}
												</div>
											{/if}
											<div class="min-w-0">
												<a class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/peta?id=${t.id}`} title={t.title}>
													#{t.id} · {t.title}
												</a>
												<div class="text-xs text-muted">{t.placeLabel ?? '-'}</div>
												{#if t.status === 'claimed'}
													<div class="mt-1.5 flex flex-wrap items-center gap-1.5">
														{#if t.beforeCount > 0}
															<Chip tone="brand">Before ✓ {t.beforeCount}</Chip>
														{:else}
															<Chip tone="amber">Before belum</Chip>
														{/if}
														{#if t.afterCount > 0}
															<Chip tone="emerald">After ✓ {t.afterCount}</Chip>
														{:else}
															<Chip tone="neutral">After belum</Chip>
														{/if}
													</div>
												{/if}
											</div>
										</div>
									</td>
									<td><StatusBadge status={t.status} /></td>
									<td class="text-xs">
										{#if t.status === 'claimed'}
											{#if t.claimedExpiresAt}
												<span class="font-semibold tabular-nums {t.claimRemainingMs != null && t.claimRemainingMs < 0 ? 'text-rose-600' : 'text-ink'}">
													{fmtRemaining(t.claimRemainingMs)}
												</span>
												<div class="text-muted tabular-nums">s.d. {fmtTime(t.claimedExpiresAt)}</div>
											{/if}
										{:else}
											<span class="font-semibold tabular-nums {t.verificationRemainingMs != null && t.verificationRemainingMs < 0 ? 'text-rose-600' : 'text-ink'}">
												{fmtRemaining(t.verificationRemainingMs)}
											</span>
											<div class="text-muted tabular-nums">s.d. {fmtTime(t.verificationDueAt)}</div>
										{/if}
									</td>
									<td>
										{#if t.status === 'claimed'}
											{#if t.beforeCount === 0}
												<div class="space-y-1">
													<Button
														type="button"
														size="sm"
														disabled={uploading}
														onclick={() => openCamera(t, 'before_cleaner')}
													>
														<Camera size={14} /> {uploading ? 'Mengunggah…' : 'Ambil Foto Before'}
													</Button>
													<p class="max-w-[170px] text-[10px] leading-snug text-muted">
														Kamera in-app saat tiba di lokasi (≤ {data.limits.photoRadiusM} m).
													</p>
												</div>
											{:else if t.afterCount === 0}
												<div class="space-y-1.5">
													<Button
														type="button"
														size="sm"
														disabled={uploading}
														onclick={() => openCamera(t, 'after')}
													>
														<Camera size={14} /> {uploading ? 'Mengunggah…' : 'Ambil Foto After'}
													</Button>
													<Button
														type="button"
														size="sm"
														variant="secondary"
														disabled={uploading || t.beforeCount >= data.limits.maxPhotos}
														onclick={() => openCamera(t, 'before_cleaner')}
													>
														Tambah Before
													</Button>
													<p class="max-w-[170px] text-[10px] leading-snug text-muted">
														After di lokasi yang sama (≤ {data.limits.photoRadiusM} m).
													</p>
												</div>
											{:else}
												<a
													href={`/petugas/verifikasi?id=${t.id}`}
													class="inline-flex items-center rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold whitespace-nowrap text-white hover:bg-brand-700"
												>
													Verifikasi / self-verify
												</a>
											{/if}
										{:else}
											<a
												href={`/petugas/verifikasi?id=${t.id}`}
												class="inline-flex items-center rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold whitespace-nowrap text-white hover:bg-brand-700"
											>
												Verifikasi / self-verify
											</a>
										{/if}
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="4" class="p-4">
										<EmptyState title="Belum ada tugas aktif" description="Ambil laporan berstatus VALID di daftar sebelah." />
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</TableShell>
			</SectionCard>

			<SectionCard
				title="Laporan Siap Diambil"
				description="Status VALID, bukan laporanmu sendiri, bukan duplikat non-utama."
				icon={Inbox}
				tone="sky"
				bodyClass="px-0 pt-2 pb-0"
			>
				<TableShell bare stickyFirst>
					<table>
						<thead>
							<tr>
								<th>Laporan</th>
								<th>Lokasi</th>
								<th>Estimasi</th>
								<th>Aksi</th>
							</tr>
						</thead>
						<tbody>
							{#each data.available as r (r.id)}
								<tr>
									<td>
										<div class="flex items-center gap-3">
											{#if r.thumbUrl}
												<img src={r.thumbUrl} alt="Foto laporan" class="h-11 w-11 shrink-0 rounded-xl border border-line object-cover" />
											{:else}
												<div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
											{/if}
											<div class="min-w-0">
												<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/peta?id=${r.id}`}>#{r.id} · {r.title}</a>
												<div class="text-xs text-muted">Pelapor: {r.reporterName}</div>
											</div>
										</div>
									</td>
									<td class="text-xs text-muted">{r.placeLabel ?? '-'}</td>
									<td class="text-xs">
										{#if r.needsManualBracket}
											<Chip tone="amber">Bracket manual</Chip>
										{:else if r.bracketAi}
											<span class="font-semibold text-ink">{bracketLabel[r.bracketAi]}</span>
										{:else}
											<span class="text-muted">-</span>
										{/if}
									</td>
									<td>
										<form method="POST" action="?/claim">
											<input type="hidden" name="reportId" value={r.id} />
											<Button type="submit" size="sm">Klaim</Button>
										</form>
									</td>
								</tr>
							{:else}
								<tr>
									<td colspan="4" class="p-4">
										<EmptyState title="Tidak ada laporan siap diambil" description="Laporan baru muncul setelah ditriage VALID oleh petugas." />
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</TableShell>
			</SectionCard>
		</div>

		<SectionCard
			title="Panduan Cepat"
			description="Aturan penting saat bertugas (sesuai PRD)."
			icon={BookOpen}
			tone="amber"
			bodyClass="p-5 pt-3"
		>
			<div class="space-y-4 text-[13px] leading-relaxed">
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">1</div>
					<p class="text-[#52625b]"><span class="font-semibold text-ink">Triage</span>: tandai VALID agar bisa diklaim, atau INVALID jika laporan palsu/tidak relevan (hanya petugas yang boleh).</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">2</div>
					<p class="text-[#52625b]"><span class="font-semibold text-ink">Before/after</span> wajib dari kamera in-app, dalam radius 100 m dari titik laporan, dengan timestamp server.</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">3</div>
					<p class="text-[#52625b]"><span class="font-semibold text-ink">Verifikasi</span>: pastikan lokasi benar-benar bersih. Jika bukti after tidak meyakinkan, tolak agar laporan kembali VALID.</p>
				</div>
				<div class="flex gap-3">
					<div class="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">4</div>
					<p class="text-[#52625b]">
						<span class="font-semibold text-ink">Segregation</span>:
						<span class="font-semibold text-ink">petugas yang membersihkan boleh memverifikasi laporannya sendiri</span>;
						tetap dilarang bila ia pelapor. User biasa tetap dilarang self-verify.
					</p>
				</div>
			</div>
		</SectionCard>
	</div>
</div>

{#if cameraTarget}
	<CameraCapture
		open={true}
		title={cameraTarget.stage === 'before_cleaner' ? 'Foto Before Pembersih' : 'Foto After'}
		hint={cameraTarget.stage === 'before_cleaner'
			? `Ambil foto kondisi sampah saat tiba di lokasi (#${cameraTarget.reportId}). Wajib kamera in-app & GPS ≤ ${data.limits.photoRadiusM} m dari titik laporan.`
			: `Ambil foto lokasi setelah dibersihkan (#${cameraTarget.reportId}). Wajib kamera in-app & ≤ ${data.limits.photoRadiusM} m dari titik laporan.`}
		oncapture={onCameraCapture}
		onclose={closeCamera}
	/>
{/if}
