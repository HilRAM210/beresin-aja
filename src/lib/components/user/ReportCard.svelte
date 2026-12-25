<script lang="ts">
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { VOLUME_LEVEL_PENDING, volumeLevelLabel } from '#lib/labels';
	import { formatDistance, timeAgo } from '#lib/utils/format';
	import { MapPin, LockKeyhole } from '@lucide/svelte';

	export interface ReportCardItem {
		id: number;
		title: string;
		status: string;
		placeLabel: string | null;
		bracketAi: string | null;
		confidence: number | null;
		needsManualBracket: boolean;
		createdAt: Date | string;
		photoCount: number;
		thumbUrl: string | null;
		distanceM: number | null;
		autoVerified?: boolean;
		isOwn?: boolean;
		isClaimedByOther?: boolean;
		isClaimedByMe?: boolean;
		claimedByName?: string | null;
	}

	let {
		report,
		compact = false
	}: {
		report: ReportCardItem;
		/** Kartu ringkas untuk beranda (foto lebih kecil, 1 baris info). */
		compact?: boolean;
	} = $props();

	const hint = $derived.by(() => {
		if (report.status === 'claimed') {
			if (report.isClaimedByMe) return 'Kamu pemegang klaim. Unggah foto sebelum dan sesudah.';
			return report.claimedByName
				? `Sudah diklaim ${report.claimedByName}. Cari laporan lain.`
				: 'Sudah diklaim orang lain. Cari laporan lain.';
		}
		if (report.status === 'cleaned' || report.status === 'overdue_verification') return 'Butuh verifikasi';
		if (report.status === 'verified_clean') return 'Poin sudah masuk';
		if (report.status === 'reported') return 'Menunggu pemeriksaan petugas';
		return '';
	});
</script>

<a
	href={`/laporan/${report.id}`}
	class="flex gap-3 rounded-3xl border border-line bg-white p-3 shadow-card transition-shadow hover:shadow-soft {compact
		? ''
		: 'p-4'}"
>
	{#if report.thumbUrl && !report.isClaimedByOther}
		<div
			class="shrink-0 rounded-2xl bg-cover bg-center {compact ? 'h-24 w-24 rounded-2xl' : 'h-16 w-16 rounded-xl'}"
			style={`background-image:url('${report.thumbUrl}')`}
			role="img"
			aria-label="Foto laporan"
		></div>
	{:else}
		<div
			class="flex shrink-0 items-center justify-center rounded-2xl bg-surface text-muted {compact
				? 'h-24 w-24'
				: 'h-16 w-16 rounded-xl'}"
		>
			<MapPin size={20} />
		</div>
	{/if}

	<div class="min-w-0 flex-1">
		<div class="flex flex-wrap items-start justify-between gap-x-2 gap-y-1">
			<StatusBadge status={report.status} autoVerified={report.autoVerified} />
			<span class="shrink-0 text-[11px] font-bold text-muted tabular-nums">
				{formatDistance(report.distanceM)}
			</span>
		</div>
		<h4 class="mt-2 line-clamp-2 text-[15px] leading-snug font-bold text-ink">
			{report.title}
		</h4>
		<p class="mt-1 flex items-center gap-2 line-clamp-1 text-xs text-muted">
			<span class="min-w-0 truncate">{report.placeLabel ?? 'Lokasi belum diberi patokan'}</span>
			<span class="shrink-0 tabular-nums">{report.photoCount} foto</span>
		</p>
		<div class="mt-2 flex flex-wrap items-center gap-1.5">
			{#if report.isClaimedByOther}
				<Chip tone="violet" title={hint}>
					<LockKeyhole size={12} /> {hint}
				</Chip>
			{:else if report.isClaimedByMe && report.status === 'claimed'}
				<Chip tone="violet" title={hint}>
					<LockKeyhole size={12} /> Diklaim oleh kamu
				</Chip>
			{:else if report.needsManualBracket}
				<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
			{:else if report.bracketAi}
				<Chip
					tone={report.bracketAi === 'berat' ? 'rose' : report.bracketAi === 'sedang' ? 'amber' : 'brand'}
					title={report.confidence != null
						? `Estimasi awal, keyakinan ${Math.round(report.confidence * 100)}%`
						: undefined}
				>
					Estimasi: {volumeLevelLabel(report.bracketAi)}
				</Chip>
			{/if}
			{#if hint && !report.isClaimedByOther && !(report.isClaimedByMe && report.status === 'claimed')}
				<span class="text-[11px] font-semibold {report.status === 'verified_clean'
					? 'text-brand-700'
					: report.status === 'cleaned' || report.status === 'overdue_verification'
						? 'text-amber-700'
						: 'text-muted'}">{hint}</span>
			{/if}
			<span class="text-[11px] text-muted">{timeAgo(report.createdAt)}</span>
			{#if report.isOwn}
				<Chip tone="neutral">Milikmu</Chip>
			{/if}
		</div>
	</div>
</a>
