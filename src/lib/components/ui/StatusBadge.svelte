<script lang="ts">
	/**
	 * Badge status laporan (9 status, label dari `#lib/labels`).
	 * Status tak dikenal tampil apa adanya dengan tone netral (fallback jujur).
	 */
	import { statusShort } from '#lib/labels';

	let {
		status,
		autoVerified = false
	}: {
		status: string;
		autoVerified?: boolean;
	} = $props();

	const styles: Record<string, string> = {
		reported: 'bg-amber-100 text-amber-800',
		valid: 'bg-blue-100 text-blue-700',
		claimed: 'bg-violet-100 text-violet-700',
		cleaned: 'bg-orange-100 text-orange-700',
		overdue_verification: 'bg-rose-100 text-rose-700',
		verified_clean: 'bg-emerald-100 text-emerald-800',
		rejected_after: 'bg-rose-100 text-rose-700',
		invalid: 'bg-red-100 text-red-700',
		expired: 'bg-slate-100 text-slate-600'
	};

	const cls = $derived(styles[status] ?? 'bg-slate-100 text-slate-600');
	const label = $derived(statusShort(status));
</script>

<span class="inline-flex max-w-full shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap {cls}">
	{label}
	{#if autoVerified}
		<span class="rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] tracking-wide">
			Otomatis
		</span>
	{/if}
</span>
