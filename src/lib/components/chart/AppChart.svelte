<script lang="ts">
	import { onMount } from 'svelte';

	let {
		type,
		data,
		options = {},
		height = '240px'
	}: {
		type: 'line' | 'bar' | 'doughnut';
		data: any;
		options?: any;
		height?: string;
	} = $props();

	let canvas = $state<HTMLCanvasElement | null>(null);
	let chart = $state<any>(null);

	function deepMerge(target: any, source: any): any {
		const out: any = { ...target };
		for (const [key, value] of Object.entries(source ?? {})) {
			out[key] =
				value && typeof value === 'object' && !Array.isArray(value)
					? deepMerge(target?.[key] ?? {}, value)
					: value;
		}
		return out;
	}

	function buildDefaults(chartType: string): any {
		const base: any = {
			responsive: true,
			maintainAspectRatio: false,
			interaction: { mode: chartType === 'line' ? 'index' : 'nearest', intersect: false },
			plugins: {
				legend: { display: false },
				tooltip: {
					backgroundColor: '#14231b',
					padding: 10,
					cornerRadius: 8,
					displayColors: false,
					titleFont: { size: 12, weight: '600' },
					bodyFont: { size: 12 }
				}
			}
		};
		if (chartType !== 'doughnut') {
			base.scales = {
				x: {
					border: { display: false },
					grid: { display: false },
					ticks: { color: '#6b7c74', font: { size: 11 } }
				},
				y: {
					border: { display: false },
					beginAtZero: true,
					grid: { color: '#eef1f5' },
					ticks: { color: '#6b7c74', font: { size: 11 }, precision: 0 }
				}
			};
		}
		return base;
	}

	const mergedOptions = $derived(deepMerge(buildDefaults(type), options));

	onMount(() => {
		let disposed = false;
		let cleanup: (() => void) | null = null;

		(async () => {
			// dynamic import: Chart.js hanya jalan di browser, aman untuk SSR
			const mod = await import('chart.js');
			if (disposed || !canvas) return;
			mod.Chart.register(
				mod.LineController,
				mod.LineElement,
				mod.PointElement,
				mod.BarController,
				mod.BarElement,
				mod.DoughnutController,
				mod.ArcElement,
				mod.CategoryScale,
				mod.LinearScale,
				mod.Filler,
				mod.Tooltip
			);
			const instance = new mod.Chart(canvas, {
				type,
				data,
				options: mergedOptions
			});
			chart = instance;
			cleanup = () => instance.destroy();
		})();

		return () => {
			disposed = true;
			cleanup?.();
			chart = null;
		};
	});

	// Update chart saat data/options berubah setelah chart siap
	$effect(() => {
		const nextData = data;
		const nextOptions = mergedOptions;
		if (!chart) return;
		chart.data = nextData;
		chart.options = nextOptions;
		chart.update();
	});
</script>

<div class="relative w-full min-w-0 overflow-hidden" style={`height:${height}`}>
	<canvas bind:this={canvas} class="block max-w-full"></canvas>
</div>
