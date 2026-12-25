<script lang="ts">
	import { enhance } from '$app/forms';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { roleLabel } from '#lib/labels';

	let {
		user,
		hasPassword = true,
		form = null
	}: {
		user: {
			name: string;
			email: string;
			role: string;
			reputation: number;
		};
		/** false = akun Google tanpa kata sandi (form ganti kata sandi disembunyikan). */
		hasPassword?: boolean;
		form?: { ok?: boolean; message?: string } | null;
	} = $props();

	let newPassword = $state('');
	let confirmPassword = $state('');
	let showSecrets = $state(false);

	const mismatch = $derived(confirmPassword.length > 0 && newPassword !== confirmPassword);
	const initials = $derived(
		user.name
			.split(/\s+/)
			.map((w) => w[0])
			.slice(0, 2)
			.join('')
			.toUpperCase()
	);

	// Sukses → toast; error tetap tampil sebagai banner.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});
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
					{#if user.role === 'user'}
						<span class="rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-700">
							Reputasi {user.reputation}
						</span>
					{/if}
				</div>
			</div>
		</div>
	</Card>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<Card class="p-5">
		<h3 class="font-bold text-ink">Nama tampilan</h3>
		<form method="POST" action="?/name" use:enhance class="mt-3">
			<Field label="Nama" required>
				<input
					name="name"
					type="text"
					value={user.name}
					minlength="2"
					maxlength="100"
					required
					autocomplete="name"
				/>
			</Field>
			<div class="mt-3">
				<Button type="submit" size="sm">Simpan Nama</Button>
			</div>
		</form>
	</Card>

	<Card class="p-5">
		<h3 class="font-bold text-ink">Kata sandi</h3>
		{#if hasPassword}
			<form method="POST" action="?/password" use:enhance class="mt-3 space-y-3">
				<Field label="Kata sandi saat ini" required>
					<input
						name="currentPassword"
						type={showSecrets ? 'text' : 'password'}
						required
						autocomplete="current-password"
					/>
				</Field>
				<Field label="Kata sandi baru" required hint="Minimal 8 karakter.">
					<input
						name="newPassword"
						type={showSecrets ? 'text' : 'password'}
						required
						minlength="8"
						autocomplete="new-password"
						bind:value={newPassword}
					/>
				</Field>
				<Field label="Ulangi kata sandi baru" required error={mismatch ? 'Konfirmasi tidak sama.' : undefined}>
					<input
						name="confirmPassword"
						type={showSecrets ? 'text' : 'password'}
						required
						minlength="8"
						autocomplete="new-password"
						bind:value={confirmPassword}
					/>
				</Field>
				<div class="flex flex-wrap items-center gap-2">
					<Button type="submit" size="sm" disabled={mismatch}>Ganti Kata Sandi</Button>
					<Button type="button" variant="secondary" size="sm" onclick={() => (showSecrets = !showSecrets)}>
						{showSecrets ? 'Sembunyikan' : 'Tampilkan'}
					</Button>
				</div>
			</form>
		{:else}
			<p class="mt-3 text-sm text-muted">
				Akun ini masuk lewat Google, jadi tidak punya kata sandi.
			</p>
		{/if}
	</Card>

	{#if user.role === 'user'}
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
			<p class="mt-3 text-xs text-muted">
				Reputasi naik saat laporanmu dinyatakan bersih, turun bila laporan ditandai tidak sah.
			</p>
		</Card>
	{/if}

	<Card class="p-5">
		<h3 class="font-bold text-ink">Akun</h3>
		<div class="mt-3">
			<form method="POST" action="/logout">
				<Button type="submit" variant="danger" full>Keluar</Button>
			</form>
		</div>
	</Card>
</div>
