<script lang="ts">
	import type { Component, Snippet } from 'svelte';
	import { page } from '$app/state';
	import { ChevronDown, ChevronRight, Leaf, LogOut, Menu, User, X } from '@lucide/svelte';

	type NavItem = {
		href: string;
		label: string;
		icon: Component;
		badge?: string;
		/** Daftar path persis yang membuat item ini aktif (selain `href` itu sendiri). */
		activeOn?: string[];
	};
	type NavGroup = { label: string; items: NavItem[] };

	let {
		nav,
		groups,
		bottomNav,
		panelLabel = 'Panel',
		userName = 'Admin',
		userRole = 'Admin',
		userEmail = '',
		profileHref = '/profil',
		children
	}: {
		nav?: NavItem[];
		groups?: NavGroup[];
		/**
		 * Item navigasi bawah untuk layar kecil (opsional). Saat diisi, hamburger
		 * drawer disembunyikan di mobile — semua menu terjangkau 1 tap.
		 */
		bottomNav?: NavItem[];
		panelLabel?: string;
		userName?: string;
		userRole?: string;
		userEmail?: string;
		profileHref?: string;
		children?: Snippet;
	} = $props();

	let drawerOpen = $state(false);
	let userMenuOpen = $state(false);
	let userMenuEl = $state<HTMLDivElement | undefined>(undefined);

	// Tutup menu user saat klik di luar / tekan Escape
	$effect(() => {
		if (!userMenuOpen) return;
		const onPointerDown = (e: PointerEvent) => {
			if (userMenuEl && !userMenuEl.contains(e.target as Node)) userMenuOpen = false;
		};
		const onKeyDown = (e: KeyboardEvent) => {
			if (e.key === 'Escape') userMenuOpen = false;
		};
		document.addEventListener('pointerdown', onPointerDown);
		document.addEventListener('keydown', onKeyDown);
		return () => {
			document.removeEventListener('pointerdown', onPointerDown);
			document.removeEventListener('keydown', onKeyDown);
		};
	});

	const sections = $derived<NavGroup[]>(
		groups ?? (nav ? [{ label: 'Menu Utama', items: nav }] : [])
	);
	const allItems = $derived(sections.flatMap((s) => s.items));

	function isActive(href: string, activeOn?: string[]): boolean {
		const p = page.url.pathname;
		if (activeOn?.some((a) => p === a)) return true;
		if (href === '/admin' || href === '/petugas') return p === href;
		return p === href || p.startsWith(href + '/');
	}

	const pageTitle = $derived(
		allItems.find((n) => isActive(n.href))?.label ??
			(page.url.pathname.endsWith('/profil') ? 'Profil' : 'Dashboard')
	);
	const initials = $derived(
		userName
			.split(' ')
			.filter(Boolean)
			.slice(0, 2)
			.map((s) => s[0]?.toUpperCase() ?? '')
			.join('') || 'AD'
	);
</script>

