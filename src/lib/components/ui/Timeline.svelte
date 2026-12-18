<script lang="ts">
	import type { Snippet } from 'svelte';

	let { children }: { children?: Snippet } = $props();
</script>

<div class="relative ml-2 space-y-4 border-l-2 border-line pl-5">
	{@render children?.()}
</div>
