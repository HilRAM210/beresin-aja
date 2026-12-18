<script lang="ts">
	import SidebarShell from '#lib/components/layout/SidebarShell.svelte';
	import {
		ClipboardCheck,
		FileText,
		Flame,
		Gift,
		LayoutDashboard,
		ScrollText,
		Settings,
		Shield,
		Users
	} from '@lucide/svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	const nav = [
		{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/admin/laporan', label: 'Laporan', icon: FileText },
		{ href: '/admin/pengguna', label: 'Pengguna', icon: Users },
		{ href: '/admin/petugas', label: 'Petugas', icon: Shield },
		{ href: '/admin/voucher', label: 'Voucher', icon: Gift },
		{ href: '/admin/konfigurasi', label: 'Konfigurasi', icon: Settings },
		{ href: '/admin/audit', label: 'Audit Log', icon: ScrollText },
		{ href: '/admin/sampling', label: 'Sampling Auto-Verify', icon: ClipboardCheck },
		{ href: '/admin/hotspot', label: 'Hotspot', icon: Flame }
	];
</script>

<SidebarShell {nav}>
	{@render children()}
</SidebarShell>