<div class="flex min-h-screen bg-shell">
	{#if drawerOpen}
		<button
			type="button"
			class="fixed inset-0 z-50 bg-[rgba(20,35,27,0.28)] lg:hidden"
			onclick={() => (drawerOpen = false)}
			aria-label="Tutup menu"
		></button>
	{/if}

	<aside
		class="fixed inset-y-0 left-0 z-60 flex w-[280px] flex-col border-r border-line bg-white transition-transform lg:sticky lg:top-0 lg:bottom-auto lg:h-screen lg:translate-x-0 lg:self-start {drawerOpen
			? 'translate-x-0'
			: '-translate-x-full'}"
	>
		<div class="flex items-center justify-between gap-4 border-b border-line px-6 py-6">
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

		<nav class="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
			{#each sections as section (section.label)}
				<p class="mt-2 mb-2 px-3.5 text-[11px] font-extrabold tracking-[.12em] text-muted uppercase first:mt-0">{section.label}</p>
				<div class="space-y-1">
					{#each section.items as item (item.href)}
						<a
							href={item.href}
							class="flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-sm font-semibold transition-all {isActive(
								item.href,
								item.activeOn
							)
								? 'bg-brand-600 text-white shadow-[0_8px_18px_rgba(22,138,77,.20)]'
								: 'text-muted hover:bg-mist hover:text-ink'}"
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

		<div class="border-t border-line p-4">
			<form method="POST" action="/logout">
				<button type="submit" class="flex w-full items-center gap-3 rounded-[14px] px-3.5 py-3 text-sm font-semibold text-muted hover:bg-mist hover:text-rose-700">
					<LogOut size={20} />
					<span>Keluar</span>
				</button>
			</form>
		</div>
	</aside>

	<div class="min-w-0 flex-1">
		<header class="sticky top-0 z-30 border-b border-line bg-shell/90 backdrop-blur">
			<div class="flex items-center justify-between gap-4 px-5 py-3 lg:px-8">
				<div class="flex min-w-0 items-center gap-3">
					{#if !bottomNav}
						<button
							class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-line bg-white text-muted lg:hidden"
							onclick={() => (drawerOpen = true)}
							aria-label="Buka menu"
						>
							<Menu size={20} />
						</button>
					{/if}
					<nav aria-label="Breadcrumb" class="flex min-w-0 items-center gap-1.5">
						<span class="hidden shrink-0 text-xs font-semibold text-muted sm:inline">{panelLabel}</span>
						<ChevronRight size={13} class="hidden shrink-0 text-muted sm:inline" />
						<span class="truncate text-sm font-extrabold text-ink">{pageTitle}</span>
					</nav>
				</div>
				<div class="flex items-center gap-3">
					<div class="relative" bind:this={userMenuEl}>
						<button
							type="button"
							class="flex items-center gap-2 rounded-2xl border border-line bg-white py-1.5 pr-2 pl-2 text-left transition hover:bg-surface sm:gap-3 sm:pr-4"
							onclick={() => (userMenuOpen = !userMenuOpen)}
							aria-haspopup="menu"
							aria-expanded={userMenuOpen}
							aria-label="Menu akun"
						>
							<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-100 text-sm font-extrabold text-brand-800">{initials}</span>
							<span class="hidden text-left sm:block">
								<span class="block text-sm leading-tight font-bold text-ink">{userName}</span>
								<span class="block text-[11px] text-muted">{userRole}</span>
							</span>
							<ChevronDown
								size={16}
								class="ml-0.5 text-muted transition-transform sm:ml-1 {userMenuOpen
									? 'rotate-180'
									: ''}"
							/>
						</button>

						{#if userMenuOpen}
							<div
								class="absolute top-full right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-white shadow-soft"
								role="menu"
								aria-label="Menu akun"
							>
								<div class="border-b border-line px-4 py-3">
									<p class="truncate text-sm font-bold text-ink">{userName}</p>
									<p class="mt-0.5 truncate text-[11px] text-muted">
										{userRole}{#if userEmail} · {userEmail}{/if}
									</p>
								</div>
								<div class="p-1.5">
									<a
										href={profileHref}
										role="menuitem"
										class="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-muted hover:bg-mist hover:text-ink"
										onclick={() => (userMenuOpen = false)}
									>
										<User size={18} />
										Profil saya
									</a>
									<form method="POST" action="/logout">
										<button
											type="submit"
											role="menuitem"
											class="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50"
										>
											<LogOut size={18} />
											Keluar
										</button>
									</form>
								</div>
							</div>
						{/if}
					</div>
				</div>
			</div>
		</header>
		<main class="px-5 py-6 {bottomNav ? 'pb-28 lg:pb-8' : ''} lg:px-8 lg:py-8">
			{@render children?.()}
		</main>
	</div>

	{#if bottomNav}
		<nav
			class="fixed bottom-0 left-0 z-40 w-full border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur lg:hidden"
			aria-label="Navigasi utama"
		>
			<div class="flex">
				{#each bottomNav as item (item.href)}
					<a
						href={item.href}
						class="flex min-h-11 flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold {isActive(
							item.href,
							item.activeOn
						)
							? 'text-brand-600'
							: 'text-muted'}"
					>
						<item.icon size={22} />
						<span>{item.label}</span>
					</a>
				{/each}
			</div>
		</nav>
	{/if}
</div>
