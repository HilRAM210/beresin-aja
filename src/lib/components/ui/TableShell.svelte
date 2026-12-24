<script lang="ts">
	import type { Snippet } from 'svelte';
	import Card from './Card.svelte';

	let {
		children,
		bare = false,
		class: klass = ''
	}: {
		children?: Snippet;
		/** true = hanya wrapper overflow tanpa Card (dipakai di dalam SectionCard) */
		bare?: boolean;
		class?: string;
	} = $props();
</script>

{#if bare}
	<div class="table-shell overflow-x-auto {klass}">
		{@render children?.()}
	</div>
{:else}
	<Card class="overflow-hidden {klass}">
		<div class="table-shell overflow-x-auto">
			{@render children?.()}
		</div>
	</Card>
{/if}

<style>
	.table-shell :global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}

	.table-shell :global(thead) {
		background: #f6faf8;
		text-align: left;
	}

	.table-shell :global(th) {
		padding: 0.75rem 1rem;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-muted);
		white-space: nowrap;
	}

	.table-shell :global(td) {
		padding: 0.875rem 1rem;
		border-top: 1px solid var(--color-line);
		vertical-align: top;
	}

	.table-shell :global(tbody tr) {
		transition: background-color 0.12s ease;
	}

	.table-shell :global(tbody tr:hover) {
		background: #fafdfb;
	}
</style>
