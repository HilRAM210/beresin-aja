<script lang="ts">
	import { statusShort } from '#lib/labels';
	import { STATUS_MAP_COLORS } from '#lib/components/chart/chart-colors';

	/**
	 * Legenda peta — satu sumber label & warna status (WS2).
	 * Dipakai dashboard & halaman peta supaya tidak ada lagi legenda ganda.
	 */
	let {
		statuses = ['reported', 'valid', 'claimed', 'cleaned', 'overdue_verification']
	}: {
		statuses?: string[];
	} = $props();
</script>

<div class="flex flex-wrap gap-x-3 gap-y-1.5 text-[11px] font-semibold text-muted">
	{#each statuses as status (status)}
		<span class="inline-flex items-center gap-1.5">
			<span class="h-2 w-2 rounded-full" style="background:{STATUS_MAP_COLORS[status] ?? '#94a3b8'}"
			></span>
			{statusShort(status)}
		</span>
	{/each}
</div>
