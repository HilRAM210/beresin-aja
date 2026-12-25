<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import Card from './Card.svelte';

	let {
		children,
		bare = false,
		stickyFirst = false,
		cards = false,
		class: klass = ''
	}: {
		children?: Snippet;
		/** true = hanya wrapper overflow tanpa Card (dipakai di dalam SectionCard) */
		bare?: boolean;
		/** Kolom pertama menempel saat scroll horizontal. */
		stickyFirst?: boolean;
		/**
		 * true = di bawah 768px tabel dirender jadi kartu per baris (WS3).
		 * Sel `<td>` perlu `data-label="Nama Kolom"` untuk menampilkan kepala kolom.
		 */
		cards?: boolean;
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
			class="table-shell overflow-x-auto overscroll-x-contain {stickyFirst
				? 'sticky-first'
				: ''} {cards ? 'cards' : ''}"
		>
			{@render children?.()}
		</div>
		{#if canLeft && !cards}
			<div class="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-white to-transparent"></div>
		{/if}
		{#if canRight && !cards}
			<div class="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-white to-transparent"></div>
			<span
				class="pointer-events-none absolute right-2 bottom-2 rounded-full border border-line bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-muted shadow-card"
			>
				Geser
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
		scrollbar-color: var(--color-rail) transparent;
	}

	.table-shell::-webkit-scrollbar {
		height: 8px;
	}

	.table-shell::-webkit-scrollbar-track {
		background: transparent;
	}

	.table-shell::-webkit-scrollbar-thumb {
		background: var(--color-rail);
		border-radius: 999px;
	}

	.table-shell :global(table) {
		width: 100%;
		border-collapse: collapse;
		font-size: 0.875rem;
	}

	.table-shell :global(thead) {
		background: var(--color-surface);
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
		background: var(--color-surface);
	}

	/* Mode kartu: di HP tiap <tr> jadi kartu vertikal dengan label kolom. */
	@media (max-width: 767px) {
		.table-shell.cards :global(table),
		.table-shell.cards :global(tbody),
		.table-shell.cards :global(tr),
		.table-shell.cards :global(td) {
			display: block;
			width: 100%;
		}

		.table-shell.cards :global(thead) {
			display: none;
		}

		.table-shell.cards :global(tbody tr) {
			border-top: 1px solid var(--color-line);
			padding: 0.5rem 0;
		}

		.table-shell.cards :global(tbody tr:first-child) {
			border-top: 0;
		}

		.table-shell.cards :global(td) {
			display: flex;
			align-items: baseline;
			justify-content: space-between;
			gap: 0.75rem;
			border: 0;
			padding: 0.35rem 0.75rem;
			text-align: right;
		}

		.table-shell.cards :global(td::before) {
			content: attr(data-label);
			font-size: 11px;
			font-weight: 700;
			letter-spacing: 0.04em;
			text-transform: uppercase;
			color: var(--color-muted);
			text-align: left;
			flex-shrink: 0;
		}

		.table-shell.cards :global(td:not([data-label])::before) {
			content: none;
		}
	}

	.table-shell.sticky-first :global(th:first-child),
	.table-shell.sticky-first :global(td:first-child) {
		position: sticky;
		left: 0;
		z-index: 10;
		box-shadow: 1px 0 0 var(--color-line);
	}

	.table-shell.sticky-first :global(th:first-child) {
		background: var(--color-surface);
	}

	.table-shell.sticky-first :global(td:first-child) {
		background: white;
	}

	.table-shell.sticky-first :global(tbody tr:hover td:first-child) {
		background: var(--color-surface);
	}

	/* Di mode kartu tidak ada scroll horizontal → sticky tidak perlu. */
	.table-shell.cards.sticky-first :global(td:first-child) {
		position: static;
		box-shadow: none;
	}
</style>
