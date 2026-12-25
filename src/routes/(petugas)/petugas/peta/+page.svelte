<script lang="ts">
	import { goto } from '$app/navigation';
	import { enhance, type SubmitFunction } from '$app/forms';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DeadlineChip from '#lib/components/ui/DeadlineChip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import MapLegend from '#lib/components/map/MapLegend.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { FileText, MapPin, Navigation } from '@lucide/svelte';
	import { statusLabel, statusShort, VOLUME_LEVEL_PENDING } from '#lib/labels';
	import { formatDateTime } from '#lib/utils/format';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const STATUS_COUNT_ROWS = ['reported', 'valid', 'claimed', 'cleaned', 'overdue_verification'];

	const pins = $derived(
		data.rows.map((r) => ({
			id: r.id,
			lat: r.lat,
			lng: r.lng,
			title: `#${r.id} ${r.title}`,
			color: STATUS_MAP_COLORS[r.status] ?? '#168a4d'
		}))
	);

	let claimConfirmOpen = $state(false);
	let claimConfirmed = $state(false);
	let claimFormEl = $state<HTMLFormElement | undefined>(undefined);

	// Sukses klaim ditampilkan sebagai toast; error tetap tampil sebagai banner.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	const enhanceClaim: SubmitFunction = ({ cancel, formElement }) => {
		if (!claimConfirmed) {
			cancel();
			claimFormEl = formElement;
			claimConfirmOpen = true;
			return;
		}
		claimConfirmed = false;
	};

	function confirmClaim() {
		claimConfirmOpen = false;
		claimConfirmed = true;
		claimFormEl?.requestSubmit();
	}
</script>

<svelte:head>
	<title>Peta Laporan - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Petugas"
		title="Peta Laporan"
		subtitle="Sebaran laporan aktif yang bisa kamu tangani."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<SectionCard
			title="Peta Laporan"
			description="Pin berwarna mengikuti status laporan."
			icon={MapPin}
			tone="brand"
			bodyClass="p-4"
			class="min-w-0"
		>
			{#if pins.length === 0}
				<EmptyState title="Belum ada laporan aktif" description="Laporan baru akan muncul sebagai pin di peta." />
			{:else}
				<MapView {pins} height="min(60vh, 480px)" onpinclick={(id) => goto(`/petugas/peta?id=${id}`)} />
			{/if}
			<div class="mt-3">
				<MapLegend />
			</div>
		</SectionCard>

		<div class={data.detail ? 'order-first min-w-0 2xl:order-none' : 'hidden min-w-0 2xl:block'}>
			{#if data.detail}
				{@const report = data.detail.report}
				<SectionCard
					title={`#${report.id} ${report.title}`}
					description={`Pelapor: ${data.detail.reporterName}`}
					icon={FileText}
					tone="sky"
					bodyClass="p-5 pt-3"
				>
					{#snippet action()}
						<Button href="/petugas/peta" variant="secondary" size="sm">Tutup</Button>
					{/snippet}

					<div class="flex flex-wrap items-center gap-2">
						<StatusBadge status={report.status} autoVerified={report.autoVerified} />
						{#if report.needsManualBracket}
							<Chip tone="amber">{VOLUME_LEVEL_PENDING}</Chip>
						{/if}
					</div>
					{#if data.detail.claimedByUser}
						<p class="mt-2 text-xs text-muted">
							Pembersih: <span class="font-semibold text-ink">{data.detail.claimedByUser.name}</span>
						</p>
					{/if}

					<p class="mt-3 text-sm text-[#52625b]">{report.description ?? 'Tanpa deskripsi.'}</p>

					{#if report.placeLabel}
						<p class="mt-2 text-xs text-muted">Lokasi: {report.placeLabel}</p>
					{/if}
					<p class="mt-1 text-xs text-muted">
						Koordinat: <span class="tabular-nums">{report.lat.toFixed(5)}, {report.lng.toFixed(5)}</span>
					</p>
					<p class="mt-1 text-xs text-muted">
						Dibuat: <span class="tabular-nums">{formatDateTime(report.createdAt)}</span>
					</p>

					<a
						href={`https://www.google.com/maps/dir/?api=1&destination=${report.lat},${report.lng}`}
						target="_blank"
						rel="noreferrer"
						class="mt-3 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-2xl bg-brand-600 px-5 py-3.5 text-sm font-bold text-white shadow-soft hover:bg-brand-700"
					>
						<Navigation size={16} /> Buka Navigasi
					</a>

					<!-- Foto ringkas -->
					<div class="mt-3 grid grid-cols-3 gap-2">
						{#each [...data.detail.photos.beforeReporter, ...data.detail.photos.beforeCleaner, ...data.detail.photos.after] as p (p.id)}
							{#if p.url}
								<img src={p.url} alt="Foto laporan" class="aspect-square w-full rounded-xl border border-line object-cover" />
							{/if}
						{/each}
					</div>

					<!-- Aksi sesuai status -->
					<div class="mt-4">
						{#if report.status === 'reported'}
							<Button href={`/petugas/triage?id=${report.id}`} full>Buka di Triase</Button>
						{:else if report.status === 'valid'}
							<form method="POST" action="?/claim" use:enhance={enhanceClaim}>
								<input type="hidden" name="reportId" value={report.id} />
								<Button type="submit" full>Klaim Laporan</Button>
							</form>
						{:else if report.status === 'claimed'}
							<div class="space-y-2 rounded-2xl bg-surface p-3 text-xs">
								{#if report.claimedExpiresAt}
									<DeadlineChip
										deadline={report.claimedExpiresAt}
										label="batas klaim"
										consequence="Klaim dilepas otomatis"
										expiredMode="processing"
									/>
								{/if}
								{#if data.detail.claimedByUser?.id === data.user.id}
									<a class="font-bold text-brand-700" href="/petugas/tugas">Buka Tugas Saya</a>
								{/if}
							</div>
						{:else if report.status === 'cleaned' || report.status === 'overdue_verification'}
							<Button href={`/petugas/verifikasi?id=${report.id}`} full>Buka Verifikasi</Button>
						{:else}
							<p class="rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
								{#if report.status === 'expired'}
									Laporan sudah kedaluwarsa. Tidak ada aksi lapangan.
								{:else}
									Laporan berstatus {statusLabel(report.status)}. Tidak ada aksi lapangan.
								{/if}
							</p>
						{/if}
					</div>
				</SectionCard>
			{:else}
				<SectionCard
					title="Detail Laporan"
					description="Klik pin di peta untuk melihat detail laporan dan aksi cepat sesuai status."
					icon={FileText}
					tone="sky"
					bodyClass="p-5 pt-3"
				>
					<div class="space-y-2">
						{#each STATUS_COUNT_ROWS as status (status)}
							{@const count = data.rows.filter((r) => r.status === status).length}
							<div class="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
								<span class="font-semibold text-ink">{statusShort(status)}</span>
								<span class="font-extrabold text-brand-700 tabular-nums">{count}</span>
							</div>
						{/each}
					</div>
				</SectionCard>
			{/if}
		</div>
	</div>
</div>

<ConfirmDialog
	open={claimConfirmOpen}
	title="Klaim laporan ini?"
	consequence="Kamu wajib mengunggah foto sebelum dan sesudah dari kamera aplikasi, lalu membersihkan lokasinya. Klaim dilepas otomatis bila melewati batas waktu."
	confirmLabel="Klaim Laporan"
	tone="primary"
	onconfirm={confirmClaim}
	onclose={() => (claimConfirmOpen = false)}
/>
