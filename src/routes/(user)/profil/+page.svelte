<script lang="ts">
	import { enhance } from '$app/forms';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import {
		Check,
		ChevronRight,
		Clock,
		Gift,
		LogOut,
		Settings,
		ShieldCheck,
		Sparkles
	} from '@lucide/svelte';
	import {
		LEDGER_ROLE_LABELS,
		LEDGER_STATE_LABELS,
		formatNumber,
		formatRemaining,
		formatSignedPoints,
		timeAgo
	} from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const roleLabels: Record<string, string> = { user: 'Warga', petugas: 'Petugas', admin: 'Admin' };
	const initials = $derived(
		data.user.name
			.split(/\s+/)
			.map((w) => w[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);

	const roleRows = $derived.by(() => {
		const out: Array<{ key: string; label: string; available: number; pending: number }> = [];
		for (const role of ['reporter', 'cleaner', 'verifier']) {
			const entry = data.summary.byRole[role];
			if (!entry) continue;
			out.push({
				key: role,
				label: LEDGER_ROLE_LABELS[role],
				available: entry.available,
				pending: entry.pending
			});
		}
		return out;
	});

	const ledgerIcon = (role: string) =>
		role === 'cleaner' ? Check : role === 'verifier' ? ShieldCheck : role === 'redemption' ? Gift : Sparkles;
</script>

<svelte:head>
	<title>Profil — Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<h2 class="text-2xl font-extrabold text-ink">Profil</h2>
	<p class="mt-1 text-sm text-muted">Reputasi, poin, dan riwayat kontribusimu.</p>

	<Card class="mt-5 p-5">
		<div class="flex items-center gap-4">
			<div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-brand-200 bg-brand-100 text-xl font-extrabold text-brand-800">
				{initials}
			</div>
			<div class="min-w-0 flex-1">
				<p class="truncate text-lg font-extrabold text-ink">{data.user.name}</p>
				<p class="truncate text-sm text-muted">{data.user.email}</p>
				<div class="mt-2 flex flex-wrap items-center gap-2">
					<Chip tone="brand">{roleLabels[data.user.role] ?? data.user.role}</Chip>
					<Chip tone="amber">Reputasi {data.user.reputation}</Chip>
				</div>
			</div>
		</div>
	</Card>

	<!-- Poin -->
	<div class="mt-4 grid grid-cols-2 gap-3">
		<Card class="p-4">
			<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Poin tersedia</p>
			<p class="mt-1 text-2xl font-extrabold text-brand-700 tabular-nums">
				{formatNumber(data.summary.balance.available)}
			</p>
			<p class="mt-1 text-xs text-muted">Siap ditukar voucher</p>
			<a href="/voucher" class="mt-2 inline-flex items-center gap-1 text-xs font-bold text-brand-700">
				Tukar poin <ChevronRight size={12} />
			</a>
		</Card>
		<Card class="p-4">
			<p class="text-[11px] font-bold tracking-wide text-muted uppercase">Poin pending</p>
			<p class="mt-1 text-2xl font-extrabold text-amber-600 tabular-nums">
				{formatNumber(data.summary.balance.pending)}
			</p>
			<p class="mt-1 text-xs text-muted">Menunggu verified clean</p>
		</Card>
	</div>

	{#if roleRows.length > 0}
		<Card class="mt-4 p-4">
			<h3 class="text-sm font-bold text-ink">Rincian poin per peran</h3>
			<div class="mt-3 space-y-2">
				{#each roleRows as row (row.key)}
					<div class="flex items-center justify-between gap-3 text-sm">
						<span class="text-[#52625b]">{row.label}</span>
						<span class="shrink-0 tabular-nums">
							<span class="font-bold text-brand-700">{formatNumber(row.available)} tersedia</span>
							{#if row.pending > 0}
								<span class="text-muted"> · {formatNumber(row.pending)} pending</span>
							{/if}
						</span>
					</div>
				{/each}
			</div>
		</Card>
	{/if}

	<!-- Reputasi -->
	<Card class="mt-4 p-4">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="font-bold text-ink">Level reputasi</h3>
			<span class="text-sm font-bold text-brand-700">{data.user.reputation} / 100</span>
		</div>
		<div class="h-3 w-full overflow-hidden rounded-full bg-[#e9efec]">
			<div class="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600" style={`width:${data.user.reputation}%`}></div>
		</div>
		<p class="mt-3 text-xs text-muted">
			Reputasi naik saat laporanmu tervalidasi bersih, turun jika laporan tidak valid.
			Verifikator user butuh reputasi memadai untuk check-in.
		</p>
	</Card>

	<!-- Tugas aktif -->
	{#if data.tasks.length > 0}
		<div class="mt-5">
			<div class="mb-3 flex items-center justify-between">
				<h3 class="font-extrabold text-ink">Tugas saya</h3>
				<span class="text-xs font-semibold text-muted">{data.tasks.length} klaim aktif</span>
			</div>
			<div class="space-y-3">
				{#each data.tasks as t (t.id)}
					<a href={`/laporan/${t.id}`} class="flex items-center gap-3 rounded-3xl border border-line bg-white p-4 shadow-card">
						<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
							<Clock size={18} />
						</span>
						<div class="min-w-0 flex-1">
							<p class="truncate text-sm font-semibold text-ink">{t.title}</p>
							<p class="text-xs text-muted">
								{#if t.status === 'claimed'}
									Klaim aktif · sisa {formatRemaining(t.claimRemainingMs)}
								{:else if t.status === 'cleaned'}
									Menunggu verifikasi
								{:else}
									Overdue verifikasi (antrian petugas)
								{/if}
							</p>
						</div>
						<ChevronRight size={16} class="shrink-0 text-muted" />
					</a>
				{/each}
			</div>
		</div>
	{/if}

	<!-- Riwayat kontribusi -->
	<div class="mt-5">
		<div class="mb-3 flex items-center justify-between">
			<h3 class="font-extrabold text-ink">Riwayat kontribusi</h3>
			<a href="/profil/riwayat" class="inline-flex items-center gap-1 text-sm font-bold text-brand-700">
				Lihat semua <ChevronRight size={14} />
			</a>
		</div>
		{#if data.ledger.length === 0}
			<EmptyState title="Belum ada kontribusi" description="Riwayat poin muncul setelah kamu melapor, membersihkan, atau memverifikasi laporan." />
		{:else}
			<Card class="divide-y divide-[#edf2ef]">
				{#each data.ledger.slice(0, 4) as row (row.id)}
					{@const Icon = ledgerIcon(row.role)}
					<a href={row.reportId ? `/laporan/${row.reportId}` : '/voucher'} class="flex items-center justify-between gap-3 p-4">
						<div class="flex min-w-0 items-center gap-3">
							<span
								class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {row.role === 'cleaner'
									? 'bg-brand-50 text-brand-700'
									: row.role === 'verifier'
										? 'bg-sky-50 text-sky-700'
										: row.role === 'redemption'
											? 'bg-orange-50 text-orange-700'
											: 'bg-amber-50 text-amber-700'}"
							>
								<Icon size={18} />
							</span>
							<div class="min-w-0">
								<p class="truncate text-sm font-semibold text-ink">
									{#if row.role === 'redemption'}
										Tukar voucher
									{:else if row.role === 'cleaner'}
										Membersihkan{row.reportId ? ` laporan #${row.reportId}` : ''}
									{:else if row.role === 'verifier'}
										Verifikasi{row.reportId ? ` laporan #${row.reportId}` : ''}
									{:else}
										Melaporkan{row.reportId ? ` #${row.reportId}` : ''}
									{/if}
								</p>
								<p class="truncate text-xs text-muted">
									{row.reportTitle ?? LEDGER_ROLE_LABELS[row.role]} · {LEDGER_STATE_LABELS[row.state] ?? row.state} · {timeAgo(row.createdAt)}
								</p>
							</div>
						</div>
						<span class="shrink-0 text-sm font-extrabold tabular-nums {row.points > 0 ? (row.state === 'available' ? 'text-brand-700' : row.state === 'pending' ? 'text-amber-600' : 'text-muted line-through') : 'text-orange-700'}">
							{formatSignedPoints(row.points)}
						</span>
					</a>
				{/each}
			</Card>
		{/if}
	</div>

	<!-- Pengaturan -->
	<div class="mt-4">
		<Card class="p-4">
			<h3 class="mb-3 font-bold text-ink">Pengaturan cepat</h3>
			<div class="space-y-1 text-sm">
				<a href="/profil/riwayat" class="flex w-full items-center justify-between py-2">
					<span class="text-[#52625b]">Riwayat lengkap</span>
					<ChevronRight size={16} class="text-[#7a8a82]" />
				</a>
				<a href="/voucher" class="flex w-full items-center justify-between py-2">
					<span class="text-[#52625b]">Tukar poin ke voucher</span>
					<ChevronRight size={16} class="text-[#7a8a82]" />
				</a>
				<details class="py-2">
					<summary class="flex w-full cursor-pointer list-none items-center justify-between">
						<span class="text-[#52625b]">Akun &amp; keamanan</span>
						<Settings size={16} class="text-[#7a8a82]" />
					</summary>
					<div class="mt-2 space-y-2 rounded-2xl bg-surface p-3 text-xs text-muted">
						<p>
							Masuk sebagai <b class="text-ink">{data.user.email}</b>. Sesi aktif berlaku di perangkat ini.
							Ganti password / tautkan Google menyusul di iterasi berikutnya.
						</p>
					</div>
				</details>
				<form method="POST" action="/logout" use:enhance={() => async ({ update }) => { await update(); }}>
					<button type="submit" class="flex w-full items-center justify-between py-2 text-rose-600">
						<span>Keluar</span>
						<LogOut size={16} />
					</button>
				</form>
			</div>
		</Card>
	</div>
</section>
