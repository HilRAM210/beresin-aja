<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import StatBreakdownCard from '#lib/components/ui/StatBreakdownCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import AppChart from '#lib/components/chart/AppChart.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import {
		AlertTriangle,
		ArrowRight,
		CheckCircle2,
		ClipboardCheck,
		Clock,
		Coins,
		FileText,
		Gift,
		Hourglass,
		MapPin,
		Maximize2
	} from '@lucide/svelte';
	import {
		BRAND_CHART,
		STATUS_CHART_COLORS,
		STATUS_MAP_COLORS
	} from '#lib/components/chart/chart-colors';
	import { toneClasses, type Tone } from '#lib/components/ui/tones';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const statusOrder = [
		'reported',
		'valid',
		'claimed',
		'cleaned',
		'overdue_verification',
		'verified_clean',
		'rejected_after',
		'invalid',
		'expired'
	];
	const statusLabels: Record<string, string> = {
		reported: 'Dilaporkan',
		valid: 'Valid',
		claimed: 'Di-claim',
		cleaned: 'Menunggu verifikasi',
		overdue_verification: 'Overdue verifikasi',
		verified_clean: 'Terverifikasi bersih',
		rejected_after: 'Ditolak setelah bersih',
		invalid: 'Invalid',
		expired: 'Kedaluwarsa'
	};

	const kpi = $derived(data.kpi);
	const ok48 = $derived(kpi.pctVerifiedWithin48 >= 70);
	const okInvalid = $derived(kpi.pctInvalid < 5);
	const okPoints = $derived(kpi.pointsWithoutVerifiedClean === 0);
	const okHanging = $derived(kpi.hangingCleaned === 0);

	const statusRows = $derived(
		statusOrder.map((s) => ({
			status: s,
			label: statusLabels[s] ?? s,
			count: data.statusMap[s] ?? 0,
			color: STATUS_CHART_COLORS[s] ?? '#94a3b8'
		}))
	);
	const statusNonZero = $derived(statusRows.filter((r) => r.count > 0));
	const totalStatus = $derived(statusRows.reduce((a, r) => a + r.count, 0) || 1);

	const trendTotal = $derived(data.trend.reduce((a, t) => a + t.total, 0));
	const todayIn = $derived(data.trend[data.trend.length - 1]?.total ?? 0);
	const activePoints = $derived(
		(data.statusMap['reported'] ?? 0) +
			(data.statusMap['valid'] ?? 0) +
			(data.statusMap['claimed'] ?? 0) +
			(data.statusMap['cleaned'] ?? 0) +
			(data.statusMap['overdue_verification'] ?? 0)
	);

	const trendData = $derived({
		labels: data.trend.map((t) => {
			const [y, m, d] = t.day.split('-');
			return `${d}/${m}`;
		}),
		datasets: [
			{
				label: 'Laporan',
				data: data.trend.map((t) => t.total),
				borderColor: BRAND_CHART.primary,
				backgroundColor: BRAND_CHART.primarySoft,
				fill: true,
				tension: 0.35,
				borderWidth: 2.5,
				pointRadius: 3,
				pointHoverRadius: 5,
				pointBackgroundColor: BRAND_CHART.primary,
				pointBorderColor: '#ffffff',
				pointBorderWidth: 2
			}
		]
	});
	const trendOptions = {
		plugins: {
			tooltip: {
				callbacks: {
					label: (ctx: { parsed: { y: number } }) => ` ${ctx.parsed.y} laporan`
				}
			}
		}
	};

	const statusData = $derived({
		labels: statusNonZero.map((r) => r.label),
		datasets: [
			{
				data: statusNonZero.map((r) => r.count),
				backgroundColor: statusNonZero.map((r) => r.color),
				borderWidth: 0,
				hoverOffset: 4
			}
		]
	});
	const statusOptions = {
		cutout: '68%',
		plugins: {
			tooltip: {
				callbacks: {
					label: (ctx: { label: string; parsed: number }) => ` ${ctx.label}: ${ctx.parsed} laporan`
				}
			}
		}
	};

	const mapPins = $derived(
		data.mapPins.map((p) => ({
			id: p.id,
			lat: p.lat,
			lng: p.lng,
			title: `#${p.id} · ${p.title}`,
			color: STATUS_MAP_COLORS[p.status] ?? '#168a4d'
		}))
	);

	type AttentionRow = {
		key: string;
		title: string;
		description: string;
		count: number;
		href: string;
		icon: any;
		tone: Tone;
		sample?: string;
	};

	const attentionRows = $derived<AttentionRow[]>([
		{
			key: 'triage',
			title: 'Lewat SLA triage',
			description: 'Laporan REPORTED belum ditriage melewati batas SLA.',
			count: data.attention.overdueTriage.length,
			href: data.attention.overdueTriage[0]
				? `/admin/laporan?id=${data.attention.overdueTriage[0].id}`
				: '/admin/laporan',
			icon: Clock,
			tone: 'amber',
			sample: data.attention.overdueTriage[0]?.title
		},
		{
			key: 'overdue',
			title: 'Overdue verifikasi',
			description: 'Laporan CLEANED lewat batas overdue, butuh keputusan.',
			count: data.attention.overdueVerification.length,
			href: data.attention.overdueVerification[0]
				? `/admin/laporan?id=${data.attention.overdueVerification[0].id}`
				: '/admin/laporan',
			icon: Hourglass,
			tone: 'rose',
			sample: data.attention.overdueVerification[0]?.title
		},
		{
			key: 'sampling',
			title: 'Auto-verified belum disampling',
			description: 'Laporan auto-verify menunggu audit sampling admin.',
			count: data.attention.autoNotSampled.length,
			href: '/admin/sampling',
			icon: ClipboardCheck,
			tone: 'violet',
			sample: data.attention.autoNotSampled[0]?.title
		},
		{
			key: 'manual',
			title: 'Butuh bracket manual',
			description: 'Estimasi AI gagal; bracket perlu diisi petugas/verifikator.',
			count: data.attention.needsManual.length,
			href: data.attention.needsManual[0]
				? `/admin/laporan?id=${data.attention.needsManual[0].id}`
				: '/admin/laporan',
			icon: AlertTriangle,
			tone: 'sky',
			sample: data.attention.needsManual[0]?.title
		}
	]);
	const activeAttention = $derived(attentionRows.filter((r) => r.count > 0));
