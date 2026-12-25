<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DetailDrawer from '#lib/components/ui/DetailDrawer.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Copy, Eye, EyeOff, RefreshCw, UserPlus } from '@lucide/svelte';
	import { ACCOUNT_BLOCK_ACTIONS, ACCOUNT_BLOCK_STATE, roleLabel } from '#lib/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const selected = $derived(
		data.selectedId ? (data.staff.find((p) => p.id === data.selectedId) ?? null) : null
	);

	let showPassword = $state(false);
	let passwordValue = $state('');
	let blockConfirmOpen = $state(false);
	let blockConfirmed = $state(false);
	let blockFormEl = $state<HTMLFormElement | undefined>(undefined);

	// Sukses lewat toast; error tetap tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	const enhanceBlock: SubmitFunction = ({ cancel }) => {
		if (!blockConfirmed) {
			cancel();
			blockConfirmOpen = true;
			return;
		}
		blockConfirmed = false;
	};

	function confirmBlock() {
		blockConfirmOpen = false;
		blockConfirmed = true;
		blockFormEl?.requestSubmit();
	}

	function generatePassword() {
		const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789';
		let out = '';
		for (let i = 0; i < 12; i++) out += alphabet[Math.floor(Math.random() * alphabet.length)];
		passwordValue = out;
		showPassword = true;
	}

	async function copyPassword() {
		if (!passwordValue) return;
		try {
			await navigator.clipboard.writeText(passwordValue);
			toast.show('Kata sandi disalin.');
		} catch {
			toast.show('Gagal menyalin kata sandi.');
		}
	}
</script>

