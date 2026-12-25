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
	import { roleLabel } from '#lib/labels';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// Regroup (WS2): Operasional (kerja harian) · Analitik · Sistem.
	const groups = [
		{
			label: 'Ringkasan',
			items: [{ href: '/admin', label: 'Dashboard', icon: LayoutDashboard }]
		},
		{
			label: 'Operasional',
			items: [
				{ href: '/admin/laporan', label: 'Laporan', icon: FileText },
				{ href: '/admin/pengguna', label: 'Pengguna', icon: Users },
				{ href: '/admin/petugas', label: 'Petugas', icon: Shield },
				{ href: '/admin/voucher', label: 'Voucher', icon: Gift }
			]
		},
		{
			label: 'Analitik',
			items: [
				{ href: '/admin/sampling', label: 'Pemeriksaan Otomatis', icon: ClipboardCheck },
				{ href: '/admin/hotspot', label: 'Titik Laporan Berulang', icon: Flame }
			]
		},
		{
			label: 'Sistem',
			items: [
				{ href: '/admin/konfigurasi', label: 'Konfigurasi', icon: Settings },
				{ href: '/admin/audit', label: 'Riwayat Aktivitas', icon: ScrollText }
			]
		}
	];
</script>

<SidebarShell
	{groups}
	panelLabel="Panel Admin"
	userName={data.user.name}
	userRole={roleLabel(data.user.role)}
	userEmail={data.user.email}
	profileHref="/admin/profil"
>
	{@render children()}
</SidebarShell>
