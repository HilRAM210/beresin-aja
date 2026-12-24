<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import { Settings } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Konfigurasi - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Konfigurasi"
		subtitle="Atur parameter operasional. Semua perubahan disimpan ke audit log."
	/>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	{#each data.groups as group}
		<SectionCard title={group.title} description={group.description} icon={Settings} tone="brand" bodyClass="p-5 pt-3">
			<form method="POST" action="?/save" class="space-y-4">
				{#each group.keys as key}
					<input type="hidden" name="keys" value={key} />
				{/each}
				<div class="grid gap-4 md:grid-cols-2">
					{#each group.keys as key}
						{@const meta = data.meta[key]}
						{@const value = data.values[key]}
						{#if meta.type === 'boolean'}
							<label class="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface px-4 py-3">
								<div>
									<div class="text-sm font-semibold text-ink">{meta.label}</div>
									<div class="text-xs text-muted">{key}</div>
								</div>
								<input type="checkbox" name={key} checked={Boolean(value)} class="h-5 w-5 accent-brand-600" />
							</label>
						{:else}
							<Field label={meta.label} hint={key}>
								<input
									name={key}
									type="number"
									step={key.includes('ratio') ? '0.05' : '1'}
									value={String(value)}
									required
								/>
							</Field>
						{/if}
					{/each}
				</div>
				<div class="flex flex-wrap items-center gap-3">
					<Button type="submit">Simpan {group.title}</Button>
					<span class="text-xs text-muted">Tercatat di Audit Log (before/after).</span>
				</div>
			</form>
		</SectionCard>
	{/each}
</div>
