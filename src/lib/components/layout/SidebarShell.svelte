<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Bell, ChevronDown, Leaf, LogOut, Menu, Search, X } from '@lucide/svelte';

	type NavItem = { href: string; label: string; icon: Component; badge?: string };
	type NavGroup = { label: string; items: NavItem[] };

	let {
		nav,
		groups,
		subtitle = 'Ringkasan operasional dan manajemen sistem.',
		userName = 'Admin',
		userRole = 'Admin',
		children
	}: {
		nav?: NavItem[];
		groups?: NavGroup[];
		subtitle?: string;
		userName?: string;
		userRole?: string;
		children?: Snippet;
	} = $props();

	let drawerOpen = $state(false);

	const sections = $derived<NavGroup[]>(
		groups ?? (nav ? [{ label: 'Menu Utama', items: nav }] : [])
	);
	const allItems = $derived(sections.flatMap((s) => s.items));

	function isActive(href: string): boolean {
		const p = page.url.pathname;
		if (href === '/admin' || href === '/petugas') return p === href;
		return p === href || p.startsWith(href + '/');
	}

	const pageTitle = $derived(allItems.find((n) => isActive(n.href))?.label ?? 'Dashboard');
	const initials = $derived(
		userName
			.split(' ')
			.filter(Boolean)
			.slice(0, 2)
			.map((s) => s[0]?.toUpperCase() ?? '')
			.join('') || 'AD'
	);
</script>

<div class="flex min-h-screen bg-[#f3f8f6]">
	{#if drawerOpen}
		<button
			type="button"
			class="fixed inset-0 z-50 bg-[rgba(20,35,27,0.28)] lg:hidden"
			onclick={() => (drawerOpen = false)}
			aria-label="Tutup menu"
		></button>
	{/if}

	<aside
		class="fixed inset-y-0 left-0 z-60 flex w-[280px] flex-col border-r border-[#e6eeea] bg-white transition-transform lg:static lg:translate-x-0 {drawerOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<div class="flex items-center justify-between gap-4 border-b border-[#eef4f1] px-6 py-6">
			<div class="flex items-center gap-3">
				<div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-soft">
					<Leaf size={22} />
				</div>
				<div>
					<p class="text-[11px] font-extrabold tracking-[.14em] text-brand-700 uppercase">Banten</p>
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

		<nav class="flex-1 overflow-y-auto px-4 py-4">
			{#each sections as section (section.label)}
				<p class="mt-2 mb-2 px-3.5 text-[11px] font-extrabold tracking-[.12em] text-[#8a9892] uppercase first:mt-0">{section.label}</p>
				<div class="space-y-1">
					{#each section.items as item (item.href)}
						<a
							href={item.href}
							class="flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-sm font-semibold transition-all {isActive(item.href)
								? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(22,138,77,.20)]'
								: 'text-[#5f7068] hover:bg-[#f4faf7] hover:text-ink'}"
							onclick={() => (drawerOpen = false)}
						>
							<item.icon size={20} class="shrink-0" />
							<span>{item.label}</span>
							{#if item.badge}
								<span class="ml-auto rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-extrabold text-amber-800">
									{item.badge}
								</span>
							{/if}
						</a>
					{/each}
				</div>
			{/each}
		</nav>

		<div class="border-t border-[#eef4f1] p-4">
			<form method="POST" action="/logout">
				<button type="submit" class="flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-sm font-semibold text-[#5f7068] hover:bg-[#f4faf7] hover:text-rose-700">
					<LogOut size={20} />
					<span>Keluar</span>
				</button>
			</form>
		</div>
	</aside>

	<div class="min-w-0 flex-1">
		<header class="sticky top-0 z-30 border-b border-[#e6eeea] bg-[#f3f8f6]/90 backdrop-blur">
			<div class="flex items-center justify-between gap-4 px-5 py-4 lg:px-8">
				<div class="flex min-w-0 items-center gap-4">
					<button
						class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#e6eeea] bg-white text-muted lg:hidden"
						onclick={() => (drawerOpen = true)}
						aria-label="Buka menu"
					>
						<Menu size={20} />
					</button>
					<div class="min-w-0">
						<h2 class="text-2xl font-extrabold leading-tight text-ink md:text-[32px]">{pageTitle}</h2>
						<p class="mt-1 text-sm text-muted">{subtitle}</p>
					</div>
				</div>
				<div class="flex items-center gap-3">
					<div class="hidden h-12 w-[280px] items-center rounded-2xl border border-[#e6eeea] bg-white px-4 md:flex xl:w-[340px]">
						<Search size={18} class="shrink-0 text-[#7a8a82]" />
						<input class="w-full bg-transparent px-3 text-sm text-ink outline-none placeholder:text-[#8a9892]" placeholder="Cari laporan, user, voucher..." />
					</div>
					<div class="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-[#e6eeea] bg-white text-[#52625b]" aria-label="Notifikasi">
						<Bell size={20} />
						<span class="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-rose-500 ring-2 ring-white"></span>
					</div>
					<div class="hidden items-center gap-3 rounded-2xl border border-[#e6eeea] bg-white py-1.5 pr-4 pl-2 sm:flex">
						<div class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-sm font-extrabold text-brand-800">{initials}</div>
						<div class="text-left">
							<p class="text-sm leading-tight font-bold text-ink">{userName}</p>
							<p class="text-[11px] text-muted">{userRole}</p>
						</div>
						<ChevronDown size={16} class="ml-1 text-[#7a8a82]" />
					</div>
				</div>
			</div>
		</header>
		<main class="px-5 py-6 lg:px-8 lg:py-8">
			{@render children?.()}
		</main>
	</div>
</div>
