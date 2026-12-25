<script lang="ts">
	import type { Snippet } from 'svelte';
	import Modal from './Modal.svelte';
	import Button from './Button.svelte';

	/**
	 * Dialog konfirmasi untuk aksi berdampak (WS4).
	 * Selalu sebutkan dampak konkret di `consequence` — tanpa itu user tidak bisa
	 * membuat keputusan yang sadar. Overlay & Escape tidak menutup (anti salah klik).
	 */
	let {
		open = false,
		title,
		consequence,
		confirmLabel = 'Lanjutkan',
		cancelLabel = 'Batal',
		tone = 'danger',
		onconfirm,
		onclose,
		children
	}: {
		open?: boolean;
		title: string;
		/** Dampak konkret dari aksi, mis. "Poin pelapor 50 akan dibatalkan." */
		consequence: string;
		confirmLabel?: string;
		cancelLabel?: string;
		tone?: 'danger' | 'primary';
		onconfirm: () => void;
		onclose: () => void;
		children?: Snippet;
	} = $props();
</script>

<Modal {open} variant="center" {title} {onclose} dismissible={false}>
	<p class="text-sm leading-relaxed text-muted">{consequence}</p>
	{#if children}
		<div class="mt-3">
			{@render children()}
		</div>
	{/if}
	<div class="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
		<Button variant="secondary" onclick={onclose}>{cancelLabel}</Button>
		<Button variant={tone === 'danger' ? 'danger' : 'primary'} onclick={onconfirm}>
			{confirmLabel}
		</Button>
	</div>
</Modal>
