<script lang="ts">
	import type { Snippet } from 'svelte';
	import { X } from '@lucide/svelte';

	let {
		open = false,
		variant = 'sheet',
		title,
		onclose,
		children
	}: {
		open?: boolean;
		/** `sheet` = bottom sheet mobile (gaya prototype user); `center` = dialog desktop. */
		variant?: 'sheet' | 'center';
		title?: string;
		onclose?: () => void;
		children?: Snippet;
	} = $props();
</script>

{#if open}
	<button
		type="button"
		class="fixed inset-0 z-80 flex items-end justify-center bg-[rgba(20,35,27,0.35)] sm:items-center"
		onclick={() => onclose?.()}
		aria-label="Tutup dialog"
	></button>
	<div
		class="pointer-events-none fixed inset-0 z-80 flex items-end justify-center sm:items-center {variant ===
		'sheet'
			? 'px-0'
			: 'px-5'}"
	>
		<div
			class="pointer-events-auto w-full overflow-auto bg-white {variant === 'sheet'
				? 'max-h-[88vh] rounded-t-[28px] pb-[calc(20px+env(safe-area-inset-bottom,0px))]'
				: 'max-h-[90vh] max-w-[640px] rounded-3xl'} p-5"
		>
			<div class="mb-3 flex items-center justify-between gap-3">
				{#if title}
					<h3 class="text-xl font-extrabold text-ink">{title}</h3>
				{/if}
				<button
					class="ml-auto flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted"
					onclick={() => onclose?.()}
					aria-label="Tutup"
				>
					<X size={18} />
				</button>
			</div>
			{@render children?.()}
		</div>
	</div>
{/if}
