<script lang="ts">
	let {
		value,
		color = 'var(--color-brand-600)',
		class: klass = ''
	}: {
		value: number;
		color?: string;
		class?: string;
	} = $props();

	const width = $derived(`${Math.min(100, Math.max(0, value))}%`);
</script>

<div class="h-1.5 w-full overflow-hidden rounded-full bg-line {klass}">
	<div class="h-full rounded-full transition-[width]" style={`width:${width}; background:${color}`}></div>
</div>
