<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const INVALID_REASONS = [
		'Foto tidak relevan',
		'Lokasi tidak sesuai',
		'Duplikat laporan lain',
		'Bukan sampah liar',
		'Lainnya'
	];

	function fmtTime(date: Date | string | null | undefined): string {
		if (!date) return '-';
		return new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
	}

	function fmtRemaining(ms: number): string {
		const abs = Math.abs(ms);
		const totalMinutes = Math.floor(abs / 60000);
		const h = Math.floor(totalMinutes / 60);
		const m = totalMinutes % 60;
		const label =
			h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}

	const bracketLabel: Record<string, string> = {
		ringan: 'Ringan',
		sedang: 'Sedang',
		berat: 'Berat'
	};
</script>

<svelte:head>
	<title>Triage Laporan — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
		<div>
			<h1 class="text-2xl font-extrabold text-ink">Triage Laporan</h1>
			<p class="mt-1 text-sm text-muted">
				Periksa laporan REPORTED, tetapkan VALID atau INVALID. Hanya petugas yang boleh menandai INVALID.
			</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Chip tone="amber">{data.counts.all} perlu triage</Chip>
			<Chip tone="rose">{data.counts.urgent} lewat SLA</Chip>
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

	<Card class="p-5">
		<form method="GET" class="grid gap-3 md:grid-cols-4">
			<label class="block md:col-span-2">
				<span class="text-xs font-semibold text-[#52625b]">Cari</span>
				<input
					name="q"
					value={data.filters.q}
					placeholder="ID / judul / lokasi / pelapor"
					class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm"
				/>
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Antrian</span>
				<select
					name="filter"
					class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm"
				>
					<option value="all" selected={data.filters.filter === 'all'}>Semua antrian</option>
					<option value="urgent" selected={data.filters.filter === 'urgent'}>SLA terlewat</option>
					<option value="normal" selected={data.filters.filter === 'normal'}>Dalam SLA</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<a
					href="/petugas/triage"
					class="inline-flex items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-surface"
				>
					Reset
				</a>
			</div>
		</form>
	</Card>

	<div class="grid gap-5 xl:grid-cols-[1.35fr_1fr]">
		<Card class="overflow-hidden">
			<div class="overflow-x-auto">
				<table class="min-w-full text-sm">
					<thead class="bg-surface text-left text-xs font-bold tracking-wide text-muted uppercase">
						<tr>
							<th class="px-4 py-3">Laporan</th>
							<th class="px-4 py-3">Lokasi</th>
							<th class="px-4 py-3">Pelapor</th>
							<th class="px-4 py-3">AI</th>
							<th class="px-4 py-3">SLA</th>
							<th class="px-4 py-3">Aksi</th>
						</tr>
					</thead>
					<tbody>
						{#each data.rows as r (r.id)}
							<tr class="border-t border-line align-top {data.detail?.report.id === r.id ? 'bg-brand-50/40' : ''}">
								<td class="px-4 py-3">
									<div class="flex items-center gap-3">
										{#if r.thumbUrl}
											<img src={r.thumbUrl} alt="Foto laporan" class="h-12 w-12 rounded-xl border border-line object-cover" />
										{:else}
											<div class="flex h-12 w-12 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
										{/if}
										<div>
											<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`}>
												#{r.id} · {r.title}
											</a>
											<div class="text-[11px] text-muted">{fmtTime(r.createdAt)}</div>
										</div>
									</div>
								</td>
								<td class="px-4 py-3 text-xs text-muted">{r.placeLabel ?? '-'}</td>
								<td class="px-4 py-3 text-xs">{r.reporterName}</td>
								<td class="px-4 py-3 text-xs">
									{#if r.needsManualBracket}
										<span class="font-semibold text-amber-700">Butuh bracket manual</span>
									{:else if r.bracketAi}
										<div class="font-semibold text-ink">{bracketLabel[r.bracketAi]}</div>
										{#if r.confidence != null}
											<div class="text-muted">{Math.round(r.confidence * 100)}%</div>
										{/if}
									{:else}
										<span class="text-muted">-</span>
									{/if}
								</td>
								<td class="px-4 py-3 text-xs">
									{#if r.slaOverdue}
										<span class="font-bold text-rose-600">Lewat SLA</span>
									{:else}
										<span class="font-semibold text-emerald-700">{fmtRemaining(r.remainingMs)}</span>
									{/if}
								</td>
								<td class="px-4 py-3">
									<a
										href={`/petugas/triage?id=${r.id}`}
										class="inline-flex items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-ink hover:bg-surface"
									>
										Periksa
									</a>
								</td>
							</tr>
						{:else}
							<tr>
								<td colspan="6" class="p-4">
									<EmptyState title="Tidak ada laporan menunggu triage" description="Coba ubah filter pencarian." />
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>

		<div>
			{#if data.detail}
				{@const detail = data.detail}
				{@const report = detail.report}
				<Card class="p-5">
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-xs font-bold text-muted uppercase">#{report.id}</p>
							<h2 class="mt-1 text-lg leading-tight font-extrabold text-ink">{report.title}</h2>
							<p class="mt-1 text-xs text-muted">
								{detail.reporterName} · {report.placeLabel ?? '-'}
							</p>
						</div>
						<a href="/petugas/triage" class="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-muted hover:bg-surface">
							Tutup
						</a>
					</div>

					<div class="mt-3 flex flex-wrap items-center gap-2">
						<StatusBadge status={report.status} />
						{#if report.needsManualBracket}
							<Chip tone="amber">Butuh bracket manual</Chip>
						{/if}
						{#if report.relationType}
							<Chip tone="sky">{report.relationType} → #{report.duplicateOfId ?? report.relatedReportId}</Chip>
						{/if}
					</div>

					{#if detail.relatedTitle}
						<p class="mt-2 rounded-xl bg-surface px-3 py-2 text-xs text-muted">
							Terkait laporan: <span class="font-semibold text-ink">{detail.relatedTitle}</span>
						</p>
					{/if}

					<p class="mt-3 text-sm text-[#52625b]">{report.description ?? 'Tanpa deskripsi.'}</p>

					<!-- Lokasi & EXIF cross-check -->
					<div class="mt-4 rounded-2xl border border-line bg-surface p-3 text-xs">
						<p class="font-bold text-ink">Lokasi & radius</p>
						<p class="mt-1 text-muted">
							GPS laporan: {report.lat.toFixed(5)}, {report.lng.toFixed(5)} ({report.placeLabel ?? '-'})
						</p>
						{#each detail.photos.beforeReporter as p (p.id)}
							{#if p.exifDistanceM != null}
								<p class="mt-1 text-muted">
									EXIF foto sebelum: selisih ±{p.exifDistanceM} m dari titik laporan
								</p>
							{/if}
						{/each}
					</div>

					<!-- Foto -->
					<div class="mt-4 space-y-3">
						{#if detail.photos.beforeReporter.length > 0}
							<div>
								<p class="mb-1.5 text-xs font-bold text-[#52625b]">Foto pelapor (before)</p>
								<div class="grid grid-cols-3 gap-2">
									{#each detail.photos.beforeReporter as p (p.id)}
										{#if p.url}
											<img src={p.url} alt="Foto pelapor" class="aspect-square w-full rounded-xl border border-line object-cover" />
										{:else}
											<div class="flex aspect-square items-center justify-center rounded-xl border border-dashed border-line bg-surface text-[10px] text-muted">no image</div>
										{/if}
									{/each}
								</div>
							</div>
						{/if}
					</div>

					{#if report.status === 'reported'}
						<!-- Isi bracket manual bila AI gagal -->
						{#if report.needsManualBracket}
							<form method="POST" action="?/setBracket" class="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3">
								<input type="hidden" name="reportId" value={report.id} />
								<p class="text-xs font-bold text-amber-800">Bracket manual (AI gagal)</p>
								<div class="mt-2 flex items-end gap-2">
									<label class="flex-1 text-xs font-semibold text-amber-900">
										Pilih bracket
										<select name="bracketManual" required class="mt-1 w-full rounded-xl border border-amber-200 bg-white px-3 py-2 text-sm text-ink">
											<option value="">Pilih…</option>
											<option value="ringan">Ringan</option>
											<option value="sedang">Sedang</option>
											<option value="berat">Berat</option>
										</select>
									</label>
									<Button type="submit" size="sm" variant="secondary">Simpan</Button>
								</div>
								<p class="mt-1 text-[11px] text-amber-800/80">Nilai ini hanya estimasi awal, bukan penentu poin.</p>
							</form>
						{/if}

						<div class="mt-4 space-y-3">
							<form method="POST" action="?/valid">
								<input type="hidden" name="reportId" value={report.id} />
								{#if report.needsManualBracket}
									<label class="mb-2 block text-xs font-semibold text-[#52625b]">
										Bracket manual (opsional, bisa diisi sekaligus)
										<select name="bracketManual" class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
											<option value="">Tetap butuh bracket manual</option>
											<option value="ringan">Ringan</option>
											<option value="sedang">Sedang</option>
											<option value="berat">Berat</option>
										</select>
									</label>
								{/if}
								<Button type="submit" full>VALID — buka untuk di-claim</Button>
							</form>

							<form method="POST" action="?/invalid" class="rounded-2xl border border-rose-200 bg-rose-50/50 p-3">
								<input type="hidden" name="reportId" value={report.id} />
								<p class="text-xs font-bold text-rose-700">Tandai INVALID</p>
								<label class="mt-2 block text-xs font-semibold text-[#52625b]">
									Alasan
									<select name="reason" required class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm">
										<option value="">Pilih alasan…</option>
										{#each INVALID_REASONS as reason}
											<option value={reason}>{reason}</option>
										{/each}
									</select>
								</label>
								<label class="mt-2 block text-xs font-semibold text-[#52625b]">
									Catatan (opsional)
									<textarea name="note" rows="2" class="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm" placeholder="Detail singkat…"></textarea>
								</label>
								<div class="mt-2">
									<Button type="submit" variant="danger" size="sm" full>Tandai INVALID</Button>
								</div>
								<p class="mt-1 text-[11px] text-rose-700/80">Poin pelapor dibatalkan & reputasi pelapor turun.</p>
							</form>
						</div>
					{:else}
						<p class="mt-4 rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
							Laporan sudah berstatus <span class="font-bold text-ink">{report.status}</span> — buka halaman
							{#if report.status === 'valid'}
								<a class="font-bold text-brand-700" href="/petugas/tugas">Tugas Saya</a> untuk claim.
							{:else if report.status === 'cleaned' || report.status === 'overdue_verification'}
								<a class="font-bold text-brand-700" href={`/petugas/verifikasi?id=${report.id}`}>Verifikasi</a>.
							{:else}
								tidak ada aksi lanjutan di triage.
							{/if}
						</p>
					{/if}
				</Card>
			{:else}
				<Card class="p-6">
					<h3 class="text-lg font-extrabold text-ink">Detail laporan</h3>
					<p class="mt-1 text-sm text-muted">Pilih salah satu laporan di tabel untuk melihat foto, EXIF, dan aksi triage.</p>
				</Card>
			{/if}
		</div>
	</div>
</div>
