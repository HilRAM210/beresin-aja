<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';

	const status = $derived(page.status);
	const user = $derived((page.data as { user?: { role?: string } | null } | undefined)?.user ?? null);

	/**
	 * Tujuan "Kembali" harus sesuai peran — jangan sampai petugas/admin
	 * nyasar ke beranda warga (layout mobile-first). Fallback dari prefix URL
	 * untuk kasus error yang terjadi sebelum data layout sempat dimuat.
	 */
	const home = $derived(
		user?.role === 'admin'
			? '/admin'
			: user?.role === 'petugas'
				? '/petugas'
				: page.url.pathname.startsWith('/admin')
					? '/admin'
					: page.url.pathname.startsWith('/petugas')
						? '/petugas'
						: '/'
	);

	const homeLabel = $derived(
		home === '/admin' ? 'Panel Admin' : home === '/petugas' ? 'Panel Petugas' : 'Beranda'
	);

	const isNotFound = $derived(status === 404);
	const heading = $derived(isNotFound ? 'Halaman tidak ditemukan' : 'Terjadi kesalahan');
	const message = $derived(
		isNotFound
			? 'Halaman yang kamu buka tidak ada atau sudah dipindahkan.'
			: status === 403
				? 'Kamu tidak punya akses ke halaman ini.'
				: status === 500
					? 'Terjadi kesalahan di server. Coba lagi beberapa saat lagi.'
					: 'Terjadi kesalahan yang tidak terduga. Coba lagi beberapa saat.'
	);
</script>

<svelte:head>
	<title>Terjadi Kesalahan - Beresin Aja</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-shell p-6">
	<div class="max-w-[420px] text-center">
		<p class="text-5xl font-extrabold text-brand-600 tabular-nums">{status}</p>
		<h1 class="mt-3 text-xl font-extrabold text-ink">{heading}</h1>
		<p class="mt-2 text-sm text-muted">{message}</p>
		<div class="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
			<Button variant="secondary" onclick={() => location.reload()}>Coba Lagi</Button>
			<Button onclick={() => location.assign(home)}>Kembali ke {homeLabel}</Button>
		</div>
	</div>
</div>
