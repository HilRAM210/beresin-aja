<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Pengguna - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div>
		<h1 class="text-2xl font-extrabold text-ink">Pengguna</h1>
		<p class="mt-1 text-sm text-muted">Pantau reputasi, poin, dan status akun. Blokir berlaku seketika.</p>
	</div>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<Card class="p-5">
		<form method="GET" class="flex flex-wrap items-end gap-3">
			<label class="block min-w-[260px] flex-1">
				<span class="text-xs font-semibold text-[#52625b]">Cari nama/email</span>
				<input name="q" value={data.q} placeholder="Cari pengguna..." class="mt-1.5 w-full rounded-2xl border border-line px-3 py-3 text-sm" />
			</label>
			<Button type="submit" size="sm">Cari</Button>
			<a href="/admin/pengguna" class="inline-flex items-center rounded-xl border border-line px-3 py-2 text-xs font-bold text-muted hover:bg-surface">Reset</a>
		</form>
	</Card>

	<div class="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
		<Card class="overflow-hidden">
			<div class="overflow-x-auto">
				<table class="min-w-full text-sm">
					<thead class="bg-surface text-left text-xs font-bold uppercase tracking-wide text-muted">
						<tr>
							<th class="px-4 py-3">Pengguna</th>
							<th class="px-4 py-3">Reputasi</th>
							<th class="px-4 py-3">Laporan</th>
							<th class="px-4 py-3">Poin</th>
							<th class="px-4 py-3">Status</th>
							<th class="px-4 py-3">Aksi</th>
						</tr>
					</thead>
					<tbody>
						{#each data.users as u (u.id)}
							<tr class="border-t border-line align-top {data.detailId === u.id ? 'bg-brand-50/40' : ''}">
								<td class="px-4 py-3">
									<a class="font-semibold text-ink hover:text-brand-700" href={`/admin/pengguna?id=${u.id}${data.q ? `&q=${encodeURIComponent(data.q)}` : ''}`}>{u.name}</a>
									<div class="text-xs text-muted">{u.email}</div>
									<div class="text-[11px] text-muted">Role: {u.role}</div>
								</td>
								<td class="px-4 py-3 font-semibold text-ink">{u.reputation}</td>
								<td class="px-4 py-3">{u.reportCount}</td>
								<td class="px-4 py-3 text-xs">
									<div><span class="font-semibold text-ink">{u.points.available}</span> available</div>
									<div class="text-muted"><span class="font-semibold">{u.points.pending}</span> pending</div>
								</td>
								<td class="px-4 py-3">
									<span class="rounded-full px-2.5 py-1 text-[11px] font-bold {u.isBlocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
										{u.isBlocked ? 'Diblokir' : 'Aktif'}
									</span>
								</td>
								<td class="px-4 py-3">
									<form method="POST" action="?/toggleBlock" class="space-y-2">
										<input type="hidden" name="id" value={u.id} />
										<input name="reason" placeholder="Alasan (wajib)" class="w-40 rounded-xl border border-line px-2 py-2 text-xs" required />
										<button type="submit" class="rounded-xl border px-3 py-2 text-xs font-bold {u.isBlocked ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-rose-200 text-rose-700 hover:bg-rose-50'}">
											{u.isBlocked ? 'Buka blokir' : 'Blokir'}
										</button>
									</form>
								</td>
							</tr>
						{:else}
							<tr><td colspan="6" class="p-4"><EmptyState title="Tidak ada pengguna" description="Coba ubah pencarian." /></td></tr>
						{/each}
					</tbody>
				</table>
			</div>
		</Card>

		<Card class="p-5">
			<h2 class="text-lg font-extrabold text-ink">Detail pengguna</h2>
			{#if data.detail}
				<div class="mt-3 space-y-4">
					<div class="rounded-2xl bg-surface p-4">
						<div class="font-bold text-ink">{data.detail.user.name}</div>
						<div class="text-sm text-muted">{data.detail.user.email}</div>
						<div class="mt-2 text-xs text-muted">Role: {data.detail.user.role} · Reputasi: <span class="font-semibold text-ink">{data.detail.user.reputation}</span></div>
					</div>

					<form method="POST" action="?/adjustReputation" class="rounded-2xl border border-line p-4 space-y-3">
						<input type="hidden" name="id" value={data.detail.user.id} />
						<div class="text-sm font-bold text-ink">Penyesuaian reputasi manual</div>
						<div class="grid grid-cols-2 gap-2">
							<label class="block">
								<span class="text-xs font-semibold text-[#52625b]">Delta (+/-)</span>
								<input name="delta" type="number" required class="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm" placeholder="mis. -5" />
							</label>
							<label class="block">
								<span class="text-xs font-semibold text-[#52625b]">Alasan</span>
								<input name="reason" required class="mt-1.5 w-full rounded-xl border border-line px-3 py-2 text-sm" placeholder="Alasan audit" />
							</label>
						</div>
						<Button type="submit" size="sm" variant="warn">Terapkan penyesuaian</Button>
					</form>

					<div>
						<div class="mb-2 text-sm font-bold text-ink">Riwayat laporan</div>
						<div class="space-y-2 max-h-44 overflow-auto">
							{#each data.detail.reports as r}
								<div class="rounded-xl border border-line px-3 py-2 text-xs">
									<div class="font-semibold text-ink">#{r.id} - {r.title}</div>
									<div class="text-muted">{r.status} · {new Date(r.createdAt).toLocaleDateString('id-ID')}</div>
								</div>
							{:else}
								<p class="text-xs text-muted">Belum ada laporan.</p>
							{/each}
						</div>
					</div>

					<div>
						<div class="mb-2 text-sm font-bold text-ink">Ledger poin (terbaru)</div>
						<div class="space-y-2 max-h-44 overflow-auto">
							{#each data.detail.ledger as l}
								<div class="rounded-xl border border-line px-3 py-2 text-xs">
									<div class="flex justify-between gap-2"><span class="font-semibold text-ink">{l.role}</span><span class="font-bold {l.points >= 0 ? 'text-emerald-700' : 'text-rose-700'}">{l.points > 0 ? '+' : ''}{l.points}</span></div>
									<div class="text-muted">{l.state} · {l.reason ?? '-'} {l.reportId ? `· laporan #${l.reportId}` : ''}</div>
								</div>
							{:else}
								<p class="text-xs text-muted">Belum ada ledger.</p>
							{/each}
						</div>
					</div>

					<div>
						<div class="mb-2 text-sm font-bold text-ink">Verifikasi & redemption</div>
						<div class="text-xs text-muted">Verifikasi: {data.detail.verifications.length} · Redemption: {data.detail.redemptions.length}</div>
					</div>
				</div>
			{:else}
				<p class="mt-3 text-sm text-muted">Pilih pengguna untuk melihat detail.</p>
			{/if}
		</Card>
	</div>
</div>
