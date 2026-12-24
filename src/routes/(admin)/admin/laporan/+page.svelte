<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { FileText } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Manajemen Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Manajemen Laporan"
		subtitle="Filter, audit detail, override status/relasi, dan takedown foto. Perubahan sensitif tercatat di audit log."
	/>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field">
				<span>Cari</span>
				<input name="q" value={data.filters.q} placeholder="Judul / lokasi / pelapor" />
			</label>
			<label class="filter-field">
				<span>Status</span>
				<select name="status">
					<option value="">Semua status</option>
					{#each data.statuses as s}
						<option value={s} selected={data.filters.status === s}>{s}</option>
					{/each}
				</select>
			</label>
			<label class="filter-field">
				<span>Flag</span>
				<select name="flag">
					<option value="">Semua</option>
					<option value="auto" selected={data.filters.flag === 'auto'}>Auto-verified</option>
					<option value="manual" selected={data.filters.flag === 'manual'}>Butuh bracket manual</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<Button href="/admin/laporan" size="sm" variant="secondary">Reset</Button>
			</div>
		</form>
	</FilterBar>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell stickyFirst class="min-w-0">
			<table>
				<thead>
					<tr>
						<th>Laporan</th>
						<th>Status</th>
						<th>Flag</th>
						<th>Relasi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.rows as r (r.id)}
						<tr class={data.detail?.report?.id === r.id ? 'bg-brand-50/40' : ''}>
							<td>
								<a class="font-semibold text-ink hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} · {r.title}</a>
								<div class="text-xs text-muted">{r.reporterName} · {r.placeLabel ?? '-'}</div>
								<div class="text-[11px] text-muted tabular-nums">{new Date(r.createdAt).toLocaleString('id-ID')}</div>
							</td>
							<td><StatusBadge status={r.status} autoVerified={r.autoVerified} /></td>
							<td class="text-xs">
								{#if r.autoVerified}<div class="mb-1"><Chip tone="sky">auto-verified</Chip></div>{/if}
								{#if r.needsManualBracket}<Chip tone="amber">Butuh bracket manual</Chip>{/if}
								{#if !r.autoVerified && !r.needsManualBracket}<span class="text-muted">-</span>{/if}
							</td>
							<td class="text-xs text-muted">
								{r.relationType ? `${r.relationType} → #${r.relatedReportId ?? r.duplicateOfId ?? '-'}` : '-'}
							</td>
						</tr>
					{:else}
						<tr><td colspan="4" class="p-4"><EmptyState title="Tidak ada laporan" description="Coba ubah filter." /></td></tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		<SectionCard
			title="Detail & Tindakan Admin"
			description="Audit dan koreksi operasional laporan terpilih."
			icon={FileText}
			tone="brand"
			bodyClass="p-5 pt-3"
			class={data.detail ? 'order-first min-w-0 2xl:order-none' : 'hidden min-w-0 2xl:block'}
		>
			{#if data.detail}
				{@const r = data.detail.report}
				<div class="space-y-4">
					<div class="rounded-2xl bg-surface p-4 text-sm">
						<div class="font-bold text-ink">#{r.id} · {r.title}</div>
						<div class="text-muted">{data.detail.reporterName} · {r.placeLabel ?? '-'}</div>
						<div class="mt-2 flex flex-wrap items-center gap-2">
							<StatusBadge status={r.status} autoVerified={r.autoVerified} />
							{#if r.needsManualBracket}<Chip tone="amber">Butuh bracket manual</Chip>{/if}
						</div>
						{#if r.description}<p class="mt-2 text-xs text-muted">{r.description}</p>{/if}
					</div>

					<form method="POST" action="?/overrideStatus" class="space-y-2 rounded-2xl border border-line p-4">
						<input type="hidden" name="reportId" value={r.id} />
						<div class="text-sm font-bold text-ink">Override status (alasan wajib)</div>
						<div class="grid grid-cols-2 gap-2">
							<select name="status" class="rounded-xl border border-line bg-white px-3 py-2 text-sm">
								{#each data.statuses as s}<option value={s} selected={s === r.status}>{s}</option>{/each}
							</select>
							<input name="reason" required placeholder="Alasan audit" class="rounded-xl border border-line px-3 py-2 text-sm" />
						</div>
						<p class="text-[11px] text-muted">Gunakan untuk koreksi operasional. Transisi bermakna (mis. invalid) tetap menimbulkan efek terkait.</p>
						<Button type="submit" size="sm" variant="warn">Simpan status</Button>
					</form>

					<form method="POST" action="?/overrideRelation" class="space-y-2 rounded-2xl border border-line p-4">
						<input type="hidden" name="reportId" value={r.id} />
						<div class="text-sm font-bold text-ink">Override relasi duplicate/recurrence</div>
						<div class="grid grid-cols-2 gap-2">
							<select name="relationType" class="rounded-xl border border-line bg-white px-3 py-2 text-sm">
								<option value="" selected={!r.relationType}>Tidak ada relasi</option>
								<option value="duplicate" selected={r.relationType === 'duplicate'}>duplicate</option>
								<option value="recurrence" selected={r.relationType === 'recurrence'}>recurrence</option>
							</select>
							<input name="relatedReportId" type="number" value={r.relatedReportId ?? r.duplicateOfId ?? ''} placeholder="ID laporan terkait" class="rounded-xl border border-line px-3 py-2 text-sm" />
						</div>
						<input name="reason" required placeholder="Alasan audit" class="w-full rounded-xl border border-line px-3 py-2 text-sm" />
						<p class="text-[11px] text-amber-700">Konsekuensi: jika ditandai duplicate ke laporan utama, poin pending pelapor laporan ini akan di-revoke (non-utama).</p>
						<Button type="submit" size="sm" variant="secondary">Simpan relasi</Button>
					</form>

					<div>
						<div class="mb-2 text-sm font-bold text-ink">Foto laporan (takedown privasi)</div>
						<div class="space-y-2">
							{#each data.detail.photos as p}
								<div class="flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 text-xs">
									<div class="min-w-0">
										<div class="font-semibold text-ink">#{p.id} · {p.stage}</div>
										<div class="truncate text-muted">{p.r2Key}</div>
										<div class="text-muted">hidden: {String(p.isHidden)} · {new Date(p.createdAt).toLocaleString('id-ID')}</div>
									</div>
									<form method="POST" action="?/takedownPhoto" class="flex shrink-0 items-center gap-2">
										<input type="hidden" name="photoId" value={p.id} />
										<input type="hidden" name="reportId" value={r.id} />
										<input name="reason" required placeholder="Alasan" class="w-24 rounded-lg border border-line px-2 py-1.5" />
										<button type="submit" class="rounded-lg border px-2 py-1.5 font-bold {p.isHidden ? 'border-emerald-200 text-emerald-700' : 'border-rose-200 text-rose-700'}">{p.isHidden ? 'Pulihkan' : 'Takedown'}</button>
									</form>
								</div>
							{:else}
								<p class="text-xs text-muted">Belum ada foto.</p>
							{/each}
						</div>
					</div>

					<div class="grid gap-3 md:grid-cols-2">
						<div>
							<div class="mb-2 text-sm font-bold text-ink">Verifikasi</div>
							<div class="max-h-40 space-y-2 overflow-auto">
								{#each data.detail.verifications as v}
									<div class="rounded-xl border border-line px-3 py-2 text-xs">
										<div class="font-semibold text-ink">{v.result} {v.autoVerified ? '(auto)' : ''}</div>
										<div class="text-muted">{v.verifierName} · bracket: {v.bracketFinal ?? '-'} · {new Date(v.createdAt).toLocaleString('id-ID')}</div>
									</div>
								{:else}
									<p class="text-xs text-muted">Belum ada verifikasi.</p>
								{/each}
							</div>
						</div>
						<div>
							<div class="mb-2 text-sm font-bold text-ink">Ledger poin</div>
							<div class="max-h-40 space-y-2 overflow-auto">
								{#each data.detail.ledger as l}
									<div class="rounded-xl border border-line px-3 py-2 text-xs">
										<div class="font-semibold text-ink">{l.userName} · {l.role} · {l.state}</div>
										<div class="text-muted">{l.points > 0 ? '+' : ''}{l.points} · {l.reason ?? '-'}</div>
									</div>
								{:else}
									<p class="text-xs text-muted">Belum ada ledger.</p>
								{/each}
							</div>
						</div>
					</div>
				</div>
			{:else}
				<p class="py-4 text-sm text-muted">Pilih laporan untuk melihat detail.</p>
			{/if}
		</SectionCard>
	</div>
</div>
