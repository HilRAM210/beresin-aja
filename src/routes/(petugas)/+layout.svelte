<script lang="ts">
	import SidebarShell from '#lib/components/layout/SidebarShell.svelte';
	import {
		ClipboardList,
		History,
		LayoutDashboard,
		Map,
		ShieldCheck,
		CheckCircle2
	} from '@lucide/svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const nav = [
		{ href: '/petugas', label: 'Dashboard', icon: LayoutDashboard },
		{ href: '/petugas/triage', label: 'Triage Laporan', icon: ShieldCheck },
		{ href: '/petugas/verifikasi', label: 'Verifikasi Bersih', icon: CheckCircle2 },
		{ href: '/petugas/tugas', label: 'Tugas Saya', icon: ClipboardList },
		{ href: '/petugas/peta', label: 'Peta Laporan', icon: Map },
		{ href: '/petugas/riwayat', label: 'Riwayat Aksi', icon: History }
	];
</script>

<SidebarShell
	{nav}
	subtitle="Ringkasan operasional dan tugas lapangan."
	userName={data.user.name}
	userRole={data.user.role === 'admin' ? 'Admin' : 'Petugas'}
	userEmail={data.user.email}
	profileHref="/petugas/profil"
>
	{@render children()}
</SidebarShell>
