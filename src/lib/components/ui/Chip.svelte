<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { Tone } from './tones';

	let {
		tone = 'neutral',
		title = '',
		children
	}: {
		tone?: Tone;
		/** Tooltip opsional untuk teks yang terpotong (truncate). */
		title?: string;
		children?: Snippet;
	} = $props();

	const tones: Record<Tone, string> = {
		neutral: 'bg-white border-line text-muted',
		brand: 'bg-brand-50 border-brand-200 text-brand-700',
		amber: 'bg-amber-50 border-amber-200 text-amber-700',
		sky: 'bg-sky-50 border-sky-200 text-sky-700',
		rose: 'bg-rose-50 border-rose-200 text-rose-700',
		orange: 'bg-orange-50 border-orange-200 text-orange-700',
		violet: 'bg-violet-50 border-violet-200 text-violet-700',
		emerald: 'bg-emerald-50 border-emerald-200 text-emerald-700',
		slate: 'bg-slate-100 border-slate-200 text-slate-600'
	};
</script>

<span
	class="inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-bold whitespace-nowrap {tones[
		tone
	]}"
	title={title || undefined}
>
	<span class="min-w-0 truncate">{@render children?.()}</span>
</span>
