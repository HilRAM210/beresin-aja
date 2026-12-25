<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description,
		icon,
		action
	}: {
		title: string;
		description?: string;
		icon?: Snippet;
		/** CTA opsional di bawah deskripsi (mis. "Buat Laporan"). */
		action?: Snippet;
	} = $props();
</script>

<div class="flex flex-col items-center justify-center gap-2 rounded-3xl border border-line bg-white px-6 py-12 text-center shadow-card">
	{#if icon}
		<div class="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
			{@render icon()}
		</div>
	{/if}
	<p class="font-extrabold text-ink">{title}</p>
	{#if description}
		<p class="max-w-[320px] text-sm text-muted">{description}</p>
	{/if}
	{#if action}
		<div class="mt-2">
			{@render action()}
		</div>
	{/if}
</div>
