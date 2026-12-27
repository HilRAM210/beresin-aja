<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import StatBreakdownCard from '#lib/components/ui/StatBreakdownCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import MapLegend from '#lib/components/map/MapLegend.svelte';
	import AppChart from '#lib/components/chart/AppChart.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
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
	import { statusShort } from '#lib/labels';
	import { formatDateTime, formatNumber } from '#lib/utils/format';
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

	const kpi = $derived(data.kpi);
	const ok48 = $derived(kpi.pctVerifiedWithin48 >= 70);
	const okInvalid = $derived(kpi.pctInvalid < 5);
	const okPoints = $derived(kpi.pointsWithoutVerifiedClean === 0);
	const okHanging = $derived(kpi.hangingCleaned === 0);

	const statusRows = $derived(
		statusOrder.map((s) => ({
			status: s,
			label: statusShort(s),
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
			title: `Laporan #${p.id} ${p.title}`,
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
		sample?: { id: number; title: string };
		autoVerifyAt?: Date | string | null;
	};

	const attentionRows = $derived<AttentionRow[]>([
		{
			key: 'triage',
			title: 'Lewat batas triase',
			description: 'Laporan baru belum diperiksa dan sudah melewati batas triase.',
			count: data.attention.overdueTriage.length,
			href: data.attention.overdueTriage[0]
				? `/admin/laporan?id=${data.attention.overdueTriage[0].id}`
				: '/admin/laporan',
			icon: Clock,
			tone: 'amber',
			sample: data.attention.overdueTriage[0]
		},
		{
			key: 'overdue',
			title: 'Lewat tenggat verifikasi',
			description: 'Laporan lewat batas verifikasi dan butuh keputusan.',
			count: data.attention.overdueVerification.length,
			href: data.attention.overdueVerification[0]
				? `/admin/laporan?id=${data.attention.overdueVerification[0].id}`
				: '/admin/laporan',
			icon: Hourglass,
			tone: 'rose',
			sample: data.attention.overdueVerification[0],
			autoVerifyAt: data.attention.overdueVerification[0]?.autoVerifyAt
		},
		{
			key: 'sampling',
			title: 'Belum diperiksa',
			description: 'Laporan yang diverifikasi otomatis menunggu pemeriksaan sampel.',
			count: data.attention.autoNotSampled.length,
			href: '/admin/sampling',
			icon: ClipboardCheck,
			tone: 'violet',
			sample: data.attention.autoNotSampled[0]
		},
		{
			key: 'manual',
			title: 'Butuh penentuan tingkat',
			description: 'Estimasi otomatis gagal; tingkat volume perlu ditetapkan.',
			count: data.attention.needsManual.length,
			href: data.attention.needsManual[0]
				? `/admin/laporan?id=${data.attention.needsManual[0].id}`
				: '/admin/laporan',
			icon: AlertTriangle,
			tone: 'sky',
			sample: data.attention.needsManual[0]
		}
	]);
	const activeAttention = $derived(attentionRows.filter((r) => r.count > 0));
</script>

<svelte:head>
	<title>Dashboard - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Ringkasan"
		title="Dashboard"
		subtitle="Pantauan laporan, verifikasi, dan poin."
	>
		{#snippet actions()}
			<Button href="/admin/laporan" variant="secondary" size="sm">Lihat Laporan</Button>
		{/snippet}
	</PageHeader>

	<!-- KPI utama -->
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Laporan selesai dalam 48 jam"
			value={`${formatNumber(kpi.pctVerifiedWithin48)}%`}
			hint={`Target minimal 70% dari ${formatNumber(kpi.verifiedWithSlaCount)} laporan yang sudah berdata waktu.`}
			icon={CheckCircle2}
			tone={ok48 ? 'emerald' : 'amber'}
		/>
		<StatCard
			label="Laporan tidak sah"
			value={`${formatNumber(kpi.pctInvalid)}%`}
			hint={`Target di bawah 5% dari ${formatNumber(kpi.totalReports)} laporan.`}
			icon={AlertTriangle}
			tone={okInvalid ? 'emerald' : 'rose'}
		/>
		<StatCard
			label="Laporan menggantung"
			value={formatNumber(kpi.hangingCleaned)}
			hint="Target 0. Melewati batas verifikasi otomatis."
			icon={Hourglass}
			tone={okHanging ? 'emerald' : 'rose'}
		/>
		<StatCard
			label="Poin cair sebelum laporan selesai"
			value={formatNumber(kpi.pointsWithoutVerifiedClean)}
			hint="Target 0. Poin hanya cair setelah laporan selesai."
			icon={Coins}
			tone={okPoints ? 'emerald' : 'rose'}
		/>
	</div>

	<!-- KPI ringkas -->
	<div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
		<StatBreakdownCard
			label="Proporsi verifikasi otomatis"
			icon={ClipboardCheck}
			tone="violet"
			hint={`${formatNumber(kpi.autoProp)}% dari ${formatNumber(kpi.verifiedCleanCount)} laporan yang selesai.`}
			rows={[
				{
					key: 'auto',
					label: 'Verifikasi otomatis',
					short: 'Otomatis',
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
			label="Penukaran ganda voucher"
			value={`${formatNumber(kpi.voucherDoubleRedeem)}%`}
			hint={`Target 0. ${formatNumber(kpi.redeemedCodes)} kode sudah ditukar.`}
			icon={Gift}
			tone="emerald"
		/>
	</div>

	<!-- Baris 1: peta + menunggu tindakan -->
	<div class="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-3">
		<div class="min-w-0 xl:col-span-2">
			<SectionCard
				title="Wilayah Operasional"
				description="Pantauan sebaran laporan aktif dan selesai di area pilot Provinsi Banten."
				icon={MapPin}
				tone="brand"
			>
				{#snippet action()}
					<span class="inline-flex items-center gap-1.5 rounded-xl border border-line bg-surface px-2.5 py-1.5 text-[11px] font-semibold text-muted">
						<span class="h-1.5 w-1.5 rounded-full bg-emerald-500"></span> Monitoring aktif
					</span>
				{/snippet}
				<MapView pins={mapPins} height="380px" />
				<div class="mt-3">
					<MapLegend />
				</div>
				<div class="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Cakupan</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink">Provinsi Banten</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Titik aktif</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{formatNumber(activePoints)} lokasi</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Laporan hari ini</p>
						<p class="mt-0.5 text-sm font-extrabold text-ink tabular-nums">{formatNumber(todayIn)} laporan</p>
					</div>
					<div class="rounded-2xl border border-line bg-surface p-3">
						<p class="text-[10px] font-bold tracking-wide text-muted uppercase">Terverifikasi</p>
						<p class="mt-0.5 text-sm font-extrabold text-brand-700 tabular-nums">{formatNumber(kpi.verifiedCleanCount)} laporan</p>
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
						<div class="rounded-2xl px-2 py-2.5">
							<div class="flex items-center gap-3">
								<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneClasses[item.tone].icon}">
									<Icon size={17} />
								</span>
								<div class="min-w-0 flex-1">
									<div class="flex items-center gap-2">
										<a class="min-w-0 truncate text-sm font-semibold text-ink hover:text-brand-700" href={item.href}>
											{item.title}
										</a>
										<span class="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-extrabold text-ink tabular-nums">
											{formatNumber(item.count)}
										</span>
									</div>
									<p class="mt-0.5 text-[11px] text-muted">{item.description}</p>
								</div>
								<a class="shrink-0 text-muted hover:text-brand-700" href={item.href} aria-label={`Buka ${item.title}`}>
									<ArrowRight size={15} />
								</a>
							</div>
							{#if item.sample}
								<p class="mt-1 flex items-baseline gap-1.5 pl-12 text-[11px]">
									<span class="shrink-0 text-muted">Laporan terkait:</span>
									<a
										class="min-w-0 truncate font-semibold text-brand-700 hover:underline"
										href={`/admin/laporan?id=${item.sample.id}`}
										title={item.sample.title}
									>
										<span class="tabular-nums">#{item.sample.id}</span>
										{item.sample.title}
									</a>
								</p>
							{/if}
							{#if item.autoVerifyAt}
								<div class="mt-1.5 pl-12">
									<DeadlineChip
										deadline={item.autoVerifyAt}
										label="verifikasi otomatis"
										consequence="Poin cair otomatis dan masuk pemeriksaan sampel"
										expiredMode="processing"
									/>
								</div>
							{/if}
						</div>
					{/each}
				</div>
			{/if}
		</SectionCard>
	</div>

	<!-- Baris 2: tren + komposisi -->
	<div class="grid grid-cols-1 items-stretch gap-5 xl:grid-cols-3">
		<div class="min-w-0 xl:col-span-2">
			<SectionCard
				title="Tren Laporan (7 hari terakhir)"
				description={`Total ${formatNumber(trendTotal)} laporan.`}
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
				<div class="flex flex-col gap-4 sm:flex-row sm:items-center">
					<div class="w-full shrink-0 sm:w-[42%]">
						<AppChart type="doughnut" data={statusData} options={statusOptions} height="168px" />
					</div>
					<ul class="min-w-0 flex-1 space-y-1">
						{#each statusNonZero as row (row.status)}
							<li class="flex items-center gap-2 py-0.5">
								<span class="h-2.5 w-2.5 shrink-0 rounded-full" style={`background:${row.color}`}></span>
								<span class="min-w-0 flex-1 truncate text-xs text-ink" title={row.label}>{row.label}</span>
								<span class="text-xs font-extrabold text-ink tabular-nums">{formatNumber(row.count)}</span>
								<span class="w-9 text-right text-[11px] text-muted tabular-nums">
									{formatNumber(Math.round((row.count / totalStatus) * 100))}%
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
		description="Laporan terbaru yang masuk."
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
			<TableShell bare cards>
				<table>
					<thead>
						<tr>
							<th>Laporan</th>
							<th>Pelapor dan Lokasi</th>
							<th>Masuk</th>
							<th>Status</th>
						</tr>
					</thead>
					<tbody>
						{#each data.latest as r (r.id)}
							<tr>
								<td data-label="Laporan">
									<a
										class="font-semibold text-ink hover:text-brand-700"
										href={`/admin/laporan?id=${r.id}`}
									>
										<span class="tabular-nums">#{r.id}</span>
										{r.title}
									</a>
								</td>
								<td data-label="Pelapor dan Lokasi" class="text-xs text-muted">
									<div>{r.reporterName}</div>
									<div>{r.placeLabel ?? '-'}</div>
								</td>
								<td data-label="Masuk" class="text-xs text-muted tabular-nums">
									{formatDateTime(r.createdAt)}
								</td>
								<td data-label="Status">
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
