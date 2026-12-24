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

	let { data, children }: LayoutProps = $props();

	const groups = [
		{
			label: 'Menu Utama',
			items: [
				{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard },
				{ href: '/admin/laporan', label: 'Laporan', icon: FileText },
				{ href: '/admin/pengguna', label: 'Pengguna', icon: Users },
				{ href: '/admin/petugas', label: 'Petugas', icon: Shield }
			]
		},
		{
			label: 'Operasional',
			items: [
				{ href: '/admin/voucher', label: 'Voucher', icon: Gift },
				{ href: '/admin/konfigurasi', label: 'Konfigurasi', icon: Settings },
				{ href: '/admin/audit', label: 'Audit Log', icon: ScrollText },
				{ href: '/admin/sampling', label: 'Sampling Auto-Verify', icon: ClipboardCheck },
				{ href: '/admin/hotspot', label: 'Hotspot', icon: Flame }
			]
		}
	];
</script>

<SidebarShell
	{groups}
	panelLabel="Panel Admin"
	userName={data.user.name}
	userRole={data.user.role === 'admin' ? 'Admin' : data.user.role}
	userEmail={data.user.email}
	profileHref="/admin/profil"
>
	{@render children()}
</SidebarShell>
