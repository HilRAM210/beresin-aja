<script lang="ts">
	import PhoneShell from '#lib/components/layout/PhoneShell.svelte';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
</script>

<PhoneShell user={data.user}>
	{@render children()}
</PhoneShell>
