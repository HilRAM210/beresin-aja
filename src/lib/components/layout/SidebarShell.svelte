<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Leaf, Menu, X } from '@lucide/svelte';

	let {
		nav,
		children
	}: {
		nav: Array<{ href: string; label: string; icon: Component; badge?: string }>;
		children?: Snippet;
	} = $props();

	let drawerOpen = $state(false);

	function isActive(href: string): boolean {
		const p = page.url.pathname;
		return href.endsWith('/') && href.length > 1
			? p.startsWith(href.slice(0, -1))
			: p === href || p.startsWith(href + '/');
	}

	const pageTitle = $derived(
		nav.find((n) => isActive(n.href))?.label ?? 'Dashboard'
	);
</script>

<div class="flex min-h-screen bg-[#f3f8f6]">
	<!-- Overlay mobile -->
	{#if drawerOpen}
		<button
			type="button"
			class="fixed inset-0 z-50 bg-[rgba(20,35,27,0.28)] lg:hidden"
			onclick={() => (drawerOpen = false)}
			aria-label="Tutup menu"
		></button>
	{/if}

	<!-- SIDEBAR -->
	<aside
		class="fixed inset-y-0 left-0 z-60 flex w-[280px] flex-col border-r border-line bg-white transition-transform lg:static lg:translate-x-0 {drawerOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<div class="flex items-center justify-between gap-4 border-b border-[#eef4f1] px-6 py-6">
			<div class="flex items-center gap-3">
				<div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-soft">
					<Leaf size={22} />
				</div>
				<div>
					<p class="text-[11px] font-extrabold tracking-[0.14em] text-brand-700 uppercase">Banten</p>
					<h1 class="text-xl leading-tight font-extrabold text-ink">Beresin Aja</h1>
				</div>
			</div>
			<button
				class="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-muted lg:hidden"
				onclick={() => (drawerOpen = false)}
				aria-label="Tutup menu"
			>
				<X size={18} />
			</button>
		</div>

		<nav class="flex-1 space-y-1 overflow-y-auto px-4 py-4">
			{#each nav as item (item.href)}
				<a
					href={item.href}
					class="flex w-full items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition-colors {isActive(
						item.href
					)
						? 'bg-brand-600 text-white shadow-soft'
						: 'text-[#5f7068] hover:bg-surface hover:text-ink'}"
					onclick={() => (drawerOpen = false)}
				>
					<item.icon size={20} />
					<span>{item.label}</span>
					{#if item.badge}
						<span class="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">
							{item.badge}
						</span>
					{/if}
				</a>
			{/each}
		</nav>

		<div class="border-t border-[#eef4f1] p-4">
			<div class="rounded-2xl border border-line bg-surface p-4">
				<p class="text-xs font-semibold text-muted">Wilayah operasional</p>
				<p class="text-sm font-bold text-ink">Provinsi Banten</p>
			</div>
		</div>
	</aside>

	<!-- KONTEN -->
	<div class="min-w-0 flex-1">
		<header class="sticky top-0 z-40 border-b border-[#eef4f1] bg-white/92 px-5 py-4 backdrop-blur-[10px]">
			<div class="flex items-center gap-3">
				<button
					class="flex h-10 w-10 items-center justify-center rounded-xl border border-line text-muted lg:hidden"
					onclick={() => (drawerOpen = true)}
					aria-label="Buka menu"
				>
					<Menu size={18} />
				</button>
				<h2 class="text-xl font-extrabold text-ink">{pageTitle}</h2>
			</div>
		</header>
		<main class="p-5 lg:p-8">
			{@render children?.()}
		</main>
	</div>
</div>
