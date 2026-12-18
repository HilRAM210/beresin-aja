<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		class: klass = '',
		children
	}: {
		class?: string;
		children?: Snippet;
	} = $props();
</script>

<div class="rounded-3xl border border-line bg-white shadow-card {klass}">
	{@render children?.()}
</div>
