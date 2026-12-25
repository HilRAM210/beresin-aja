<script lang="ts">
	import { page } from '$app/state';

	/**
	 * Tab navigasi berbasis link (Antrean Triage/Verifikasi, Klaim Aktif/Siap Diambil/Riwayat).
	 * `match` = pathname (+ query) yang membuat tab aktif; default = `href`.
	 */
	type Item = { href: string; label: string; badge?: number | string; match?: string };

	let { items }: { items: Item[] } = $props();

	const current = $derived(page.url.pathname + page.url.search);

	function isItemActive(item: Item): boolean {
		const match = item.match ?? item.href;
		return current === match;
	}
</script>

<nav class="hide-scrollbar flex gap-1 overflow-x-auto rounded-2xl border border-line bg-white p-1" aria-label="Bagian halaman">
	{#each items as item (item.href)}
		<a
			href={item.href}
			aria-current={isItemActive(item) ? 'page' : undefined}
			class="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl px-3.5 text-sm font-bold whitespace-nowrap transition-colors {isItemActive(
				item
			)
				? 'bg-brand-600 text-white shadow-soft'
				: 'text-muted hover:bg-mist hover:text-ink'}"
		>
			{item.label}
			{#if item.badge != null && item.badge !== ''}
				<span
					class="rounded-full px-1.5 py-0.5 text-[11px] font-extrabold {isItemActive(item)
						? 'bg-white/20 text-white'
						: 'bg-amber-100 text-amber-800'}"
				>
					{item.badge}
				</span>
			{/if}
		</a>
	{/each}
</nav>
