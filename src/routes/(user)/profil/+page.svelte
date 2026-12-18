<script lang="ts">
	import Card from '#lib/components/ui/Card.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const roleLabels: Record<string, string> = {
		user: 'Warga',
		petugas: 'Petugas',
		admin: 'Admin'
	};

	const initials = $derived(
		data.user.name
			.split(/\s+/)
			.map((w) => w[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);
</script>

<svelte:head>
	<title>Profil — Beresin Aja</title>
</svelte:head>

<div class="space-y-4">
	<Card class="p-5">
		<div class="flex items-center gap-4">
			<div class="flex h-16 w-16 items-center justify-center rounded-2xl border border-brand-200 bg-brand-100 text-xl font-extrabold text-brand-800">
				{initials}
			</div>
			<div class="min-w-0 flex-1">
				<p class="truncate text-lg font-extrabold text-ink">{data.user.name}</p>
				<p class="truncate text-sm text-muted">{data.user.email}</p>
				<div class="mt-2 flex items-center gap-2">
					<span class="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">
						{roleLabels[data.user.role] ?? data.user.role}
					</span>
					<span class="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
						Reputasi {data.user.reputation}
					</span>
				</div>
			</div>
		</div>
	</Card>

	<Card class="p-5">
		<div class="flex items-center justify-between">
			<h3 class="font-bold text-ink">Level reputasi</h3>
			<span class="text-sm font-bold text-brand-700">{data.user.reputation} / 100</span>
		</div>
		<div class="mt-3 h-3 w-full overflow-hidden rounded-full bg-[#e9efec]">
			<div
				class="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600"
				style="width: {data.user.reputation}%"
			></div>
		</div>
		<p class="mt-3 text-xs text-muted">
			Reputasi naik saat laporanmu tervalidasi bersih, turun jika laporan tidak valid.
		</p>
	</Card>

	<Card class="p-5">
		<h3 class="font-bold text-ink">Pengaturan cepat</h3>
		<div class="mt-3 space-y-3 text-sm">
			<p class="text-[#52625b]">Akun & keamanan — ganti password menyusul di iterasi berikutnya.</p>
			<form method="POST" action="/logout">
				<Button type="submit" variant="danger" full>Keluar</Button>
			</form>
		</div>
	</Card>
</div>
