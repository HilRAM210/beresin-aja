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
	import { page } from '$app/state';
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

	const subtitles: Record<string, string> = {
		'/admin': 'Selamat datang kembali. Ini ringkasan operasional hari ini.',
		'/admin/laporan': 'Kelola, filter, dan tindak lanjuti laporan warga.',
		'/admin/pengguna': 'Pantau reputasi, poin, dan status akun pengguna.',
		'/admin/petugas': 'Kelola akun petugas/admin dan beban kerja.',
		'/admin/voucher': 'Kelola katalog voucher dan stok kode penukaran.',
		'/admin/konfigurasi': 'Atur parameter operasional sistem. Perubahan tercatat di audit log.',
		'/admin/audit': 'Jejak aksi sensitif admin/petugas/sistem.',
		'/admin/sampling': 'Audit manual laporan auto-verified sebelum sisa poin dicairkan.',
		'/admin/hotspot': 'Pantau titik recurrence berulang untuk koordinasi lapangan.',
		'/admin/profil': 'Informasi akun dan keamanan.'
	};

	const subtitle = $derived(subtitles[page.url.pathname] ?? 'Manajemen panel admin Beresin Aja.');
</script>

<SidebarShell
	{groups}
	{subtitle}
	userName={data.user.name}
	userRole={data.user.role === 'admin' ? 'Admin' : data.user.role}
	userEmail={data.user.email}
	profileHref="/admin/profil"
>
	{@render children()}
</SidebarShell>
