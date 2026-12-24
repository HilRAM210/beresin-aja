<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import { FileText } from '@lucide/svelte';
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
	<PageHeader
		eyebrow="Petugas"
		title="Triage Laporan"
		subtitle="Periksa laporan REPORTED, tetapkan VALID atau INVALID. Hanya petugas yang boleh menandai INVALID."
	>
		{#snippet actions()}
			<Chip tone="amber">{data.counts.all} perlu triage</Chip>
			<Chip tone="rose">{data.counts.urgent} lewat SLA</Chip>
		{/snippet}
	</PageHeader>

	{#if form?.message}
		<div
			class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-rose-200 bg-rose-50 text-rose-700'}"
		>
			{form.message}
		</div>
	{/if}

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field" style="min-width: 240px; flex: 2 1 0">
				<span>Cari</span>
				<input name="q" value={data.filters.q} placeholder="ID / judul / lokasi / pelapor" />
			</label>
			<label class="filter-field">
				<span>Antrian</span>
				<select name="filter">
					<option value="all" selected={data.filters.filter === 'all'}>Semua antrian</option>
					<option value="urgent" selected={data.filters.filter === 'urgent'}>SLA terlewat</option>
					<option value="normal" selected={data.filters.filter === 'normal'}>Dalam SLA</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<Button href="/petugas/triage" variant="secondary" size="sm">Reset</Button>
			</div>
		</form>
	</FilterBar>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell class="hidden min-w-0 md:block">
			<table>
				<thead>
					<tr>
						<th>Laporan</th>
						<th>AI</th>
						<th>SLA</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class={data.detail?.report.id === r.id ? 'bg-brand-50/40' : ''}>
							<td>
								<div class="flex items-center gap-3">
									{#if r.thumbUrl}
										<img src={r.thumbUrl} alt="Foto laporan" class="h-12 w-12 shrink-0 rounded-xl border border-line object-cover" />
									{:else}
										<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
									{/if}
									<div class="min-w-0">
										<a class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`} title={r.title}>
											#{r.id} · {r.title}
										</a>
										<div class="mt-0.5 truncate text-[11px] text-muted">
											{r.reporterName} · {r.placeLabel ?? '-'}
										</div>
										<div class="text-[11px] text-muted tabular-nums">{fmtTime(r.createdAt)}</div>
									</div>
								</div>
							</td>
							<td class="text-xs">
								{#if r.needsManualBracket}
									<Chip tone="amber">Butuh bracket manual</Chip>
								{:else if r.bracketAi}
									<div class="font-semibold text-ink">{bracketLabel[r.bracketAi]}</div>
									{#if r.confidence != null}
										<div class="text-muted tabular-nums">{Math.round(r.confidence * 100)}%</div>
									{/if}
								{:else}
									<span class="text-muted">-</span>
								{/if}
							</td>
							<td class="text-xs whitespace-nowrap">
								{#if r.slaOverdue}
									<span class="font-bold text-rose-600">Lewat SLA</span>
								{:else}
									<span class="font-semibold text-emerald-700 tabular-nums">{fmtRemaining(r.remainingMs)}</span>
								{/if}
							</td>
							<td>
								<Button href={`/petugas/triage?id=${r.id}`} variant="secondary" size="sm">Periksa</Button>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="4" class="p-4">
								<EmptyState title="Tidak ada laporan menunggu triage" description="Coba ubah filter pencarian." />
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		<!-- Mobile: card list (tanpa scroll horizontal) -->
		<div class="space-y-3 md:hidden">
			{#each data.rows as r (r.id)}
				<div class="rounded-2xl border bg-white p-4 shadow-card {data.detail?.report.id === r.id ? 'border-brand-300 ring-1 ring-brand-200' : 'border-line'}">
					<div class="flex items-start gap-3">
						{#if r.thumbUrl}
							<img src={r.thumbUrl} alt="Foto laporan" class="h-14 w-14 shrink-0 rounded-xl border border-line object-cover" />
						{:else}
							<div class="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
						{/if}
						<div class="min-w-0 flex-1">
							<a class="line-clamp-2 font-semibold break-words text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`} title={r.title}>
								#{r.id} · {r.title}
							</a>
							<p class="mt-0.5 truncate text-xs text-muted">{r.reporterName} · {r.placeLabel ?? '-'}</p>
							<p class="text-[11px] text-muted tabular-nums">{fmtTime(r.createdAt)}</p>
						</div>
					</div>
					<div class="mt-3 flex flex-wrap items-center gap-2 text-xs">
						{#if r.needsManualBracket}
							<Chip tone="amber">Butuh bracket manual</Chip>
						{:else if r.bracketAi}
							<Chip tone="neutral">{bracketLabel[r.bracketAi]}{r.confidence != null ? ` · ${Math.round(r.confidence * 100)}%` : ''}</Chip>
						{:else}
							<span class="text-muted">AI: -</span>
						{/if}
						{#if r.slaOverdue}
							<Chip tone="rose">Lewat SLA</Chip>
						{:else}
							<Chip tone="brand">{fmtRemaining(r.remainingMs)}</Chip>
						{/if}
					</div>
					<div class="mt-3 flex justify-end">
						<Button href={`/petugas/triage?id=${r.id}`} variant="secondary" size="sm">Periksa</Button>
					</div>
				</div>
			{:else}
				<EmptyState title="Tidak ada laporan menunggu triage" description="Coba ubah filter pencarian." />
			{/each}
		</div>

		<SectionCard
			title="Detail Laporan"
			description="Periksa bukti dan ambil keputusan triage."
			icon={FileText}
			tone="brand"
			bodyClass="p-5 pt-3"
			class={data.detail ? 'order-first min-w-0 2xl:order-none' : 'hidden min-w-0 2xl:block'}
		>
			{#snippet action()}
				{#if data.detail}
					<Button href="/petugas/triage" variant="secondary" size="sm">Tutup</Button>
				{/if}
			{/snippet}

			{#if data.detail}
				{@const detail = data.detail}
				{@const report = detail.report}
				<h2 class="line-clamp-2 text-base leading-snug font-extrabold break-words text-ink" title={report.title}>#{report.id} · {report.title}</h2>
				<p class="mt-1 text-xs text-muted">
					{detail.reporterName} · {report.placeLabel ?? '-'}
				</p>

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
			{:else}
				<p class="py-4 text-sm text-muted">Pilih salah satu laporan di tabel untuk melihat foto, EXIF, dan aksi triage.</p>
			{/if}
		</SectionCard>
	</div>
</div>
