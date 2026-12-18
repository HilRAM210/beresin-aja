<script lang="ts">
	import { Camera } from '@lucide/svelte';

	let {
		src,
		label = 'Ambil foto',
		tag,
		onclick
	}: {
		src?: string;
		label?: string;
		tag?: string;
		onclick?: () => void;
	} = $props();
</script>

<button
	type="button"
	{onclick}
	class="relative flex aspect-square w-full flex-col items-center justify-center gap-1.5 overflow-hidden rounded-2xl text-center text-xs font-semibold text-muted {src
		? 'border border-line bg-cover bg-center'
		: 'border-[1.5px] border-dashed border-[#cfe0d7] bg-[#f4faf7]'}"
	style={src ? `background-image: url('${src}')` : undefined}
>
	{#if !src}
		<span class="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-[#52625b]">
			<Camera size={18} />
		</span>
		{label}
	{/if}
	{#if tag}
		<span class="absolute bottom-2 left-2 rounded-full bg-[rgba(20,35,27,0.65)] px-2 py-1 text-[10px] font-bold text-white">
			{tag}
		</span>
	{/if}
</button>
