<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';

	/**
	 * Wadah panel detail master-detail (WS3):
	 * - < 2xl: bottom sheet yang terbuka saat `open` (dengan overlay; daftar tidak
	 *   "tertutup" mental karena posisi scroll tidak melompat),
	 * - ≥ 2xl: panel statis di kolom kanan (selalu tampil, isi placeholder saat tertutup).
	 */
	let {
		open = false,
		onclose,
		children
	}: {
		open?: boolean;
		onclose: () => void;
		children?: Snippet;
	} = $props();
</script>

{#if open}
	<button
		type="button"
		class="fixed inset-0 z-70 bg-[rgba(20,35,27,0.35)] 2xl:hidden"
		onclick={onclose}
		aria-label="Tutup panel detail"
	></button>
{/if}

<aside
	class="{open
		? ''
		: 'hidden 2xl:block'} fixed inset-x-0 bottom-0 z-80 max-h-[88vh] overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-soft 2xl:static 2xl:z-auto 2xl:max-h-none 2xl:overflow-visible 2xl:rounded-none 2xl:p-0 2xl:shadow-none"
>
	{#if open}
		<button
			type="button"
			class="mb-3 flex h-10 w-10 items-center justify-center rounded-xl border border-line text-muted 2xl:hidden"
			onclick={onclose}
			aria-label="Tutup"
		>
			<X size={18} />
		</button>
	{/if}
	{@render children?.()}
</aside>
