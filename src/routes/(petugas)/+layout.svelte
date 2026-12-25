<script lang="ts">
	import SidebarShell from '#lib/components/layout/SidebarShell.svelte';
	import {
		ClipboardList,
		LayoutDashboard,
		Map,
		User
	} from '@lucide/svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	// IA 4 menu (docs/my-plans/02-plan-ui-ux-overhaul.md WS2):
	// Antrian (tab Triase/Verifikasi) · Tugas Saya (tab Klaim Aktif/Siap Diambil/Riwayat) · Peta · Profil.
	const nav = [
		{
			href: '/petugas',
			label: 'Antrian',
			icon: LayoutDashboard,
			activeOn: ['/petugas/triage', '/petugas/verifikasi']
		},
		{ href: '/petugas/tugas', label: 'Tugas Saya', icon: ClipboardList, activeOn: ['/petugas/riwayat'] },
		{ href: '/petugas/peta', label: 'Peta', icon: Map },
		{ href: '/petugas/profil', label: 'Profil', icon: User }
	];
</script>

<SidebarShell
	{nav}
	bottomNav={nav}
	panelLabel="Panel Petugas"
	userName={data.user.name}
	userRole={data.user.role === 'admin' ? 'Admin' : 'Petugas'}
	userEmail={data.user.email}
	profileHref="/petugas/profil"
>
	{@render children()}
</SidebarShell>
