<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const bracketLabel: Record<string, string> = {
		ringan: 'Ringan',
		sedang: 'Sedang',
		berat: 'Berat'
	};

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
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Tugas Saya</h1>
		<p class="mt-1 text-sm text-muted">Laporan yang kamu klaim sebagai pembersih/petugas lapangan.</p>
	</div>

	{#if form?.message}
		<div
			class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-rose-200 bg-rose-50 text-rose-700'}"
		>
			{form.message}
		</div>
	{/if}

	<div class="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
		<div class="space-y-5">
			<Card class="overflow-hidden">
				<div class="border-b border-line px-5 py-4">
					<h2 class="text-lg font-extrabold text-ink">Klaim Aktif</h2>
					<p class="mt-0.5 text-xs text-muted">Claim kedaluwarsa otomatis mengembalikan laporan ke daftar VALID.</p>
				</div>
				<div class="overflow-x-auto">
					<table class="min-w-full text-sm">
						<thead class="bg-surface text-left text-xs font-bold tracking-wide text-muted uppercase">
							<tr>
								<th class="px-5 py-3">Laporan</th>
								<th class="px-5 py-3">Status</th>
								<th class="px-5 py-3">Deadline</th>
								<th class="px-5 py-3">Aksi</th>
							</tr>
						</thead>
						<tbody>
							{#each data.tasks as t (t.id)}
								<tr class="border-t border-line align-top">
									<td class="px-5 py-3">
										<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/peta?id=${t.id}`}>
											#{t.id} · {t.title}
										</a>
										<div class="text-xs text-muted">{t.placeLabel ?? '-'}</div>
									</td>
									<td class="px-5 py-3"><StatusBadge status={t.status} /></td>
									<td class="px-5 py-3 text-xs">
										{#if t.status === 'claimed'}
											{#if t.claimedExpiresAt}
												<span class="font-semibold {t.claimRemainingMs != null && t.claimRemainingMs < 0 ? 'text-rose-600' : 'text-ink'}">
													{fmtRemaining(t.claimRemainingMs)}
												</span>
												<div class="text-muted">s.d. {fmtTime(t.claimedExpiresAt)}</div>
											{/if}
										{:else}
											<span class="font-semibold {t.verificationRemainingMs != null && t.verificationRemainingMs < 0 ? 'text-rose-600' : 'text-ink'}">
												{fmtRemaining(t.verificationRemainingMs)}
											</span>
											<div class="text-muted">s.d. {fmtTime(t.verificationDueAt)}</div>
										{/if}
									</td>
									<td class="px-5 py-3">
										{#if t.status === 'claimed'}
											<div class="space-y-1.5">
												<button
													type="button"
													disabled
													title="Menunggu modul kamera/upload (Fase 4)"
													class="inline-flex cursor-not-allowed items-center rounded-xl border border-line bg-surface px-3 py-2 text-xs font-bold whitespace-nowrap text-muted opacity-70"
												>
													Unggah before/after
												</button>
												<p class="max-w-[180px] text-[10px] leading-snug text-muted">
													Kamera in-app + validasi radius menyusul di Fase 4.
												</p>
											</div>
										{:else}
											<a
												href={`/petugas/verifikasi?id=${t.id}`}
												class="inline-flex items-center rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700"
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
				</div>
			</Card>

			<Card class="overflow-hidden">
				<div class="border-b border-line px-5 py-4">
					<h2 class="text-lg font-extrabold text-ink">Laporan Siap Diambil</h2>
					<p class="mt-0.5 text-xs text-muted">Status VALID, bukan laporanmu sendiri, bukan duplikat non-utama.</p>
				</div>
				<div class="overflow-x-auto">
					<table class="min-w-full text-sm">
						<thead class="bg-surface text-left text-xs font-bold tracking-wide text-muted uppercase">
							<tr>
								<th class="px-5 py-3">Laporan</th>
								<th class="px-5 py-3">Lokasi</th>
								<th class="px-5 py-3">Estimasi</th>
								<th class="px-5 py-3">Aksi</th>
							</tr>
						</thead>
						<tbody>
							{#each data.available as r (r.id)}
								<tr class="border-t border-line align-top">
									<td class="px-5 py-3">
										<div class="flex items-center gap-3">
											{#if r.thumbUrl}
												<img src={r.thumbUrl} alt="Foto laporan" class="h-11 w-11 rounded-xl border border-line object-cover" />
											{:else}
												<div class="flex h-11 w-11 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
											{/if}
											<div>
												<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/peta?id=${r.id}`}>#{r.id} · {r.title}</a>
												<div class="text-xs text-muted">Pelapor: {r.reporterName}</div>
											</div>
										</div>
									</td>
									<td class="px-5 py-3 text-xs text-muted">{r.placeLabel ?? '-'}</td>
									<td class="px-5 py-3 text-xs">
										{#if r.needsManualBracket}
											<Chip tone="amber">Bracket manual</Chip>
										{:else if r.bracketAi}
											<span class="font-semibold text-ink">{bracketLabel[r.bracketAi]}</span>
										{:else}
											<span class="text-muted">-</span>
										{/if}
									</td>
									<td class="px-5 py-3">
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
				</div>
			</Card>
		</div>

		<Card class="p-5">
			<h2 class="text-lg font-extrabold text-ink">Panduan Cepat</h2>
			<p class="mt-1 text-xs text-muted">Aturan penting saat bertugas (sesuai PRD).</p>
			<div class="mt-4 space-y-4 text-sm">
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
		</Card>
	</div>
</div>
