<script lang="ts">
	import ProfilePanel from '#lib/components/profile/ProfilePanel.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Profil Petugas — Beresin Aja</title>
</svelte:head>

<ProfilePanel user={data.user} />
