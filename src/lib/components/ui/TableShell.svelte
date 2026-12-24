<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import Card from './Card.svelte';

	let {
		children,
		bare = false,
		stickyFirst = false,
		class: klass = ''
	}: {
		children?: Snippet;
		/** true = hanya wrapper overflow tanpa Card (dipakai di dalam SectionCard) */
		bare?: boolean;
		/** Kolom pertama menempel saat scroll horizontal. */
		stickyFirst?: boolean;
		class?: string;
	} = $props();

	let scroller = $state<HTMLDivElement | null>(null);
	let canLeft = $state(false);
	let canRight = $state(false);

	function updateScroll() {
		const el = scroller;
		if (!el) return;
		canLeft = el.scrollLeft > 2;
		canRight = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
	}

	onMount(() => {
		updateScroll();
		const el = scroller;
		if (!el) return;
		const ro = new ResizeObserver(updateScroll);
		ro.observe(el);
		const mo = new MutationObserver(updateScroll);
		mo.observe(el, { childList: true, subtree: true, characterData: true });
		window.addEventListener('resize', updateScroll);
		return () => {
			ro.disconnect();
			mo.disconnect();
			window.removeEventListener('resize', updateScroll);
		};
	});
</script>

{#snippet tableArea()}
	<div class="relative min-w-0">
		<div
			bind:this={scroller}
			onscroll={updateScroll}
			class="table-shell overflow-x-auto overscroll-x-contain {stickyFirst ? 'sticky-first' : ''}"
		>
			{@render children?.()}
		</div>
		{#if canLeft}
			<div class="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent"></div>
		{/if}
		{#if canRight}
			<div class="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent"></div>
			<span
				class="pointer-events-none absolute right-2 bottom-2 rounded-full border border-line bg-white/95 px-2 py-0.5 text-[10px] font-semibold text-muted shadow-card"
			>
				Geser →
			</span>
		{/if}
	</div>
{/snippet}

{#if bare}
	{@render tableArea()}
{:else}
	<Card class="overflow-hidden {klass}">
		{@render tableArea()}
	</Card>
{/if}

<style>
	.table-shell {
		position: relative;
		scrollbar-width: thin;
		scrollbar-color: #cfe0d7 transparent;
	}

	.table-shell::-webkit-scrollbar {
		height: 8px;
	}

	.table-shell::-webkit-scrollbar-track {
		background: transparent;
	}

	.table-shell::-webkit-scrollbar-thumb {
		background: #cfe0d7;
		border-radius: 999px;
	}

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
		padding: 0.7rem 0.75rem;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		color: var(--color-muted);
		white-space: nowrap;
	}

	.table-shell :global(td) {
		padding: 0.75rem;
		border-top: 1px solid var(--color-line);
		vertical-align: top;
	}

	@media (min-width: 768px) {
		.table-shell :global(th),
		.table-shell :global(td) {
			padding-left: 1rem;
			padding-right: 1rem;
		}
		.table-shell :global(th) {
			padding-top: 0.75rem;
			padding-bottom: 0.75rem;
		}
		.table-shell :global(td) {
			padding-top: 0.875rem;
			padding-bottom: 0.875rem;
		}
	}

	.table-shell :global(tbody tr) {
		transition: background-color 0.12s ease;
	}

	.table-shell :global(tbody tr:hover) {
		background: #fafdfb;
	}

	.table-shell.sticky-first :global(th:first-child),
	.table-shell.sticky-first :global(td:first-child) {
		position: sticky;
		left: 0;
		z-index: 10;
		box-shadow: 1px 0 0 var(--color-line);
	}

	.table-shell.sticky-first :global(th:first-child) {
		background: #f6faf8;
	}

	.table-shell.sticky-first :global(td:first-child) {
		background: #ffffff;
	}

	.table-shell.sticky-first :global(tbody tr:hover td:first-child) {
		background: #fafdfb;
	}
</style>
