<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		label,
		error,
		hint,
		required = false,
		children
	}: {
		label: string;
		error?: string;
		hint?: string;
		/** true = tampilkan penanda wajib (*) pada label. */
		required?: boolean;
		children?: Snippet;
	} = $props();
</script>

<label class="block">
	<span class="text-xs font-semibold text-muted">
		{label}{#if required}<span class="text-rose-600" aria-hidden="true"> *</span>{/if}
	</span>
	<div class="mt-1.5">
		{@render children?.()}
	</div>
	{#if hint && !error}
		<span class="mt-1 block text-xs text-muted">{hint}</span>
	{/if}
	{#if error}
		<span class="mt-1 block text-xs font-semibold text-rose-600">{error}</span>
	{/if}
</label>

<style>
	:global(label > div > input),
	:global(label > div > select),
	:global(label > div > textarea),
	:global(.field-input) {
		width: 100%;
		padding: 0.875rem 0.875rem;
		border-radius: 0.875rem;
		border: 1px solid var(--color-line);
		background: white;
		outline: none;
		font-size: 0.875rem;
	}

	:global(label > div > input:focus),
	:global(label > div > select:focus),
	:global(label > div > textarea:focus),
	:global(.field-input:focus) {
		border-color: var(--color-brand-300);
		box-shadow: 0 0 0 4px rgba(34, 168, 97, 0.1);
	}
</style>
