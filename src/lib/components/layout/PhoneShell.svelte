<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { Bell, Gift, Home, Leaf, Map, PlusCircle, User } from '@lucide/svelte';

	let {
		user = null,
		children
	}: {
		user?: { name: string; role: string } | null;
		children?: Snippet;
	} = $props();

	const navItems = [
		{ href: '/', label: 'Beranda', icon: Home },
		{ href: '/laporan', label: 'Laporan', icon: Map },
		{ href: '/laporan/buat', label: 'Buat', icon: PlusCircle, center: true },
		{ href: '/voucher', label: 'Voucher', icon: Gift },
		{ href: '/profil', label: 'Profil', icon: User }
	];

	const initials = $derived(
		user
			? user.name
					.split(/\s+/)
					.map((w) => w[0])
					.slice(0, 2)
					.join('')
					.toUpperCase()
			: 'AR'
	);

	function isActive(href: string): boolean {
		const p = page.url.pathname;
		return href === '/' ? p === '/' : p.startsWith(href);
	}
</script>

<div class="mx-auto min-h-screen w-full max-w-[430px] bg-[#f7fbf9] shadow-[0_0_0_1px_#dfeae5,0_20px_60px_rgba(20,35,27,0.12)]">
	<!-- TOP APP BAR -->
	<header
		class="glass sticky top-0 z-40 border-b border-[#e4ece8] bg-white/88 backdrop-blur-[10px]"
	>
		<div class="flex items-center justify-between gap-3 px-5 pt-4 pb-3">
			<div class="flex items-center gap-3">
				<div class="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-soft">
					<Leaf size={20} />
				</div>
				<div>
					<p class="text-[11px] font-bold tracking-[0.12em] text-brand-700 uppercase">Banten</p>
					<h1 class="text-lg leading-tight font-extrabold text-ink">Beresin Aja</h1>
				</div>
			</div>
			<div class="flex items-center gap-2">
				<a
					href="/notifikasi"
					class="flex h-10 w-10 items-center justify-center rounded-xl border border-[#e4ece8] bg-white text-[#52625b]"
					aria-label="Notifikasi"
				>
					<Bell size={20} />
				</a>
				<a
					href="/profil"
					class="flex h-10 w-10 items-center justify-center rounded-xl border border-brand-200 bg-brand-100 text-sm font-extrabold text-brand-800"
					aria-label="Profil"
				>
					{initials}
				</a>
			</div>
		</div>
	</header>

	<main class="pb-24">
		{@render children?.()}
	</main>

	<!-- BOTTOM NAV -->
	<nav class="fixed bottom-0 left-1/2 z-40 w-full max-w-[430px] -translate-x-1/2 border-t border-[#e4ece8] bg-white/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-[10px]">
		<div class="flex">
			{#each navItems as item (item.href)}
				<a
					href={item.href}
					class="flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-semibold {isActive(item.href)
						? 'text-brand-600'
						: 'text-[#7a8a82]'} {item.center ? '-mt-5' : ''}"
				>
					{#if item.center}
						<span class="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-soft">
							<item.icon size={22} />
						</span>
					{:else}
						<item.icon size={22} />
					{/if}
					{item.label}
				</a>
			{/each}
		</div>
	</nav>
</div>
