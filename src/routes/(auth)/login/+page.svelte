<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import { Leaf } from '@lucide/svelte';

	let { form } = $props();

	const queryError = $derived(page.url.searchParams.get('error'));
	const errorMessages: Record<string, string> = {
		google_state: 'Sesi Google tidak valid. Silakan coba lagi.',
		google_failed: 'Login Google gagal. Silakan coba lagi.',
		google_unverified:
			'Email Google belum terverifikasi. Verifikasi email kamu dulu, atau masuk dengan email dan kata sandi.',
		blocked: 'Akun ini diblokir. Hubungi admin bila ini keliru.'
	};
</script>

<svelte:head>
	<title>Masuk - Beresin Aja</title>
</svelte:head>

<div class="rounded-[28px] border border-line bg-white p-7 shadow-soft">
	<div class="flex items-center gap-3">
		<div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-soft">
			<Leaf size={22} />
		</div>
		<div>
			<p class="text-[11px] font-bold tracking-[0.12em] text-brand-700 uppercase">Banten</p>
			<h1 class="text-xl leading-tight font-extrabold text-ink">Beresin Aja</h1>
		</div>
	</div>

	<h2 class="mt-6 text-2xl font-extrabold text-ink">Masuk</h2>
	<p class="mt-1 text-sm text-muted">Lapor, bersihkan, verifikasi, dapat poin.</p>

	{#if form?.message || queryError}
		<p class="mt-4 rounded-2xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form?.message ?? errorMessages[queryError!] ?? 'Terjadi kesalahan.'}
		</p>
	{/if}

	<form method="POST" use:enhance class="mt-6 space-y-4">
		<Field label="Email">
			<input name="email" type="email" autocomplete="email" required placeholder="kamu@example.com" />
		</Field>
		<Field label="Kata sandi">
			<input name="password" type="password" autocomplete="current-password" required placeholder="••••••••" />
		</Field>
		<Button type="submit" full>Masuk</Button>
	</form>

	<div class="my-5 flex items-center gap-3">
		<div class="h-px flex-1 bg-line"></div>
		<span class="text-xs font-semibold text-muted">atau</span>
		<div class="h-px flex-1 bg-line"></div>
	</div>

	<a
		href="/auth/google"
		class="flex w-full items-center justify-center gap-2.5 rounded-2xl border border-line bg-white px-5 py-3.5 text-sm font-bold text-ink hover:bg-surface"
	>
		<svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
			<path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.2 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.6-.4-3.9z" />
			<path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.9 1.2 8 3l5.7-5.7C34.2 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
			<path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
			<path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C36.9 40.2 44 35 44 24c0-1.3-.1-2.6-.4-3.9z" />
		</svg>
		Lanjutkan dengan Google
	</a>

	<p class="mt-6 text-center text-sm text-muted">
		Belum punya akun?
		<a href="/register" class="font-bold text-brand-700">Daftar</a>
	</p>
</div>
