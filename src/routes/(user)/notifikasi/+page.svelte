<script lang="ts">
	import { invalidateAll, goto } from '$app/navigation';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { Bell, Check, ChevronLeft, ChevronRight, Clock, ShieldCheck } from '@lucide/svelte';
	import { timeAgo } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const toneClasses: Record<string, string> = {
		brand: 'bg-brand-50 text-brand-700',
		amber: 'bg-amber-50 text-amber-700',
		sky: 'bg-sky-50 text-sky-700',
		rose: 'bg-rose-50 text-rose-700',
		violet: 'bg-violet-50 text-violet-700'
	};

	const iconFor = (tone: string) =>
		tone === 'brand' ? Check : tone === 'sky' ? ShieldCheck : tone === 'violet' ? ChevronRight : Clock;

	function refresh() {
		void invalidateAll();
		toast.show('Feed diperbarui.');
	}
</script>

<svelte:head>
	<title>Notifikasi — Beresin Aja</title>
</svelte:head>

<section class="px-5 pt-5">
	<a href="/" class="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-muted">
		<ChevronLeft size={18} /> Kembali
	</a>
	<div class="flex items-end justify-between gap-3">
		<div>
			<h2 class="text-2xl font-extrabold text-ink">Notifikasi</h2>
			<p class="mt-1 text-sm text-muted">Update status laporan dan poin.</p>
		</div>
		<button
			type="button"
			onclick={refresh}
			class="rounded-xl border border-line bg-white px-3 py-2 text-xs font-bold text-brand-700"
		>
			Muat ulang
		</button>
	</div>

	<p class="mt-4 rounded-2xl bg-surface px-4 py-3 text-[11px] leading-relaxed text-muted">
		Feed read-only dari perubahan status laporan yang melibatkanmu (sebagai pelapor, pembersih, atau
		verifikator). Push notifikasi menyusul di v1.1.
	</p>

	{#if data.items.length === 0}
		<div class="mt-5 flex flex-col items-center justify-center gap-2 rounded-3xl border border-dashed border-[#cfe0d7] bg-white p-8 text-center">
			<div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
				<Bell size={22} />
			</div>
			<p class="text-sm font-bold text-ink">Belum ada notifikasi</p>
			<p class="max-w-[280px] text-xs text-muted">
				Begitu kamu melapor, membersihkan, atau memverifikasi laporan, perubahannya tampil di sini.
			</p>
		</div>
	{:else}
		<div class="mt-5 divide-y divide-[#edf2ef] overflow-hidden rounded-3xl border border-line bg-white shadow-card">
			{#each data.items as item (item.id)}
				{@const Icon = iconFor(item.tone)}
				<a href={item.href} class="flex gap-3 p-4 transition-colors hover:bg-surface">
					<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl {toneClasses[item.tone] ?? toneClasses.brand}">
						<Icon size={18} />
					</span>
					<span class="min-w-0 flex-1">
						<span class="block text-sm leading-snug font-semibold text-ink">{item.title}</span>
						<span class="mt-1 block text-xs leading-relaxed text-muted">{item.body}</span>
						<span class="mt-2 block text-[11px] text-muted">{timeAgo(item.at)}</span>
					</span>
					<ChevronRight size={16} class="mt-1 shrink-0 text-muted" />
				</a>
			{/each}
		</div>
	{/if}
</section>