</script>

<svelte:head>
	<title>Dashboard Admin - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Dashboard"
		title="Ringkasan Operasional"
		subtitle="Pantauan laporan, verifikasi, dan ekonomi poin 7 hari terakhir."
	>
		{#snippet actions()}
			<Chip tone="neutral">7 hari terakhir</Chip>
			<Button href="/admin/laporan" variant="secondary" size="sm">Lihat Laporan</Button>
		{/snippet}
	</PageHeader>

	<!-- KPI utama -->
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Valid terverifikasi ≤48 jam"
			value={`${kpi.pctVerifiedWithin48}%`}
			hint={`target ≥ 70% · ${kpi.verifiedWithSlaCount} laporan punya timestamp`}
			icon={CheckCircle2}
			tone={ok48 ? 'emerald' : 'amber'}
		/>
		<StatCard
			label="Laporan invalid"
			value={`${kpi.pctInvalid}%`}
			hint={`target < 5% · dari ${kpi.totalReports} total laporan`}
			icon={AlertTriangle}
			tone={okInvalid ? 'emerald' : 'rose'}
		/>
		<StatCard
			label="CLEANED menggantung"
			value={kpi.hangingCleaned}
			hint="target 0 · lewat batas overdue + auto-verify"
			icon={Hourglass}
			tone={okHanging ? 'emerald' : 'rose'}
		/>
		<StatCard
			label="Poin cair tanpa VERIFIED_CLEAN"
			value={kpi.pointsWithoutVerifiedClean}
			hint="target 0 · poin hanya cair setelah verified"
			icon={Coins}
			tone={okPoints ? 'emerald' : 'rose'}
		/>
	</div>

	<!-- KPI ringkas -->
	<div class="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
		<StatBreakdownCard
			label="Proporsi auto-verified"
			icon={ClipboardCheck}
			tone="violet"
			hint={`${kpi.autoProp}% dari ${kpi.verifiedCleanCount} laporan verified_clean`}
			rows={[
				{
					key: 'auto',
					label: 'Auto-verified',
					short: 'Auto',
					value: kpi.autoVerifiedCount,
					color: '#8b5cf6'
				},
				{
					key: 'manual',
					label: 'Verifikasi manual',
					short: 'Manual',
					value: Math.max(kpi.verifiedCleanCount - kpi.autoVerifiedCount, 0),
					color: BRAND_CHART.primary
				}
			]}
		/>
		<StatCard
			label="Voucher double-redeem"
			value={`${kpi.voucherDoubleRedeem}%`}
			hint={`target 0 · ${kpi.redeemedCodes} kode tertukar`}
			icon={Gift}
			tone="emerald"
		/>
	</div>

	<!-- Baris 1: peta + menunggu tindakan -->
	<div class="grid items-stretch gap-5 xl:grid-cols-3">
		<div class="xl:col-span-2">
			<SectionCard
				title="Wilayah Operasional"
				description="Pantauan sebaran laporan aktif & selesai di area pilot Provinsi Banten."
				icon={MapPin}
				tone="brand"
			>
				{#snippet action()}
					<span class="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-muted">
						<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Monitoring aktif
					</span>
				{/snippet}
				<MapView pins={mapPins} height="380px" />
				<div class="mt-3 flex flex-wrap gap-3 text-[11px] font-semibold text-[#52625b]">
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Dilaporkan</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Valid</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-violet-500"></span>Di-claim</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-orange-500"></span>Menunggu verifikasi</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-rose-600"></span>Overdue</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-emerald-500"></span>Selesai</span>
				</div>
				<div class="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Cakupan</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink">Provinsi Banten</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Titik aktif</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{activePoints} lokasi</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Laporan hari ini</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{todayIn} laporan</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Terverifikasi</p>
						<p class="mt-0.5 text-sm font-extrabold text-brand-700 tabular-nums">{kpi.verifiedCleanCount} laporan</p>
					</div>
				</div>
			</SectionCard>
		</div>

		<SectionCard
			title="Menunggu Tindakan"
			description="Pekerjaan yang perlu ditindaklanjuti."
			icon={Clock}
			tone="amber"
		>
			{#if activeAttention.length === 0}
				<div class="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface p-4">
					<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
						<CheckCircle2 size={17} />
					</span>
					<div>
						<p class="text-sm font-semibold text-ink">Tidak ada tindakan mendesak</p>
						<p class="text-xs text-muted">Semua antrian sudah tertangani.</p>
					</div>
				</div>
			{:else}
				<div class="-mx-2 flex flex-col">
					{#each activeAttention as item (item.key)}
						{@const Icon = item.icon}
						<a
							href={item.href}
							class="flex items-center gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface"
						>
							<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneClasses[item.tone].icon}">
								<Icon size={17} />
							</span>
							<span class="min-w-0 flex-1">
								<span class="block text-sm font-semibold text-ink">{item.title}</span>
								<span class="block truncate text-[11px] text-muted">
									{item.sample ?? item.description}
								</span>
							</span>
							<span class="rounded-full bg-surface px-2 py-0.5 text-[11px] font-extrabold text-ink tabular-nums">
								{item.count}
							</span>
							<ArrowRight size={15} class="shrink-0 text-muted" />
						</a>
					{/each}
				</div>
			{/if}
		</SectionCard>
	</div>

	<!-- Baris 2: tren + komposisi -->
	<div class="grid items-stretch gap-5 xl:grid-cols-3">
		<div class="xl:col-span-2">
			<SectionCard
				title="Tren Laporan"
				description={`Total ${trendTotal} laporan dalam 7 hari terakhir.`}
				icon={FileText}
				tone="brand"
			>
				<AppChart type="line" data={trendData} options={trendOptions} height="240px" />
			</SectionCard>
		</div>

		<SectionCard
			title="Komposisi Status"
			description="Distribusi 9 status laporan."
			icon={Maximize2}
			tone="sky"
		>
			{#if statusNonZero.length === 0}
				<p class="py-6 text-center text-sm text-muted">Belum ada laporan.</p>
			{:else}
				<div class="flex items-center gap-4">
					<div class="w-[42%] shrink-0">
						<AppChart type="doughnut" data={statusData} options={statusOptions} height="168px" />
					</div>
					<ul class="min-w-0 flex-1 space-y-1">
						{#each statusNonZero as row (row.status)}
							<li class="flex items-center gap-2 py-0.5">
								<span class="h-2.5 w-2.5 shrink-0 rounded-full" style={`background:${row.color}`}></span>
								<span class="min-w-0 flex-1 truncate text-xs text-ink" title={row.label}>{row.label}</span>
								<span class="text-xs font-extrabold text-ink tabular-nums">{row.count}</span>
								<span class="w-9 text-right text-[11px] text-muted tabular-nums">
									{Math.round((row.count / totalStatus) * 100)}%
								</span>
							</li>
						{/each}
					</ul>
				</div>
			{/if}
		</SectionCard>
	</div>

	<!-- Laporan terbaru -->
	<SectionCard
		title="Laporan Terbaru"
		description="8 laporan terakhir yang masuk."
		icon={FileText}
		tone="brand"
		bodyClass="px-0 pt-2 pb-0"
	>
		{#snippet action()}
			<Button href="/admin/laporan" variant="secondary" size="sm">Lihat semua</Button>
		{/snippet}
		{#if data.latest.length === 0}
			<p class="px-5 py-8 text-center text-sm text-muted">Belum ada laporan masuk.</p>
		{:else}
			<TableShell bare>
				<table>
					<thead>
						<tr>
							<th>Laporan</th>
							<th>Pelapor &amp; Lokasi</th>
							<th>Masuk</th>
							<th>Status</th>
						</tr>
					</thead>
					<tbody>
						{#each data.latest as r (r.id)}
							<tr>
								<td>
									<a
										class="font-semibold text-ink hover:text-brand-700"
										href={`/admin/laporan?id=${r.id}`}
									>
										#{r.id} · {r.title}
									</a>
								</td>
								<td class="text-xs text-muted">
									{r.reporterName}
									<div>{r.placeLabel ?? '-'}</div>
								</td>
								<td class="text-xs whitespace-nowrap text-muted tabular-nums">
									{new Date(r.createdAt).toLocaleString('id-ID', {
										dateStyle: 'medium',
										timeStyle: 'short'
									})}
								</td>
								<td>
									<StatusBadge status={r.status} autoVerified={r.autoVerified} />
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</TableShell>
		{/if}
	</SectionCard>
</div>
