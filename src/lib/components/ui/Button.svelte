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
		/** `outline` deprecated — alias `secondary`. */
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
		danger: 'bg-white text-rose-600 border border-rose-200 hover:bg-rose-50',
		warn: 'bg-white text-orange-700 border border-orange-200 hover:bg-orange-50'
	};

	// `sm` tetap minimal 44px tinggi (target sentuh, WS3).
	const sizes: Record<string, string> = {
		sm: 'min-h-11 px-3.5 py-2 text-xs rounded-xl gap-1.5 whitespace-nowrap',
		md: 'min-h-12 px-5 py-3.5 text-sm rounded-2xl gap-2'
	};

	const resolvedVariant = $derived(variant === 'outline' ? 'secondary' : variant);

	const baseCls = $derived(
		`inline-flex max-w-full min-w-0 items-center justify-center text-center leading-snug font-bold transition-colors disabled:pointer-events-none disabled:opacity-50 ${variants[resolvedVariant]} ${sizes[size]} ${full ? 'w-full' : ''}`
	);

	function handleClick(e: MouseEvent) {
		if (disabled) {
			e.preventDefault();
			return;
		}
		onclick?.(e);
	}
</script>

{#if href}
	<a
		{href}
		onclick={handleClick}
		aria-disabled={disabled || undefined}
		class="{baseCls} {disabled ? 'pointer-events-none opacity-50' : ''}"
	>
		{@render children?.()}
	</a>
{:else}
	<button {type} {disabled} onclick={handleClick} class={baseCls}>
		{@render children?.()}
	</button>
{/if}
