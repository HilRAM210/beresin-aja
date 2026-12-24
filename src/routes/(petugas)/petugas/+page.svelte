<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import {
		AlarmClock,
		ArrowRight,
		CheckCircle2,
		ClipboardList,
		Clock,
		MapPin,
		ShieldCheck,
		Timer
	} from '@lucide/svelte';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import { toneClasses } from '#lib/components/ui/tones';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const firstName = $derived(data.user.name.split(/\s+/)[0] || 'Petugas');

	const mapPins = $derived(
		data.pins.map((p) => ({
			id: p.id,
			lat: p.lat,
			lng: p.lng,
			title: p.title,
			color: STATUS_MAP_COLORS[p.status] ?? '#168a4d'
		}))
	);

	const priorityIcons: Record<string, any> = {
		rose: AlarmClock,
		amber: Clock,
		orange: Timer
	};

	function fmtRemaining(ms: number): string {
		const abs = Math.abs(ms);
		const totalMinutes = Math.floor(abs / 60000);
		const h = Math.floor(totalMinutes / 60);
		const m = totalMinutes % 60;
		const label =
			h >= 24
				? `${Math.floor(h / 24)} hari ${h % 24} jam`
				: h > 0
					? `${h} jam ${m} menit`
					: `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}
</script>

<svelte:head>
	<title>Dashboard Petugas — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title={`Halo, ${firstName}`}
		subtitle="Keputusan cepat, lingkungan lebih bersih. Prioritas: overdue → SLA lewat → deadline dekat."
	>
		{#snippet actions()}
			<Button href="/petugas/triage" variant="secondary" size="sm">
				<ShieldCheck size={14} /> Triage
			</Button>
			<Button href="/petugas/verifikasi" size="sm">
				<CheckCircle2 size={14} /> Antrian Verifikasi
			</Button>
		{/snippet}
	</PageHeader>

	<!-- Stat cards -->
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Perlu triage"
			value={data.stats.triageCount}
			hint={`${data.stats.triageOverdue} lewat SLA`}
			icon={ShieldCheck}
			tone="amber"
			href="/petugas/triage"
		/>
		<StatCard
			label="Menunggu verifikasi"
			value={data.stats.cleanedCount}
			hint="Status CLEANED"
			icon={CheckCircle2}
			tone="orange"
			href="/petugas/verifikasi"
		/>
		<StatCard
			label="Overdue verifikasi"
			value={data.stats.overdueCount}
			hint="Prioritas tertinggi"
			icon={AlarmClock}
			tone="rose"
			href="/petugas/verifikasi"
		/>
		<StatCard
			label="Tugas aktif saya"
			value={data.stats.activeTasks}
			hint={`${data.stats.verifiedCount} verifikasi selesai`}
			icon={ClipboardList}
			tone="brand"
			href="/petugas/tugas"
		/>
	</div>

	<div class="grid items-start gap-5 xl:grid-cols-3">
		<!-- Kolom kiri -->
		<div class="space-y-5 xl:col-span-2">
			<SectionCard
				title="Prioritas Hari Ini"
				description="Urutan kerja: overdue verifikasi → SLA triage lewat → lewat deadline."
				icon={AlarmClock}
				tone="rose"
			>
				{#snippet action()}
					<Button href="/petugas/verifikasi" variant="secondary" size="sm">Antrian →</Button>
				{/snippet}
				{#if data.priority.length === 0}
					<div class="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface p-4">
						<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
							<CheckCircle2 size={17} />
						</span>
						<div>
							<p class="text-sm font-semibold text-ink">Tidak ada prioritas mendesak</p>
							<p class="text-xs text-muted">Semua antrian dalam batas waktu.</p>
						</div>
					</div>
				{:else}
					<ul class="-mx-2 divide-y divide-line">
						{#each data.priority as item (item.href)}
							{@const Icon = priorityIcons[item.tone] ?? Clock}
							<li>
								<a href={item.href} class="flex items-start gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface">
									<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneClasses[item.tone].icon}">
										<Icon size={17} />
									</span>
									<span class="min-w-0 flex-1">
										<span class="block truncate text-sm font-semibold text-ink">#{item.id} · {item.title}</span>
										<span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
											<Chip tone={item.tone}>{item.label}</Chip>
											<span class="min-w-0 truncate text-[11px] text-muted">{item.sub}</span>
										</span>
									</span>
									<ArrowRight size={15} class="mt-0.5 shrink-0 text-muted" />
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</SectionCard>

			<SectionCard
				title="Antrian Triage Terbaru"
				description="Laporan REPORTED yang menunggu keputusan VALID/INVALID."
				icon={ShieldCheck}
				tone="amber"
				bodyClass="px-0 pt-2 pb-0"
			>
				{#snippet action()}
					<Button href="/petugas/triage" variant="secondary" size="sm">Lihat semua</Button>
				{/snippet}
				{#if data.triageNewest.length === 0}
					<p class="px-5 py-8 text-center text-sm text-muted">Antrian triage kosong — tidak ada laporan REPORTED saat ini.</p>
				{:else}
					<TableShell bare>
						<table>
							<thead>
								<tr>
									<th>Laporan</th>
									<th>Lokasi</th>
									<th>SLA</th>
								</tr>
							</thead>
							<tbody>
								{#each data.triageNewest as r (r.id)}
									<tr>
										<td>
											<div class="flex items-center gap-3">
												{#if r.thumbUrl}
													<img src={r.thumbUrl} alt="Foto laporan" class="h-11 w-11 shrink-0 rounded-xl border border-line object-cover" />
												{:else}
													<div class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-surface text-[10px] text-muted">-</div>
												{/if}
												<div class="min-w-0">
													<a class="font-semibold text-ink hover:text-brand-700" href={`/petugas/triage?id=${r.id}`}>
														#{r.id} · {r.title}
													</a>
													<div class="text-[11px] text-muted">{r.reporterName}</div>
												</div>
											</div>
										</td>
										<td class="text-xs text-muted">{r.placeLabel ?? '-'}</td>
										<td class="text-xs whitespace-nowrap">
											{#if r.slaOverdue}
												<span class="rounded-full bg-rose-100 px-2.5 py-1 text-[11px] font-bold text-rose-700">Lewat SLA</span>
											{:else}
												<span class="font-semibold text-emerald-700 tabular-nums">{fmtRemaining(r.remainingMs)}</span>
											{/if}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					</TableShell>
				{/if}
			</SectionCard>
		</div>

		<!-- Kolom kanan -->
		<div class="space-y-5">
			<SectionCard
				title="Peta Wilayah"
				description="Klik pin untuk buka detail di peta penuh."
				icon={MapPin}
				tone="brand"
			>
				{#snippet action()}
					<Button href="/petugas/peta" variant="secondary" size="sm">Buka peta →</Button>
				{/snippet}
				<MapView
					pins={mapPins}
					height="210px"
					onpinclick={(id) => goto(`/petugas/peta?id=${id}`)}
				/>
				<div class="mt-2.5 flex flex-wrap gap-2.5 text-[11px] font-semibold text-[#52625b]">
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Triage</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-orange-500"></span>Verifikasi</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Valid</span>
					<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-violet-500"></span>Di-claim</span>
				</div>
			</SectionCard>

			<SectionCard
				title="Perlu Verifikasi"
				description="Laporan CLEANED / OVERDUE yang menunggu keputusan."
				icon={CheckCircle2}
				tone="orange"
			>
				{#snippet action()}
					<Button href="/petugas/verifikasi" variant="secondary" size="sm">Semua →</Button>
				{/snippet}
				{#if data.verificationLatest.length === 0}
					<p class="py-2 text-sm text-muted">Tidak ada laporan menunggu verifikasi.</p>
				{:else}
					<ul class="space-y-2.5">
						{#each data.verificationLatest as v (v.id)}
							<li>
								<a href={`/petugas/verifikasi?id=${v.id}`} class="flex items-start gap-3 rounded-2xl border border-line p-2.5 transition-colors hover:bg-surface">
									<div class="flex shrink-0 -space-x-2">
										{#if v.beforePhotos[0]}
											<img src={v.beforePhotos[0]} alt="Before" class="h-10 w-10 rounded-xl border-2 border-white object-cover shadow-card" />
										{/if}
										{#if v.afterPhotos[0]}
											<img src={v.afterPhotos[0]} alt="After" class="h-10 w-10 rounded-xl border-2 border-white object-cover shadow-card" />
										{/if}
									</div>
									<div class="min-w-0 flex-1">
										<div class="flex flex-wrap items-start justify-between gap-1.5">
											<span class="min-w-0 flex-1 truncate text-sm font-semibold text-ink">#{v.id} · {v.title}</span>
											<StatusBadge status={v.status} />
										</div>
										<div class="mt-0.5 truncate text-[11px] text-muted">Pembersih: {v.cleanerName ?? '-'}</div>
										{#if v.isOverdueStatus}
											<div class="text-[11px] font-bold text-rose-600">Overdue ±{v.overdueHours} jam</div>
										{:else if v.escalated}
											<div class="text-[11px] font-bold text-orange-600">Lewat deadline</div>
										{/if}
									</div>
								</a>
							</li>
						{/each}
					</ul>
				{/if}
			</SectionCard>

			<SectionCard
				title="Status Tugas Saya"
				description="Laporan yang sedang kamu klaim."
				icon={ClipboardList}
				tone="sky"
			>
				{#snippet action()}
					<Button href="/petugas/tugas" variant="secondary" size="sm">Kelola →</Button>
				{/snippet}
				{#if data.myTasks.length === 0}
					<p class="py-2 text-sm text-muted">Belum ada laporan yang kamu klaim.</p>
				{:else}
					<ul class="space-y-2">
						{#each data.myTasks as t (t.id)}
							<li class="flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-2">
								<a
									href={t.status === 'claimed' ? '/petugas/tugas' : `/petugas/verifikasi?id=${t.id}`}
									class="min-w-0 truncate text-sm font-semibold text-ink hover:text-brand-700"
								>
									#{t.id} · {t.title}
								</a>
								<StatusBadge status={t.status} />
							</li>
						{/each}
					</ul>
				{/if}
			</SectionCard>
		</div>
	</div>
</div>
