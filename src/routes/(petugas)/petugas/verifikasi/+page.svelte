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
		const label =
			h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}
</script>

<svelte:head>
	<title>Verifikasi Kebersihan — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
		<div>
			<h1 class="text-2xl font-extrabold text-ink">Verifikasi Kebersihan</h1>
			<p class="mt-1 text-sm text-muted">
				Tinjau laporan CLEANED / OVERDUE_VERIFICATION. Konfirmasi bracket final, lalu nyatakan bersih atau tolak bukti after.
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Chip tone="orange">{data.counts.total} menunggu</Chip>
			<Chip tone="rose">{data.counts.overdue} overdue</Chip>
			<Chip tone="amber">{data.counts.escalated} lewat deadline</Chip>
		</div>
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

	<div class="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
		<div class="space-y-4">
			{#if data.queue.length === 0}
				<EmptyState
					title="Tidak ada laporan menunggu verifikasi"
					description="Laporan yang sudah diunggah foto after-nya akan muncul di sini."
				/>
			{/if}

			<div class="grid gap-4 lg:grid-cols-2">
				{#each data.queue as item (item.id)}
					<Card class="overflow-hidden {data.detail?.report.id === item.id ? 'ring-2 ring-brand-400' : ''}">
						<div class="grid grid-cols-2 gap-px bg-line">
							<div class="relative bg-surface">
								{#if item.beforePhotos[0]}
									<img src={item.beforePhotos[0]} alt="Foto sebelum" class="h-36 w-full object-cover" />
								{:else}
									<div class="flex h-36 items-center justify-center text-[11px] text-muted">Tanpa foto before</div>
								{/if}
								<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-0.5 text-[10px] font-bold text-white">Before</span>
							</div>
							<div class="relative bg-surface">
								{#if item.afterPhotos[0]}
									<img src={item.afterPhotos[0]} alt="Foto sesudah" class="h-36 w-full object-cover" />
								{:else}
									<div class="flex h-36 items-center justify-center text-[11px] text-muted">Tanpa foto after</div>
								{/if}
								<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-0.5 text-[10px] font-bold text-white">After</span>
							</div>
						</div>
						<div class="space-y-2 p-4">
							<div class="flex flex-wrap items-start justify-between gap-1.5">
								<a class="min-w-0 flex-1 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/verifikasi?id=${item.id}`}>
									#{item.id} · {item.title}
								</a>
								<StatusBadge status={item.status} />
							</div>
							<p class="text-xs text-muted">{item.placeLabel ?? '-'} · Pembersih: {item.cleanerName ?? '-'}</p>
							<div class="flex flex-wrap items-center gap-2 text-[11px]">
								{#if item.needsManualBracket}
									<Chip tone="amber">Wajib bracket final</Chip>
								{:else if item.bracketCleaner || item.bracketAi}
									<Chip tone="neutral">Bracket: {bracketLabel[item.bracketCleaner ?? item.bracketAi ?? ''] ?? '-'}</Chip>
								{/if}
								{#if item.isOverdueStatus}
									<Chip tone="rose">Overdue ±{item.overdueHours} jam</Chip>
								{:else if item.escalated}
									<Chip tone="amber">Lewat deadline</Chip>
								{:else}
									<span class="font-semibold text-emerald-700">{fmtRemaining(item.remainingMs)}</span>
								{/if}
							</div>
							<div class="pt-1">
								<a
									href={`/petugas/verifikasi?id=${item.id}`}
									class="inline-flex items-center rounded-xl bg-brand-600 px-3 py-2 text-xs font-bold text-white hover:bg-brand-700"
								>
									Periksa & Verifikasi
								</a>
							</div>
						</div>
					</Card>
				{/each}
			</div>
		</div>

		<div>
			{#if data.detail}
				{@const detail = data.detail}
				{@const report = detail.report}
				{@const item = data.detailItem}
				<Card class="p-5">
					<div class="flex items-start justify-between gap-3">
						<div class="min-w-0">
							<p class="text-xs font-bold text-muted uppercase">#{report.id}</p>
							<h2 class="mt-1 text-lg leading-tight font-extrabold break-words text-ink">{report.title}</h2>
							<p class="mt-1 text-xs text-muted">
								Pembersih: {detail.claimedByUser?.name ?? '-'} · {report.placeLabel ?? '-'}
							</p>
						</div>
						<a href="/petugas/verifikasi" class="shrink-0 rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-muted hover:bg-surface">
							Tutup
						</a>
					</div>

					<div class="mt-3 flex flex-wrap items-center gap-2">
						<StatusBadge status={report.status} autoVerified={report.autoVerified} />
						{#if item?.isOverdueStatus}
							<Chip tone="rose">Overdue ±{item.overdueHours} jam</Chip>
						{:else if item?.escalated}
							<Chip tone="amber">Lewat deadline</Chip>
						{:else if item}
							<Chip tone="brand">{fmtRemaining(item.remainingMs)}</Chip>
						{/if}
						{#if report.needsManualBracket}
							<Chip tone="amber">Butuh bracket manual</Chip>
						{/if}
					</div>

					{#if report.reporterId === data.user.id}
						<p class="mt-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
							Kamu pelapor laporan ini — tidak boleh memverifikasi.
						</p>
					{:else if detail.claimedByUser?.id === data.user.id}
						<p class="mt-2 rounded-xl bg-brand-50 px-3 py-2 text-xs font-semibold text-brand-800">
							Kamu pembersih laporan ini — self-verify petugas diizinkan. Poin pembersih & verifikator tetap tercatat terpisah.
						</p>
					{/if}

					<p class="mt-3 text-sm text-[#52625b]">{report.description ?? 'Tanpa deskripsi.'}</p>

					<div class="mt-4 grid grid-cols-2 gap-3 text-xs">
						<div class="rounded-xl border border-line bg-surface p-2">
							<p class="font-bold text-ink">Cleaned</p>
							<p class="mt-0.5 text-muted">{fmtTime(report.cleanedAt)}</p>
						</div>
						<div class="rounded-xl border border-line bg-surface p-2">
							<p class="font-bold text-ink">Deadline verifikasi</p>
							<p class="mt-0.5 text-muted">{fmtTime(detail.verificationDueAt)}</p>
						</div>
					</div>

					{#if report.bracketAi || report.bracketCleaner || report.needsManualBracket}
						<div class="mt-3 rounded-xl border border-line bg-surface p-3 text-xs text-muted">
							Estimasi pelapor:
							<span class="font-semibold text-ink">
								{report.bracketAi ? bracketLabel[report.bracketAi] : 'tidak tersedia'}
							</span>
							· Kandidat pembersih:
							<span class="font-semibold text-ink">
								{report.bracketCleaner ? bracketLabel[report.bracketCleaner] : 'perlu manual'}
							</span>
						</div>
					{/if}

					<!-- Foto before/after -->
					<div class="mt-4 space-y-3">
						{#if detail.photos.beforeCleaner.length > 0}
							<div>
								<p class="mb-1.5 text-xs font-bold text-[#52625b]">Before (pembersih)</p>
								<div class="grid grid-cols-3 gap-2">
									{#each detail.photos.beforeCleaner as p (p.id)}
										{#if p.url}
											<img src={p.url} alt="Foto before pembersih" class="aspect-square w-full rounded-xl border border-line object-cover" />
										{/if}
									{/each}
								</div>
							</div>
						{/if}
						{#if detail.photos.after.length > 0}
							<div>
								<p class="mb-1.5 text-xs font-bold text-[#52625b]">After</p>
								<div class="grid grid-cols-3 gap-2">
									{#each detail.photos.after as p (p.id)}
										{#if p.url}
											<img src={p.url} alt="Foto after" class="aspect-square w-full rounded-xl border border-line object-cover" />
										{/if}
									{/each}
								</div>
							</div>
						{/if}
					</div>

					{#if report.status === 'cleaned' || report.status === 'overdue_verification'}
						<form method="POST" action="?/verify" class="mt-5 space-y-3 rounded-2xl border border-line p-4">
							<input type="hidden" name="reportId" value={report.id} />
							<label class="block text-xs font-semibold text-[#52625b]">
								Bracket final (dikonfirmasi verifikator)
								<select name="bracketFinal" required class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
									{#if !report.bracketCleaner && !report.bracketAi}
										<option value="">Pilih bracket…</option>
									{/if}
									<option value="ringan" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'ringan'}>Ringan</option>
									<option value="sedang" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'sedang'}>Sedang</option>
									<option value="berat" selected={(item?.bracketCleaner ?? item?.bracketAi) === 'berat'}>Berat</option>
								</select>
							</label>
							{#if report.needsManualBracket}
								<p class="text-[11px] font-semibold text-amber-700">
									AI gagal mengestimasi bracket pembersih — bracket final wajib dipilih manual.
								</p>
							{/if}
							<label class="block text-xs font-semibold text-[#52625b]">
								Catatan verifikator (opsional)
								<textarea name="note" rows="2" class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm" placeholder="Mis. sudah dicek, area bersih…"></textarea>
							</label>
							<div class="grid gap-2 sm:grid-cols-2">
								<button
									type="submit"
									name="result"
									value="clean"
									class="inline-flex items-center justify-center rounded-2xl bg-brand-600 px-4 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700"
								>
									VERIFIED_CLEAN
								</button>
								<button
									type="submit"
									name="result"
									value="rejected_after"
									class="inline-flex items-center justify-center rounded-2xl border border-rose-200 bg-white px-4 py-3 text-sm font-bold text-rose-600 hover:bg-rose-50"
								>
									REJECTED_AFTER
								</button>
							</div>
							<p class="text-[11px] text-muted">
								`VERIFIED_CLEAN` mencairkan semua poin pending. `REJECTED_AFTER` mengembalikan laporan ke VALID
								dan membatalkan poin pembersih.
							</p>
						</form>
					{:else}
						<p class="mt-4 rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
							Laporan sudah berstatus <span class="font-bold text-ink">{report.status}</span> — tidak ada aksi verifikasi.
						</p>
					{/if}

					{#if detail.verifications.length > 0}
						<div class="mt-4">
							<p class="text-xs font-bold text-[#52625b]">Riwayat verifikasi</p>
							<ul class="mt-2 space-y-2">
								{#each detail.verifications as v (v.id)}
									<li class="rounded-xl bg-surface px-3 py-2 text-xs">
										<span class="font-semibold text-ink">{v.result}</span>
										{v.bracketFinal ? ` · ${bracketLabel[v.bracketFinal]}` : ''} · {v.verifierName} · {fmtTime(v.createdAt)}
										{#if v.note}<div class="text-muted">“{v.note}”</div>{/if}
									</li>
								{/each}
							</ul>
						</div>
					{/if}
				</Card>
			{:else}
				<Card class="p-6">
					<h3 class="text-lg font-extrabold text-ink">Detail verifikasi</h3>
					<p class="mt-1 text-sm text-muted">Pilih salah satu kartu laporan untuk memeriksa foto before/after dan mengambil keputusan.</p>
				</Card>
			{/if}
		</div>
	</div>
</div>
