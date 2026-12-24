<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { BookOpen, ClipboardList, Inbox } from '@lucide/svelte';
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

	<div class="grid items-start gap-5 xl:grid-cols-[1.45fr_1fr]">
		<div class="space-y-5">
			<SectionCard
				title="Klaim Aktif"
				description="Claim kedaluwarsa otomatis mengembalikan laporan ke daftar VALID."
				icon={ClipboardList}
				tone="brand"
				bodyClass="px-0 pt-2 pb-0"
			>
				<TableShell bare>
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
										<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/peta?id=${t.id}`}>
											#{t.id} · {t.title}
										</a>
										<div class="text-xs text-muted">{t.placeLabel ?? '-'}</div>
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
				<TableShell bare>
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
			<div class="space-y-4 text-sm">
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
