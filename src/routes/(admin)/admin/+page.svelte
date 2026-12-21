<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const statusLabels: Record<string, string> = {
		reported: 'Dilaporkan', valid: 'Valid', claimed: 'Di-claim', cleaned: 'Dibersihkan',
		overdue_verification: 'Overdue verifikasi', verified_clean: 'Terverifikasi bersih',
		rejected_after: 'Ditolak setelah bersih', invalid: 'Invalid', expired: 'Kedaluwarsa'
	};
	const statusColors: Record<string, string> = {
		reported: '#f59e0b', valid: '#3b82f6', claimed: '#8b5cf6', cleaned: '#f97316',
		overdue_verification: '#ef4444', verified_clean: '#10b981', rejected_after: '#fb7185', invalid: '#dc2626', expired: '#94a3b8'
	};
	const statusOrder = ['reported','valid','claimed','cleaned','overdue_verification','verified_clean','rejected_after','invalid','expired'];

	const maxTrend = $derived(Math.max(1, ...data.trend.map((t) => t.total)));
	const totalStatus = $derived(statusOrder.reduce((a, s) => a + (data.statusMap[s] ?? 0), 0) || 1);
	const today = $derived(new Date().toISOString().slice(0, 10));
	const todayIn = $derived(data.trend.find((t) => t.day === today)?.total ?? 0);
	const activePoints = $derived((data.statusMap['reported'] ?? 0) + (data.statusMap['valid'] ?? 0) + (data.statusMap['claimed'] ?? 0) + (data.statusMap['cleaned'] ?? 0) + (data.statusMap['overdue_verification'] ?? 0));
</script>

