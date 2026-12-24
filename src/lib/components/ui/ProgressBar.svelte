<script lang="ts">
	let {
		value,
		color = '#168a4d',
		class: klass = ''
	}: {
		value: number;
		color?: string;
		class?: string;
	} = $props();

	const width = $derived(`${Math.min(100, Math.max(0, value))}%`);
</script>

<div class="h-1.5 w-full overflow-hidden rounded-full bg-[#eef1f5] {klass}">
	<div class="h-full rounded-full transition-[width]" style={`width:${width}; background:${color}`}></div>
</div>
