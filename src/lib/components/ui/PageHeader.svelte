<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		eyebrow = '',
		title,
		subtitle = '',
		actions,
		class: klass = ''
	}: {
		eyebrow?: string;
		title: string;
		subtitle?: string;
		actions?: Snippet;
		class?: string;
	} = $props();
</script>

<div class="flex flex-wrap items-start justify-between gap-3 {klass}">
	<div class="min-w-0">
		{#if eyebrow}
			<p class="text-[10px] font-bold tracking-[0.12em] text-brand-700 uppercase">{eyebrow}</p>
		{/if}
		<h1 class="mt-0.5 text-[22px] leading-tight font-extrabold text-ink sm:text-2xl">{title}</h1>
		{#if subtitle}
			<p class="mt-1 line-clamp-2 max-w-2xl text-[13px] leading-relaxed break-words text-muted" title={subtitle}>{subtitle}</p>
		{/if}
	</div>
	{#if actions}
		<div class="flex flex-wrap items-center gap-2">
			{@render actions()}
		</div>
	{/if}
</div>