<svelte:head>
	<title>Dashboard Admin - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">Valid terverifikasi &le; 48 jam</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold text-ink">{data.kpi.pctVerifiedWithin48}%</span><span class="mb-1 text-xs text-muted">target &ge; 70%</span></div>
			<div class="mt-2 text-xs text-muted">Dari {data.kpi.verifiedWithSlaCount} laporan verified yang punya timestamp triage.</div>
		</Card>
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">Laporan invalid (buruh lolos triage)</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold text-ink">{data.kpi.pctInvalid}%</span><span class="mb-1 text-xs text-muted">target &lt; 5%</span></div>
			<div class="mt-2 text-xs text-muted">Proporsi invalid dari laporan yang sudah masuk proses triage.</div>
		</Card>
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">Poin cair tanpa VERIFIED_CLEAN</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold {data.kpi.pointsWithoutVerifiedClean === 0 ? 'text-emerald-700' : 'text-rose-700'}">{data.kpi.pointsWithoutVerifiedClean}</span><span class="mb-1 text-xs text-muted">target 0</span></div>
			<div class="mt-2 text-xs text-muted">Harus 0 (poin hanya cair saat verified_clean / aturan auto-verify).</div>
		</Card>
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">CLEANED menggantung</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold {data.kpi.hangingCleaned === 0 ? 'text-emerald-700' : 'text-rose-700'}">{data.kpi.hangingCleaned}</span><span class="mb-1 text-xs text-muted">target 0</span></div>
			<div class="mt-2 text-xs text-muted">&gt; (overdue + auto-verify window). Perlu job/verifikasi.</div>
		</Card>
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">Proporsi auto-verified</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold text-ink">{data.kpi.autoProp}%</span><span class="mb-1 text-xs text-muted">dipantau</span></div>
			<div class="mt-2 text-xs text-muted">{data.kpi.autoVerifiedCount} dari {data.kpi.verifiedCleanCount} laporan verified_clean.</div>
		</Card>
		<Card class="p-5">
			<div class="text-xs font-bold uppercase tracking-wide text-muted">Voucher double-redeem</div>
			<div class="mt-2 flex items-end gap-2"><span class="text-3xl font-extrabold text-emerald-700">{data.kpi.voucherDoubleRedeem}%</span><span class="mb-1 text-xs text-muted">target 0</span></div>
			<div class="mt-2 text-xs text-muted">Dijaga constraint unik redemption. Kode tertukar: {data.kpi.redeemedCodes}.</div>
		</Card>
	</div>

	<div class="grid items-start gap-5 xl:grid-cols-3">
		<!-- Kolom kiri -->
		<div class="space-y-5 xl:col-span-2">
			<!-- Wilayah Operasional (posisi & ukuran map sama seperti referensi HTML) -->
			<Card class="p-6">
				<div class="mb-5 flex items-start justify-between gap-4">
					<div>
						<div class="flex items-center gap-2">
							<h3 class="text-xl font-extrabold text-ink">Wilayah Operasional</h3>
							<span class="inline-flex rounded-full bg-emerald-100 px-2.5 py-1 text-[10px] font-extrabold text-emerald-800">MVP</span>
						</div>
						<p class="mt-1 text-sm text-muted">Pantauan sebaran laporan di area pilot Provinsi Banten.</p>
					</div>
					<div class="hidden items-center gap-2 rounded-xl border border-[#e6eeea] bg-surface px-3 py-2 text-xs font-semibold text-muted sm:flex">
						<span class="h-2 w-2 rounded-full bg-emerald-500"></span>
						Monitoring aktif
					</div>
				</div>

				<div class="relative min-h-[380px] overflow-hidden rounded-2xl border border-[#e6eeea] bg-[#eef6f2] lg:min-h-[460px]">
					<div style="position:absolute;inset:0;background:
						radial-gradient(circle at 20% 25%, #dff1e6 0 8%, transparent 9%),
						radial-gradient(circle at 75% 65%, #d7ece0 0 10%, transparent 11%),
						linear-gradient(90deg,#e4efea 1px,transparent 1px),
						linear-gradient(#e4efea 1px,transparent 1px),
						linear-gradient(180deg,#f1f8f5,#e7f1ec); background-size:auto,auto,36px 36px,36px 36px,auto;"></div>
					<!-- roads -->
					<div style="position:absolute;left:6%;top:28%;width:42%;height:14px;background:#fff;border:1px solid #dbe7e1;border-radius:999px;transform:rotate(-12deg);opacity:.95;"></div>
					<div style="position:absolute;left:38%;top:52%;width:40%;height:14px;background:#fff;border:1px solid #dbe7e1;border-radius:999px;transform:rotate(18deg);opacity:.95;"></div>
					<div style="position:absolute;left:56%;top:20%;width:18%;height:12px;background:#fff;border:1px solid #dbe7e1;border-radius:999px;transform:rotate(72deg);opacity:.95;"></div>
					<!-- area boundary -->
					<div style="position:absolute;left:16%;top:14%;width:62%;height:68%;background:rgba(22,138,77,.08);border:2px solid rgba(22,138,77,.35);border-radius:42% 58% 55% 45% / 45% 40% 60% 55%;"></div>
					<!-- points -->
					<div style="position:absolute;left:30%;top:42%;width:14px;height:14px;background:#f59e0b;border:3px solid #fff;border-radius:999px;box-shadow:0 6px 10px rgba(20,35,27,.15);"></div>
					<div style="position:absolute;left:43%;top:48%;width:14px;height:14px;background:#168a4d;border:3px solid #fff;border-radius:999px;box-shadow:0 0 0 8px rgba(22,138,77,.12);"></div>
					<div style="position:absolute;left:56%;top:36%;width:14px;height:14px;background:#f59e0b;border:3px solid #fff;border-radius:999px;box-shadow:0 6px 10px rgba(20,35,27,.15);"></div>
					<div style="position:absolute;left:36%;top:62%;width:14px;height:14px;background:#3b82f6;border:3px solid #fff;border-radius:999px;box-shadow:0 6px 10px rgba(20,35,27,.15);"></div>
					<div style="position:absolute;left:64%;top:58%;width:14px;height:14px;background:#f87171;border:3px solid #fff;border-radius:999px;box-shadow:0 6px 10px rgba(20,35,27,.15);"></div>
					<div style="position:absolute;left:50%;top:30%;width:14px;height:14px;background:#8b5cf6;border:3px solid #fff;border-radius:999px;box-shadow:0 6px 10px rgba(20,35,27,.15);"></div>
					<div style="position:absolute;left:24%;top:56%;width:10px;height:10px;background:#22a861;border:2px solid #fff;border-radius:999px;"></div>
					<div style="position:absolute;left:70%;top:44%;width:10px;height:10px;background:#22a861;border:2px solid #fff;border-radius:999px;"></div>
					<div style="position:absolute;left:60%;top:70%;width:10px;height:10px;background:#22a861;border:2px solid #fff;border-radius:999px;"></div>

					<div class="absolute left-4 top-4 rounded-xl border border-white bg-white/92 px-3 py-2 shadow-card backdrop-blur">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Peta sebaran</p>
						<p class="mt-0.5 text-xs font-semibold text-ink">Laporan aktif & selesai</p>
					</div>
					<div class="absolute bottom-4 left-4 rounded-xl border border-white bg-white/92 px-3 py-2 text-[11px] font-semibold text-[#52625b] shadow-card backdrop-blur">Cakupan: Provinsi Banten</div>
					<div class="absolute right-4 bottom-4 flex items-center gap-3 rounded-xl border border-white bg-white/92 px-3 py-2 text-[11px] font-semibold text-[#52625b] shadow-card backdrop-blur">
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Baru</span>
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Aktif</span>
						<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-emerald-500"></span>Selesai</span>
					</div>
				</div>

				<div class="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
					<div class="rounded-2xl border border-[#e6eeea] bg-surface p-4">
						<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Cakupan</p>
						<p class="mt-1 text-sm font-extrabold text-ink">Provinsi Banten</p>
					</div>
					<div class="rounded-2xl border border-[#e6eeea] bg-surface p-4">
						<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Titik aktif</p>
						<p class="mt-1 text-sm font-extrabold text-ink">{activePoints} lokasi</p>
					</div>
					<div class="rounded-2xl border border-[#e6eeea] bg-surface p-4">
						<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Laporan hari ini</p>
						<p class="mt-1 text-sm font-extrabold text-ink">{todayIn} laporan</p>
					</div>
					<div class="rounded-2xl border border-[#e6eeea] bg-surface p-4">
						<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Selesai hari ini</p>
						<p class="mt-1 text-sm font-extrabold text-brand-700">{data.kpi.verifiedCleanCount} total verified</p>
					</div>
				</div>
			</Card>

			<!-- Tren Laporan -->
			<Card class="p-5">
				<h2 class="text-lg font-extrabold text-ink">Tren Laporan (7 hari)</h2>
				<p class="mb-4 text-sm text-muted">Jumlah laporan masuk per hari.</p>
				{#if data.trend.length === 0}
					<EmptyState title="Belum ada data tren" description="Laporan baru akan muncul di sini." />
				{:else}
					<div class="flex h-56 items-end gap-3">
						{#each data.trend as t}
							<div class="flex flex-1 flex-col items-center gap-2">
								<div class="text-xs font-semibold text-muted">{t.total}</div>
								<div class="w-full rounded-t-xl bg-brand-500/80" style={`height:${Math.max(6, (t.total / maxTrend) * 180)}px`}></div>
								<div class="text-[11px] text-muted">{t.day.slice(5)}</div>
							</div>
						{/each}
					</div>
				{/if}
			</Card>

			<Card class="p-5">
				<div class="mb-3 flex items-center justify-between">
					<h2 class="text-lg font-extrabold text-ink">Laporan Terbaru</h2>
					<a href="/admin/laporan" class="text-sm font-bold text-brand-700 hover:underline">Lihat semua</a>
				</div>
				<div class="space-y-3">
					{#each data.latest as r}
						<a href={`/admin/laporan?id=${r.id}`} class="block rounded-2xl border border-line px-4 py-3 hover:bg-surface">
							<div class="flex items-center justify-between gap-3">
								<div>
									<div class="font-semibold text-ink">#{r.id} - {r.title}</div>
									<div class="text-xs text-muted">{r.reporterName} · {r.placeLabel ?? '-'} · {new Date(r.createdAt).toLocaleString('id-ID')}</div>
								</div>
								<span class="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-700">{r.status}</span>
							</div>
						</a>
					{:else}
						<EmptyState title="Belum ada laporan" description="Laporan masuk akan tampil di sini." />
					{/each}
				</div>
			</Card>
		</div>

		<div class="space-y-5">
			<Card class="p-5">
				<h2 class="text-lg font-extrabold text-ink">Komposisi Status</h2>
				<p class="mb-4 text-sm text-muted">Distribusi 9 status laporan.</p>
				<div class="space-y-2">
					{#each statusOrder as s}
						{@const n = data.statusMap[s] ?? 0}
						<div>
							<div class="mb-1 flex justify-between text-xs"><span class="font-semibold text-ink">{statusLabels[s]}</span><span class="text-muted">{n}</span></div>
							<div class="h-2.5 rounded-full bg-slate-100">
								<div class="h-2.5 rounded-full" style={`width:${(n / totalStatus) * 100}%; background:${statusColors[s]}`}></div>
							</div>
						</div>
					{/each}
				</div>
			</Card>

			<Card class="p-5">
				<h2 class="text-lg font-extrabold text-ink">Perlu Perhatian</h2>
				<div class="mt-3 space-y-4 text-sm">
					<div>
						<div class="mb-1 font-bold text-ink">Lewat SLA triage ({data.attention.overdueTriage.length})</div>
						{#each data.attention.overdueTriage as r}
							<a class="block text-xs text-muted hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} {r.title}</a>
						{:else}<p class="text-xs text-muted">Tidak ada.</p>{/each}
					</div>
					<div>
						<div class="mb-1 font-bold text-ink">Overdue verifikasi ({data.attention.overdueVerification.length})</div>
						{#each data.attention.overdueVerification as r}
							<a class="block text-xs text-muted hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} {r.title}</a>
						{:else}<p class="text-xs text-muted">Tidak ada.</p>{/each}
					</div>
					<div>
						<div class="mb-1 font-bold text-ink">Auto-verified belum disampling ({data.attention.autoNotSampled.length})</div>
						{#each data.attention.autoNotSampled as r}
							<a class="block text-xs text-muted hover:text-brand-700" href={`/admin/sampling`}>#{r.id} {r.title}</a>
						{:else}<p class="text-xs text-muted">Tidak ada.</p>{/each}
					</div>
					<div>
						<div class="mb-1 font-bold text-ink">Butuh bracket manual ({data.attention.needsManual.length})</div>
						{#each data.attention.needsManual as r}
							<a class="block text-xs text-muted hover:text-brand-700" href={`/admin/laporan?id=${r.id}`}>#{r.id} {r.title}</a>
						{:else}<p class="text-xs text-muted">Tidak ada.</p>{/each}
					</div>
				</div>
			</Card>
		</div>
	</div>
</div>
