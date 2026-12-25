<script lang="ts">
	import { X } from '@lucide/svelte';

	/**
	 * Lightbox sederhana untuk foto bukti (WS3).
	 * Pakai: `let src = $state<string | null>(null)` lalu `<Lightbox bind:src />`
	 * dan set `src` dari klik foto.
	 */
	let { src = $bindable<string | null>(null) }: { src?: string | null } = $props();

	function close() {
		src = null;
	}

	function onKeydown(e: KeyboardEvent) {
		if (e.key === 'Escape') close();
	}
</script>

<svelte:window onkeydown={onKeydown} />

{#if src}
	<button
		type="button"
		class="fixed inset-0 z-90 flex items-center justify-center bg-[rgba(20,35,27,0.88)] p-4"
		onclick={close}
		aria-label="Tutup foto"
	></button>
	<div class="pointer-events-none fixed inset-0 z-90 flex items-center justify-center p-4">
		<img
			{src}
			alt="Foto ukuran penuh"
			class="pointer-events-auto max-h-full max-w-full rounded-2xl object-contain shadow-soft"
		/>
		<button
			type="button"
			class="pointer-events-auto absolute top-4 right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-ink"
			onclick={close}
			aria-label="Tutup"
		>
			<X size={20} />
		</button>
	</div>
{/if}
