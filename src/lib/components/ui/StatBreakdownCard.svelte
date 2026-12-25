<script lang="ts">
	import type { Component } from 'svelte';
	import { toneClasses, type Tone } from './tones';

	export interface BreakdownRow {
		key: string;
		label: string;
		short?: string;
		value: number;
		color?: string;
	}

	let {
		label,
		rows = [],
		icon,
		tone = 'brand',
		hint = '',
		class: klass = ''
	}: {
		label: string;
		rows?: BreakdownRow[];
		icon?: Component<{ size?: number | string; class?: string }>;
		tone?: Tone;
		hint?: string;
		class?: string;
	} = $props();

	const toneCls = $derived(toneClasses[tone] ?? toneClasses.brand);
	const total = $derived(rows.reduce((sum, r) => sum + Math.max(0, r.value), 0));
</script>

<div class="flex h-full flex-col rounded-3xl border border-line bg-white p-4 shadow-card {klass}">
	<div class="flex items-start gap-3">
		{#if icon}
			{@const Icon = icon}
			<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl {toneCls.icon}">
				<Icon size={18} />
			</span>
		{/if}
		<div class="min-w-0 flex-1">
			<p class="truncate text-xs font-semibold text-muted" title={label}>{label}</p>
			{#if rows.length > 0}
				<div class="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
					{#each rows as row (row.key)}
						<span class="inline-flex items-baseline gap-1 whitespace-nowrap" title={`${row.label}: ${row.value}`}>
							<span class="text-[11px] font-semibold text-muted">{row.short ?? row.label}</span>
							<span class="text-xl leading-tight font-extrabold text-ink tabular-nums">{row.value}</span>
						</span>
					{/each}
				</div>
			{:else}
				<p class="mt-1 text-xs text-muted">Belum ada data.</p>
			{/if}
		</div>
	</div>

	{#if rows.length > 0 && total > 0}
		<div class="mt-3 flex h-1 gap-0.5 overflow-hidden rounded-full bg-line">
			{#each rows as row (row.key)}
				{#if row.value > 0}
					<div
						class="min-w-[4px] rounded-full"
						style={`flex-grow:${row.value}; background:${row.color ?? 'var(--color-brand-600)'}`}
					></div>
				{/if}
			{/each}
		</div>
	{/if}
	{#if hint}
		<p class="mt-2 truncate text-[11px] text-muted" title={hint}>{hint}</p>
	{/if}
</div>
