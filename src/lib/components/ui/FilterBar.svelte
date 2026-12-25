<script lang="ts">
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';

	let {
		children,
		actions,
		class: klass = ''
	}: {
		children?: Snippet;
		actions?: Snippet;
		class?: string;
	} = $props();
</script>

<Card class="p-4 {klass}">
	<div class="flex flex-wrap items-end gap-3">
		<div class="flex flex-1 flex-wrap items-end gap-3">
			{@render children?.()}
		</div>
		{#if actions}
			<div class="flex items-end gap-2">
				{@render actions()}
			</div>
		{/if}
	</div>
</Card>

<style>
	/* Input/select di dalam FilterBar otomatis seragam (dipakai halaman lewat <label> + input) */
	:global(.filter-field) {
		min-width: 160px;
		flex: 1 1 0;
	}

	:global(.filter-field input),
	:global(.filter-field select) {
		width: 100%;
		margin-top: 0.375rem;
		border-radius: 0.875rem;
		border: 1px solid var(--color-line);
		background: white;
		padding: 0.7rem 0.875rem;
		font-size: 0.875rem;
		outline: none;
	}

	:global(.filter-field input:focus),
	:global(.filter-field select:focus) {
		border-color: var(--color-brand-300);
		box-shadow: 0 0 0 4px rgba(34, 168, 97, 0.1);
	}

	:global(.filter-field > span) {
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--color-muted);
	}
</style>
