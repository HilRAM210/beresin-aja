<script lang="ts">
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
</script>

<svelte:head>
	<title>Terjadi kesalahan — Beresin Aja</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center p-6">
	<div class="max-w-[420px] text-center">
		<p class="text-5xl font-extrabold text-brand-600">{page.status}</p>
		<h1 class="mt-3 text-xl font-extrabold text-ink">Ups, ada yang tidak beres</h1>
		<p class="mt-2 text-sm text-muted">{page.error?.message ?? 'Terjadi kesalahan yang tidak terduga.'}</p>
		<div class="mt-6">
			<Button onclick={() => location.assign('/')}>Kembali ke Beranda</Button>
		</div>
	</div>
</div>
