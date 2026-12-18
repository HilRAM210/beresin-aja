<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		meta,
		done = false,
		children
	}: {
		title: string;
		meta?: string;
		done?: boolean;
		children?: Snippet;
	} = $props();
</script>

<div class="relative">
	<span
		class="absolute -left-[27px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white {done
			? 'bg-brand-500'
			: 'bg-line'}"
	></span>
	<p class="text-sm font-bold text-ink">{title}</p>
	{#if meta}
		<p class="text-xs text-muted">{meta}</p>
	{/if}
	{#if children}
		<div class="mt-1">{@render children?.()}</div>
	{/if}
</div>
