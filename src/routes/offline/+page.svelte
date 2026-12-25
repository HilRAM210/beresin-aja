<script lang="ts">
	import { Leaf } from '@lucide/svelte';
</script>

<svelte:head>
	<title>Offline - Beresin Aja</title>
</svelte:head>

<div class="flex min-h-screen items-center justify-center bg-canvas p-6">
	<div class="w-full max-w-[360px] rounded-3xl border border-line bg-white p-7 text-center shadow-soft">
		<div class="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white">
			<Leaf size={22} />
		</div>
		<h1 class="mt-4 text-xl font-extrabold text-ink">Kamu sedang offline</h1>
		<p class="mt-2 text-sm leading-relaxed text-muted">
			Halaman ini belum tersedia offline. Sambungkan internet, lalu muat ulang. Data laporan dan
			foto membutuhkan koneksi.
		</p>
		<button
			type="button"
			onclick={() => location.reload()}
			class="mt-5 inline-flex min-h-11 items-center justify-center rounded-2xl bg-brand-600 px-5 py-3 text-sm font-bold text-white shadow-soft hover:bg-brand-700"
		>
			Muat Ulang
		</button>
	</div>
</div>
