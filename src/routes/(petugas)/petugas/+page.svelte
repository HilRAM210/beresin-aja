<script lang="ts">
	import { goto } from '$app/navigation';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import StatCard from '#lib/components/ui/StatCard.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import NavTabs from '#lib/components/ui/NavTabs.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import MapLegend from '#lib/components/map/MapLegend.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import {
		AlarmClock,
		CheckCircle2,
		ClipboardList,
		MapPin,
		ShieldCheck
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
		amber: ShieldCheck,
		orange: CheckCircle2
	};

	const tabs = $derived([
		{ href: '/petugas/triage', label: 'Triase', badge: data.stats.triageCount },
		{
			href: '/petugas/verifikasi',
			label: 'Verifikasi',
			badge: data.stats.cleanedCount + data.stats.overdueCount
		}
	]);
</script>

<svelte:head>
	<title>Antrian Petugas - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title={`Halo, ${firstName}`}
		subtitle="Berikut prioritas hari ini. Semua bisa langsung dikerjakan dari daftar di bawah."
	/>

	<!-- Ringkasan antrean -->
	<div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
		<StatCard
			label="Perlu triase"
			value={data.stats.triageCount}
			hint={`${data.stats.triageOverdue} lewat batas waktu`}
			icon={ShieldCheck}
			tone="amber"
			href="/petugas/triage"
		/>
		<StatCard
			label="Menunggu verifikasi"
			value={data.stats.cleanedCount}
			hint="Sudah dibersihkan, menunggu keputusan"
			icon={CheckCircle2}
			tone="orange"
			href="/petugas/verifikasi"
		/>
		<StatCard
			label="Lewat tenggat verifikasi"
			value={data.stats.overdueCount}
			hint="Perlu diputuskan lebih dulu"
			icon={AlarmClock}
			tone="rose"
			href="/petugas/verifikasi"
		/>
		<StatCard
			label="Tugas aktif saya"
			value={data.stats.activeTasks}
			hint="Laporan yang sedang kamu tangani"
			icon={ClipboardList}
			tone="brand"
			href="/petugas/tugas"
		/>
	</div>

	<NavTabs items={tabs} />

	<div class="grid items-start gap-5 xl:grid-cols-2">
		<SectionCard
			title="Prioritas Hari Ini"
			description="Yang paling mendesak, diurutkan dari yang paling lewat batas waktunya."
			icon={AlarmClock}
			tone="rose"
		>
			{#if data.priority.length === 0}
				<div class="flex items-center gap-3 rounded-2xl border border-dashed border-line bg-surface p-4">
					<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
						<CheckCircle2 size={17} />
					</span>
					<div>
						<p class="text-sm font-semibold text-ink">Tidak ada yang mendesak</p>
						<p class="text-xs text-muted">Semua antrean masih dalam batas waktu.</p>
					</div>
				</div>
			{:else}
				<ul class="-mx-2 divide-y divide-line">
					{#each data.priority as item (item.href)}
						{@const Icon = priorityIcons[item.tone] ?? AlarmClock}
						<li>
							<a
								href={item.href}
								class="flex items-start gap-3 rounded-2xl px-2 py-2.5 transition-colors hover:bg-surface"
							>
								<span
									class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneClasses[item.tone]
										.icon}"
								>
									<Icon size={17} />
								</span>
								<span class="min-w-0 flex-1">
									<span class="block text-sm font-semibold text-ink">
										<span class="tabular-nums">#{item.id}</span>
										{item.title}
									</span>
									<span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
										<Chip tone={item.tone}>{item.label}</Chip>
										<span class="min-w-0 truncate text-[11px] text-muted">{item.sub}</span>
									</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</SectionCard>

		<SectionCard
			title="Peta Wilayah"
			description="Sebaran laporan aktif di area operasional."
			icon={MapPin}
			tone="brand"
		>
			{#snippet action()}
				<Button href="/petugas/peta" variant="secondary" size="sm">Buka peta</Button>
			{/snippet}
			<MapView
				pins={mapPins}
				height="240px"
				onpinclick={(id) => goto(`/petugas/peta?id=${id}`)}
			/>
			<div class="mt-2.5">
				<MapLegend />
			</div>
		</SectionCard>
	</div>
</div>
