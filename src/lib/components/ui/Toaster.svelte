<script lang="ts">
	import { toast } from './toast.svelte';
</script>

{#if toast.message}
	<div
		class="pointer-events-none fixed bottom-24 left-1/2 z-90 max-w-[360px] -translate-x-1/2 rounded-2xl bg-ink px-4.5 py-3 text-center text-[13px] font-semibold text-white shadow-soft sm:bottom-8"
		role="status"
		aria-live="polite"
	>
		{toast.message}
	</div>
{/if}