<svelte:head>
	<title>Petugas & Admin - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Petugas & Admin"
		subtitle="Kelola akun petugas dan admin, area kerja, dan status akun. Selalu ada minimal satu admin aktif."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell cards class="min-w-0">
			<table>
				<thead>
					<tr>
						<th>Nama</th>
						<th>Peran</th>
						<th>Area kerja</th>
						<th>Beban kerja</th>
						<th>Status</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.staff as person (person.id)}
						<tr
							class={selected?.id === person.id ? 'cursor-pointer bg-brand-50/40' : 'cursor-pointer'}
							onclick={() => goto(`/admin/petugas?id=${person.id}`)}
						>
							<td data-label="Nama">
								<div class="font-semibold text-ink">{person.name} {person.id === data.me.id ? '(kamu)' : ''}</div>
								<div class="text-xs text-muted">{person.email}</div>
							</td>
							<td data-label="Peran">
								<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{roleLabel(person.role)}</Chip>
							</td>
							<td data-label="Area kerja" class="text-xs text-muted">{person.area ?? '-'}</td>
							<td data-label="Beban kerja" class="text-xs text-muted tabular-nums">
								<div>Klaim aktif: <span class="font-semibold text-ink">{person.activeClaims}</span></div>
								<div>Verifikasi: <span class="font-semibold text-ink">{person.verificationCount}</span></div>
							</td>
							<td data-label="Status">
								<Chip tone={person.isBlocked ? 'rose' : 'emerald'}>
									{person.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
								</Chip>
							</td>
							<td data-label="Aksi">
								<Button href={`/admin/petugas?id=${person.id}`} variant="secondary" size="sm">Detail</Button>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="6" class="p-4">
								<EmptyState title="Belum ada akun petugas atau admin" description="Tambahkan akun lewat formulir di bawah daftar ini." />
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		<DetailDrawer open={Boolean(selected)} onclose={() => goto('/admin/petugas')}>
			{#if selected}
				{@const person = selected}
				<div class="min-w-0">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="min-w-0">
							<h2 class="text-base leading-snug font-extrabold break-words text-ink">{person.name}</h2>
							<p class="text-xs break-words text-muted">{person.email}</p>
						</div>
						<Button href="/admin/petugas" variant="secondary" size="sm">Tutup</Button>
					</div>

					<div class="mt-3 flex flex-wrap items-center gap-2">
						<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{roleLabel(person.role)}</Chip>
						<Chip tone={person.isBlocked ? 'rose' : 'emerald'}>
							{person.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
						</Chip>
						<Chip tone="neutral">Klaim aktif: {person.activeClaims}</Chip>
						<Chip tone="neutral">Verifikasi: {person.verificationCount}</Chip>
					</div>

					<form method="POST" action="?/update" use:enhance class="mt-4 space-y-3">
						<input type="hidden" name="id" value={person.id} />
						<div class="text-sm font-bold text-ink">Ubah data akun</div>
						<Field label="Nama"><input name="name" value={person.name} required /></Field>
						<Field label="Area kerja (opsional)"><input name="area" value={person.area ?? ''} placeholder="Mis. Serang Kota" /></Field>
						<Button type="submit" size="sm">Simpan perubahan</Button>
					</form>

					<form
						method="POST"
						action="?/toggleBlock"
						use:enhance={enhanceBlock}
						bind:this={blockFormEl}
						class="mt-4 space-y-3 rounded-2xl border border-line p-4"
					>
						<input type="hidden" name="id" value={person.id} />
						<div class="text-sm font-bold text-ink">
							{person.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
						</div>
						<p class="text-xs text-muted">
							{person.isBlocked ? 'Akun bisa kembali bekerja.' : 'Akun tidak bisa masuk atau menerima tugas.'}
						</p>
						<Field label="Alasan (wajib)"><input name="reason" required placeholder="Tulis alasan" /></Field>
						<Button type="submit" size="sm" variant={person.isBlocked ? 'secondary' : 'danger'}>
							{person.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
						</Button>
					</form>
				</div>
			{:else}
				<p class="py-4 text-sm text-muted">Pilih salah satu akun untuk melihat detail.</p>
			{/if}
		</DetailDrawer>
	</div>

	<SectionCard
		title="Tambah Akun"
		description="Buat akun petugas atau admin baru."
		icon={UserPlus}
		tone="sky"
		bodyClass="p-5 pt-3"
	>
		<form method="POST" action="?/create" use:enhance class="grid gap-4 md:grid-cols-2">
			<Field label="Nama"><input name="name" required placeholder="Nama lengkap" /></Field>
			<Field label="Email"><input name="email" type="email" required placeholder="nama@email.com" /></Field>
			<Field label="Area kerja (opsional)"><input name="area" placeholder="Mis. Serang Kota" /></Field>
			<Field label="Peran">
				<select name="role">
					<option value="petugas">Petugas</option>
					<option value="admin">Admin</option>
				</select>
			</Field>
			<Field label="Kata sandi awal" hint="Kata sandi awal minimal 8 karakter. Sampaikan ke pemilik akun secara langsung.">
				<div class="flex items-center gap-2">
					<input
						name="password"
						type={showPassword ? 'text' : 'password'}
						minlength="8"
						required
						placeholder="Minimal 8 karakter"
						bind:value={passwordValue}
						class="field-input"
					/>
					<button
						type="button"
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:bg-surface"
						aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
						onclick={() => (showPassword = !showPassword)}
					>
						{#if showPassword}<EyeOff size={17} />{:else}<Eye size={17} />{/if}
					</button>
					<button
						type="button"
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:bg-surface"
						aria-label="Buat kata sandi acak"
						title="Buat kata sandi acak"
						onclick={generatePassword}
					>
						<RefreshCw size={17} />
					</button>
					<button
						type="button"
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line text-muted hover:bg-surface disabled:opacity-50"
						aria-label="Salin kata sandi"
						title="Salin kata sandi"
						disabled={!passwordValue}
						onclick={copyPassword}
					>
						<Copy size={17} />
					</button>
				</div>
			</Field>
			<div class="flex items-end">
				<Button type="submit">Buat akun</Button>
			</div>
		</form>
	</SectionCard>
</div>

<ConfirmDialog
	open={blockConfirmOpen}
	title={selected?.isBlocked ? 'Buka blokir akun ini?' : 'Blokir akun ini?'}
	consequence={selected?.isBlocked ? 'Akun bisa kembali bekerja.' : 'Akun tidak bisa masuk atau menerima tugas.'}
	confirmLabel={selected?.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
	tone={selected?.isBlocked ? 'primary' : 'danger'}
	onconfirm={confirmBlock}
	onclose={() => (blockConfirmOpen = false)}
/>
