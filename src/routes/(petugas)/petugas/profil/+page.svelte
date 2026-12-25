<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import ProfilePanel from '#lib/components/profile/ProfilePanel.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Profil Petugas - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader eyebrow="Akun" title="Profil" subtitle="Identitas akun dan reputasimu." />
	<ProfilePanel user={data.user} hasPassword={data.hasPassword} {form} />
</div>
