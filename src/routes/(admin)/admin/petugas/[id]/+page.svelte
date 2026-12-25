<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { ACCOUNT_BLOCK_ACTIONS, ACCOUNT_BLOCK_STATE, roleLabel } from '#lib/labels';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const person = $derived(data.person);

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
</script>

<svelte:head>
	<title>Detail Akun - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title={person.name}
		subtitle="{roleLabel(person.role)} · {person.area ?? '-'}"
	>
		{#snippet actions()}
			<Button href="/admin/petugas" variant="secondary" size="sm">Kembali ke daftar</Button>
		{/snippet}
	</PageHeader>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 lg:grid-cols-2">
		<div class="min-w-0 space-y-4">
			<div class="min-w-0">
				<h2 class="text-base leading-snug font-extrabold break-words text-ink">{person.name}</h2>
				<p class="text-xs break-words text-muted">{person.email}</p>
			</div>

			<div class="flex flex-wrap items-center gap-2">
				<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{roleLabel(person.role)}</Chip>
				<Chip tone="neutral">Klaim aktif: {person.activeClaims}</Chip>
				<Chip tone="neutral">Verifikasi: {person.verificationCount}</Chip>
			</div>

			<form method="POST" action="?/update" use:enhance class="space-y-3">
				<input type="hidden" name="id" value={person.id} />
				<div class="text-sm font-bold text-ink">Ubah data akun</div>
				<Field label="Nama"><input name="name" value={person.name} required /></Field>
				<Field label="Area kerja (opsional)"><input name="area" value={person.area ?? ''} placeholder="Mis. Serang Kota" /></Field>
				<Button type="submit" size="sm">Simpan perubahan</Button>
			</form>
		</div>

		<div class="space-y-4 lg:sticky lg:top-24">
			<div class="flex flex-wrap items-center gap-2">
				<Chip tone={person.isBlocked ? 'rose' : 'emerald'}>
					{person.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
				</Chip>
			</div>

			<form
				method="POST"
				action="?/toggleBlock"
				use:enhance={enhanceBlock}
				bind:this={blockFormEl}
				class="space-y-3 rounded-2xl border border-line p-4"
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
	</div>
</div>

<ConfirmDialog
	open={blockConfirmOpen}
	title={person.isBlocked ? 'Buka blokir akun ini?' : 'Blokir akun ini?'}
	consequence={person.isBlocked ? 'Akun bisa kembali bekerja.' : 'Akun tidak bisa masuk atau menerima tugas.'}
	confirmLabel={person.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
	tone={person.isBlocked ? 'primary' : 'danger'}
	onconfirm={confirmBlock}
	onclose={() => (blockConfirmOpen = false)}
/>
