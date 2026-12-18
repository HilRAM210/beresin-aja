<script lang="ts">
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div class="flex min-h-screen items-center justify-center bg-[#edf3f0] p-5">
	<div class="w-full max-w-[420px]">
		{@render children()}
	</div>
</div>
