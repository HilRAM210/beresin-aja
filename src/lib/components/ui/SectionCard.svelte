<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import Card from './Card.svelte';
	import { toneClasses, type Tone } from './tones';

	let {
		title,
		description = '',
		icon,
		tone = 'brand',
		action,
		class: klass = '',
		bodyClass = 'p-5 pt-3',
		children
	}: {
		title: string;
		description?: string;
		icon?: Component<{ size?: number | string; class?: string }>;
		tone?: Tone;
		action?: Snippet;
		class?: string;
		bodyClass?: string;
		children?: Snippet;
	} = $props();

	const toneCls = $derived(toneClasses[tone] ?? toneClasses.brand);
</script>

<Card class="h-full overflow-hidden {klass}">
	<div class="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 px-5 pt-4 pb-1">
		<div class="flex min-w-0 flex-1 items-start gap-3">
			{#if icon}
				{@const Icon = icon}
				<span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl {toneCls.icon}">
					<Icon size={17} />
				</span>
			{/if}
			<div class="min-w-0 flex-1">
				<h2 class="line-clamp-2 text-base leading-tight font-extrabold break-words text-ink" title={title}>{title}</h2>
				{#if description}
					<p class="mt-0.5 line-clamp-2 text-xs break-words text-muted" title={description}>{description}</p>
				{/if}
			</div>
		</div>
		{#if action}
			<div class="flex shrink-0 items-center gap-2">
				{@render action()}
			</div>
		{/if}
	</div>
	<div class={bodyClass}>
		{@render children?.()}
	</div>
</Card>
