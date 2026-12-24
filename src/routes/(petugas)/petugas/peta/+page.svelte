<script lang="ts">
	import { goto } from '$app/navigation';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import StatusBadge from '#lib/components/ui/StatusBadge.svelte';
	import MapView from '#lib/components/map/MapView.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const STATUS_COLORS: Record<string, string> = {
		reported: '#f59e0b',
		valid: '#3b82f6',
		claimed: '#8b5cf6',
		cleaned: '#f97316',
		overdue_verification: '#e11d48'
	};

	const pins = $derived(
		data.rows.map((r) => ({
			id: r.id,
			lat: r.lat,
			lng: r.lng,
			title: `#${r.id} · ${r.title}`,
			color: STATUS_COLORS[r.status] ?? '#168a4d'
		}))
	);

	function fmtTime(date: Date | string | null | undefined): string {
		if (!date) return '-';
		return new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
	}

	function fmtRemaining(ms: number): string {
		const abs = Math.abs(ms);
		const totalMinutes = Math.floor(abs / 60000);
		const h = Math.floor(totalMinutes / 60);
		const m = totalMinutes % 60;
		const label = h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
		return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
	}

	const claimRemainingMs = $derived(
		data.detail?.report.claimedExpiresAt
			? new Date(data.detail.report.claimedExpiresAt).getTime() - Date.now()
			: null
	);
</script>

<svelte:head>
	<title>Peta Laporan — Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<div class="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between">
		<div>
			<h1 class="text-2xl font-extrabold text-ink">Peta Laporan</h1>
			<p class="mt-1 text-sm text-muted">Sebaran laporan aktif di wilayah Banten. Klik pin untuk melihat detail.</p>
		</div>
		<div class="flex flex-wrap gap-2">
			<Chip tone="amber">Triage</Chip>
			<Chip tone="sky">Valid</Chip>
			<Chip tone="brand">Selesai</Chip>
		</div>
	</div>

	{#if form?.message}
		<div
			class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok
				? 'border-emerald-200 bg-emerald-50 text-emerald-800'
				: 'border-rose-200 bg-rose-50 text-rose-700'}"
		>
			{form.message}
		</div>
	{/if}

	<div class="grid gap-5 xl:grid-cols-[1.5fr_1fr]">
		<Card class="p-4">
			{#if pins.length === 0}
				<EmptyState title="Belum ada laporan aktif" description="Laporan baru akan muncul sebagai pin di peta." />
			{:else}
				<MapView {pins} height="560px" onpinclick={(id) => goto(`/petugas/peta?id=${id}`)} />
			{/if}
			<div class="mt-3 flex flex-wrap gap-3 text-[11px] font-semibold text-[#52625b]">
				<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-amber-500"></span>Dilaporkan (triage)</span>
				<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-blue-500"></span>Valid (siap di-claim)</span>
				<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-violet-500"></span>Di-claim</span>
				<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-orange-500"></span>Menunggu verifikasi</span>
				<span class="inline-flex items-center gap-1"><span class="h-2 w-2 rounded-full bg-rose-600"></span>Overdue verifikasi</span>
			</div>
		</Card>

		<div>
			{#if data.detail}
				{@const report = data.detail.report}
				<Card class="p-5">
					<div class="flex items-start justify-between gap-3">
						<div>
							<p class="text-xs font-bold text-muted uppercase">#{report.id}</p>
							<h2 class="mt-1 text-lg leading-tight font-extrabold text-ink">{report.title}</h2>
							<p class="mt-1 text-xs text-muted">
								Pelapor: {data.detail.reporterName} · {report.placeLabel ?? '-'}
							</p>
						</div>
						<a href="/petugas/peta" class="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-muted hover:bg-surface">
							Tutup
						</a>
					</div>

					<div class="mt-3 flex flex-wrap items-center gap-2">
						<StatusBadge status={report.status} autoVerified={report.autoVerified} />
						{#if report.needsManualBracket}
							<Chip tone="amber">Butuh bracket manual</Chip>
						{/if}
						{#if data.detail.claimedByUser}
							<Chip tone="neutral">Pembersih: {data.detail.claimedByUser.name}</Chip>
						{/if}
					</div>

					<p class="mt-3 text-sm text-[#52625b]">{report.description ?? 'Tanpa deskripsi.'}</p>
					<p class="mt-2 text-xs text-muted">
						GPS: {report.lat.toFixed(5)}, {report.lng.toFixed(5)} · dibuat {fmtTime(report.createdAt)}
					</p>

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
							<a
								href={`/petugas/triage?id=${report.id}`}
								class="inline-flex items-center rounded-2xl bg-brand-600 px-4 py-3 text-sm font-bold text-white hover:bg-brand-700"
							>
								Buka di Triage
							</a>
						{:else if report.status === 'valid'}
							<form method="POST" action="?/claim">
								<input type="hidden" name="reportId" value={report.id} />
								<Button type="submit" full>Klaim & Bersihkan</Button>
							</form>
						{:else if report.status === 'claimed'}
							<div class="space-y-2 rounded-2xl bg-surface p-3 text-xs">
								<p class="font-semibold text-ink">
									Sudah di-claim oleh {data.detail.claimedByUser?.name ?? '-'}
								</p>
								{#if claimRemainingMs != null}
									<p class="text-muted">Sisa waktu claim: {fmtRemaining(claimRemainingMs)}</p>
								{/if}
								{#if data.detail.claimedByUser?.id === data.user.id}
									<a class="font-bold text-brand-700" href="/petugas/tugas">Buka Tugas Saya →</a>
								{/if}
							</div>
						{:else if report.status === 'cleaned' || report.status === 'overdue_verification'}
							<a
								href={`/petugas/verifikasi?id=${report.id}`}
								class="inline-flex items-center rounded-2xl bg-brand-600 px-4 py-3 text-sm font-bold text-white hover:bg-brand-700"
							>
								Buka Verifikasi
							</a>
						{:else}
							<p class="rounded-2xl bg-surface px-3 py-2 text-xs text-muted">
								Laporan berstatus <span class="font-bold text-ink">{report.status}</span> — tidak ada aksi lapangan.
							</p>
						{/if}
					</div>
				</Card>
			{:else}
				<Card class="p-6">
					<h3 class="text-lg font-extrabold text-ink">Detail laporan</h3>
					<p class="mt-1 text-sm text-muted">
						Klik pin di peta untuk melihat detail laporan dan aksi cepat sesuai status.
					</p>
					<div class="mt-4 space-y-2">
						{#each ['reported', 'valid', 'claimed', 'cleaned', 'overdue_verification'] as status}
							{@const count = data.rows.filter((r) => r.status === status).length}
							<div class="flex items-center justify-between rounded-xl bg-surface px-3 py-2 text-sm">
								<span class="font-semibold text-ink">{status}</span>
								<span class="font-extrabold text-brand-700">{count}</span>
							</div>
						{/each}
					</div>
				</Card>
			{/if}
		</div>
	</div>
</div>
