<script lang="ts">
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import { roleLabel } from '#lib/labels';

	let {
		user
	}: {
		user: {
			name: string;
			email: string;
			role: string;
			reputation: number;
		};
	} = $props();

	/** Penjelasan reputasi disesuaikan per peran — warga & petugas punya mekanisme berbeda. */
	const REPUTATION_HINTS: Record<string, string> = {
		user: 'Reputasi naik saat laporanmu dinyatakan bersih, turun bila laporan ditandai tidak sah.',
		petugas:
			'Reputasi mencerminkan kualitas tugas yang kamu tangani. Semakin tinggi, semakin dipercaya menangani laporan.',
		admin: 'Reputasi mencerminkan kualitas tindakan administratif yang kamu lakukan.'
	};

	const initials = $derived(
		user.name
			.split(/\s+/)
			.map((w) => w[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);

	const reputationHint = $derived(REPUTATION_HINTS[user.role] ?? REPUTATION_HINTS.user);
</script>

<div class="space-y-4">
	<Card class="p-5">
		<div class="flex items-center gap-4">
			<div class="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-brand-200 bg-brand-100 text-xl font-extrabold text-brand-800">
				{initials}
			</div>
			<div class="min-w-0 flex-1">
				<p class="truncate text-lg font-extrabold text-ink">{user.name}</p>
				<p class="truncate text-sm text-muted">{user.email}</p>
				<div class="mt-2 flex flex-wrap items-center gap-2">
					<span class="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700">
						{roleLabel(user.role)}
					</span>
					<span class="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
						Reputasi {user.reputation}
					</span>
				</div>
			</div>
		</div>
	</Card>

	<Card class="p-5">
		<div class="flex items-center justify-between">
			<h3 class="font-bold text-ink">Reputasi</h3>
			<span class="text-sm font-bold text-brand-700 tabular-nums">{user.reputation} / 100</span>
		</div>
		<div class="mt-3 h-3 w-full overflow-hidden rounded-full bg-line">
			<div
				class="h-full rounded-full bg-gradient-to-r from-brand-500 to-brand-600"
				style="width: {user.reputation}%"
			></div>
		</div>
		<p class="mt-3 text-xs text-muted">{reputationHint}</p>
	</Card>

	<Card class="p-5">
		<h3 class="font-bold text-ink">Akun</h3>
		<div class="mt-3">
			<form method="POST" action="/logout">
				<Button type="submit" variant="danger" full>Keluar</Button>
			</form>
		</div>
	</Card>
</div>
