<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { toneClasses, type Tone } from './tones';

	let {
		label,
		value,
		hint = '',
		icon,
		tone = 'brand',
		href,
		badge,
		class: klass = ''
	}: {
		label: string;
		value: string | number;
		hint?: string;
		icon?: Component<{ size?: number | string; class?: string }>;
		tone?: Tone;
		href?: string;
		badge?: Snippet;
		class?: string;
	} = $props();

	const toneCls = $derived(toneClasses[tone] ?? toneClasses.brand);
	const baseCls = $derived(
		'block h-full rounded-3xl border border-line bg-white p-4 shadow-card transition-shadow ' +
			(href ? 'hover:-translate-y-0.5 hover:shadow-soft' : '')
	);
</script>

{#snippet content()}
	<div class="flex items-start gap-3">
		{#if icon}
			{@const Icon = icon}
			<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl {toneCls.icon}">
				<Icon size={18} />
			</span>
		{/if}
		<div class="min-w-0 flex-1">
			<div class="flex items-center justify-between gap-2">
				<p class="truncate text-xs font-semibold text-muted" title={label}>{label}</p>
				{#if badge}{@render badge()}{/if}
			</div>
			<p class="mt-0.5 text-2xl leading-tight font-extrabold text-ink tabular-nums">{value}</p>
			{#if hint}
				<p class="mt-1 truncate text-[11px] text-muted" title={hint}>{hint}</p>
			{/if}
		</div>
	</div>
{/snippet}

{#if href}
	<a {href} class="{baseCls} {klass}">{@render content()}</a>
{:else}
	<div class="{baseCls} {klass}">{@render content()}</div>
{/if}
