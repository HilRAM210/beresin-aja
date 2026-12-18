<script lang="ts">
	let {
		items,
		value = $bindable(''),
		onchange
	}: {
		items: Array<{ value: string; label: string }>;
		value?: string;
		onchange?: (value: string) => void;
	} = $props();
</script>

<div class="flex gap-1 rounded-2xl bg-[#e9efec] p-1">
	{#each items as item (item.value)}
		<button
			type="button"
			class="flex-1 rounded-xl px-3.5 py-2.5 text-[13px] font-bold transition-shadow {value === item.value
				? 'bg-white text-ink shadow-[0_1px_4px_rgba(20,35,27,0.12)]'
				: 'text-muted'}"
			onclick={() => {
				value = item.value;
				onchange?.(item.value);
			}}
		>
			{item.label}
		</button>
	{/each}
</div>
