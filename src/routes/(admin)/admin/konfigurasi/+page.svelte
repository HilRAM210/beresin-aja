<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance } from '$app/forms';
	import { Settings } from '@lucide/svelte';
	import type { ConfigKey } from '#lib/server/services/config-schema';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Nilai lokal per input (dipakai indikator "belum disimpan" & preview).
	let draftText = $state<Record<string, string>>({});
	let draftBool = $state<Record<string, boolean>>({});

	// ponytail: init dari data server SEKALI (bukan $effect re-sync tiap `data` berubah)
	// agar draft tidak di-reset saat enhance me-revalidate `data` pasca-simpan.
	{
		// svelte-ignore state_referenced_locally
		const text: Record<string, string> = {};
		const bool: Record<string, boolean> = {};
		for (const [key, value] of Object.entries(data.values)) {
			if (typeof value === 'boolean') bool[key] = value;
			else text[key] = String(value);
		}
		draftText = text;
		draftBool = bool;
	}

	// Sukses lewat toast; error tetap tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	/** Preview konsekuensi: memakai nilai yang sedang diketik. */
	const PREVIEWS: Record<string, (n: string) => string> = {
		sla_triage_hours: (n) => `Laporan perlu diperiksa dalam ${n} jam.`,
		claim_timeout_hours: (n) => `Klaim dilepas otomatis setelah ${n} jam.`,
		verification_deadline_hours: (n) => `Batas verifikasi ${n} jam setelah lokasi dibersihkan.`,
		verification_overdue_hours: (n) => `Status jadi lewat tenggat ${n} jam setelah dibersihkan.`,
		auto_verify_hours: (n) => `Lewat tenggat, laporan diverifikasi otomatis ${n} jam setelahnya.`,
		report_expiry_days: (n) => `Laporan otomatis kedaluwarsa ${n} hari setelah dibuat.`
	};

	function hintFor(key: ConfigKey): string | undefined {
		const preview = PREVIEWS[key];
		if (preview) return preview(draftText[key] || String(data.values[key]));
		return data.meta[key]?.hint;
	}

	function isDirty(keys: readonly ConfigKey[]): boolean {
		return keys.some((key) => {
			if (data.meta[key]?.type === 'boolean') return Boolean(draftBool[key]) !== Boolean(data.values[key]);
			return Number(draftText[key]) !== Number(data.values[key]);
		});
	}
</script>

<svelte:head>
	<title>Konfigurasi - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Operasional"
		title="Konfigurasi"
		subtitle="Atur parameter operasional. Semua perubahan tercatat di Riwayat Aktivitas."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	{#each data.groups as group (group.title)}
		<SectionCard title={group.title} description={group.description} icon={Settings} tone="brand" bodyClass="p-5 pt-3">
			<form method="POST" action="?/save" use:enhance class="space-y-4">
				{#each group.keys as key}
					<input type="hidden" name="keys" value={key} />
				{/each}
				<div class="grid gap-4 md:grid-cols-2">
					{#each group.keys as key (key)}
						{@const meta = data.meta[key]}
						{#if meta.type === 'boolean'}
							<label
								class="flex items-center justify-between gap-4 self-start rounded-2xl border border-line bg-surface px-4 py-3"
								title={key}
							>
								<div class="text-sm font-semibold text-ink">{meta.label}</div>
								<input
									type="checkbox"
									name={key}
									checked={Boolean(draftBool[key])}
									onchange={(e) => (draftBool[key] = e.currentTarget.checked)}
									class="h-5 w-5 accent-brand-600"
								/>
							</label>
						{:else}
							<div class="min-w-0" title={key}>
								<Field label={meta.label} hint={hintFor(key)}>
									<input
										name={key}
										type="number"
										min={meta.min}
										max={meta.max}
										step={meta.step}
										value={draftText[key]}
										oninput={(e) => (draftText[key] = e.currentTarget.value)}
										required
									/>
								</Field>
							</div>
						{/if}
					{/each}
				</div>
				<div class="flex flex-wrap items-center gap-3">
					<Button type="submit">Simpan {group.title}</Button>
					{#if isDirty(group.keys)}
						<span class="text-xs font-semibold text-amber-600">Ada perubahan yang belum disimpan</span>
					{/if}
					<span class="text-xs text-muted">Perubahan tercatat di Riwayat Aktivitas.</span>
				</div>
			</form>
		</SectionCard>
	{/each}
</div>
