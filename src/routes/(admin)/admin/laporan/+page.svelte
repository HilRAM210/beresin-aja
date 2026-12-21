<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Manajemen Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Manajemen Laporan</h1>
		<p class="mt-1 text-sm text-muted">Filter, audit detail, override status/relasi, dan takedown foto. Perubahan sensitif tercatat di audit log.</p>
	</div>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<Card class="p-5">
		<form method="GET" class="grid gap-3 md:grid-cols-4">
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Cari</span>
				<input name="q" value={data.filters.q} placeholder="Judul/lokasi/pelapor" class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Status</span>
				<select name="status" class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm">
					<option value="">Semua status</option>
					{#each data.statuses as s}
						<option value={s} selected={data.filters.status === s}>{s}</option>
					{/each}
				</select>
			</label>
			<label class="block">
				<span class="text-xs font-semibold text-[#52625b]">Flag</span>
				<select name="flag" class="mt-1.5 w-full rounded-2xl border border-line bg-white px-3 py-3 text-sm">
					<option value="">Semua</option>
					<option value="auto" selected={data.filters.flag === 'auto'}>Auto-verified</option>
					<option value="manual" selected={data.filters.flag === 'manual'}>Butuh bracket manual</option>
				</select>
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Filter</Button>
				<a href="/admin/laporan" class="inline-flex items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-surface">Reset</a>
			</div>
		</form>
	</Card>

	<div class="grid gap-5 xl:grid-cols-[1.45fr_1fr]">
		<Card class="overflow-hidden">
			<div class="overflow-x-auto">
				<table class="min-w-full text-sm">
					<thead class="bg-surface text-left text-xs font-bold uppercase tracking-wide text-muted">
						<tr>
							<th class="px-4 py-3">Laporan</th>
							<th class="px-4 py-3">Status</th>
							<th class="px-4 py-3">Flag</th>
							<th class="px-4 py-3">Relasi</th>
						</tr>
					</thead>
					<tbody>
						{#each data.rows as r (r.id)}
							<tr class="border-t border-line align-top {data.detail?.report?.id === r.id ? 'bg-brand-50/40' : ''}">
								<td class="px-4 py-3">
									<a class="font-semibold text-ink hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} - {r.title}</a>
									<div class="text-xs text-muted">{r.reporterName} · {r.placeLabel ?? '-'}</div>
									<div class="text-[11px] text-muted">{new Date(r.createdAt).toLocaleString('id-ID')}</div>
								</td>
								<td class="px-4 py-3"><span class="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">{r.status}</span></td>
								<td class="px-4 py-3 text-xs">
									{#if r.autoVerified}<div class="font-semibold text-violet-700">auto-verified</div>{/if}
									{#if r.needsManualBracket}<div class="font-semibold text-amber-700">needs manual bracket</div>{/if}
									{#if !r.autoVerified && !r.needsManualBracket}<span class="text-muted">-</span>{/if}
								</td>
								<td class="px-4 py-3 text-xs text-muted">{r.relationType ? `${r.relationType} -> #${r.relatedReportId ?? r.duplicateOfId ?? '-'}` : '-'}</td>
							</tr>
						{:else}
							<tr><td colspan="4" class="p-4"><EmptyState title="Tidak ada laporan" description="Coba ubah filter." /></td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>

		<Card class="p-5">
			<h2 class="text-lg font-extrabold text-ink">Detail & tindakan admin</h2>
			{#if data.detail}
				{@const r = data.detail.report}
				<div class="mt-3 space-y-4">
					<div class="rounded-2xl bg-surface p-4 text-sm">
						<div class="font-bold text-ink">#{r.id} - {r.title}</div>
						<div class="text-muted">{data.detail.reporterName} · {r.placeLabel ?? '-'}</div>
						<div class="mt-1 text-xs text-muted">Status: <span class="font-semibold text-ink">{r.status}</span> · autoVerified: {String(r.autoVerified)} · needsManualBracket: {String(r.needsManualBracket)}</div>
						{#if r.description}<p class="mt-2 text-xs text-muted">{r.description}</p>{/if}
					</div>

					<form method="POST" action="?/overrideStatus" class="space-y-2 rounded-2xl border border-line p-4">
						<input type="hidden" name="reportId" value={r.id} />
						<div class="text-sm font-bold text-ink">Override status (alasan wajib)</div>
						<div class="grid grid-cols-2 gap-2">
							<select name="status" class="rounded-xl border border-line px-3 py-2 text-sm">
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
							<select name="relationType" class="rounded-xl border border-line px-3 py-2 text-sm">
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
									<div>
										<div class="font-semibold text-ink">#{p.id} · {p.stage}</div>
										<div class="text-muted">{p.r2Key}</div>
										<div class="text-muted">hidden: {String(p.isHidden)} · {new Date(p.createdAt).toLocaleString('id-ID')}</div>
									</div>
									<form method="POST" action="?/takedownPhoto" class="flex items-center gap-2">
										<input type="hidden" name="photoId" value={p.id} />
										<input type="hidden" name="reportId" value={r.id} />
										<input name="reason" required placeholder="Alasan" class="w-28 rounded-lg border border-line px-2 py-1.5" />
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
							<div class="space-y-2 max-h-40 overflow-auto">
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
							<div class="space-y-2 max-h-40 overflow-auto">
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
				<p class="mt-3 text-sm text-muted">Pilih laporan untuk melihat detail.</p>
			{/if}
		</Card>
	</div>
</div>
