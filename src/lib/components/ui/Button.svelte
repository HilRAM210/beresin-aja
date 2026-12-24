<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		type = 'button',
		variant = 'primary',
		size = 'md',
		full = false,
		disabled = false,
		href,
		onclick,
		children
	}: {
		type?: 'button' | 'submit' | 'reset';
		variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'warn';
		size?: 'sm' | 'md';
		full?: boolean;
		disabled?: boolean;
		href?: string;
		onclick?: (e: MouseEvent) => void;
		children?: Snippet;
	} = $props();

	const variants: Record<string, string> = {
		primary: 'bg-brand-600 text-white shadow-soft hover:bg-brand-700',
		secondary: 'bg-white text-ink border border-line hover:bg-surface',
		outline: 'bg-white text-[#52625b] border border-line hover:bg-surface',
		danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
		warn: 'bg-white text-orange-700 border border-orange-200 hover:bg-orange-50'
	};

	const sizes: Record<string, string> = {
		sm: 'px-3 py-2 text-xs rounded-xl gap-1.5 whitespace-nowrap',
		md: 'px-5 py-3.5 text-sm rounded-2xl gap-2'
	};

	const baseCls = $derived(
		`inline-flex max-w-full min-w-0 items-center justify-center text-center leading-snug font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${full ? 'w-full' : ''}`
	);
</script>

{#if href}
	<a {href} {onclick} class={baseCls}>
		{@render children?.()}
	</a>
{:else}
	<button {type} {disabled} {onclick} class={baseCls}>
		{@render children?.()}
	</button>
{/if}
