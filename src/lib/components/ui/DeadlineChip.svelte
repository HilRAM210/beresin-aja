<script lang="ts">
	/**
	 * Hitung mundur tenggat (WS7 — docs/my-plans/02-plan-ui-ux-overhaul.md).
	 * - Selalu menyebut nama batas ("Batas triase: sisa …"), tidak pernah "30 menit lagi" polos.
	 * - Detak live di client dari timestamp absolut; pause saat tab tersembunyi.
	 * - Tiga tingkat urgensi: normal (brand) → peringatan (amber, + konsekuensi)
	 *   → kritis/telat (rose). Setelah nol: "Lewat …" atau "Sedang diproses sistem"
	 *   (job cron berjalan periodik — transisi bisa telat beberapa menit dari nol).
	 */
	import { formatRemaining } from '#lib/utils/format';

	const HOUR_MS = 60 * 60 * 1000;

	let {
		deadline,
		label = 'batas waktu',
		consequence = '',
		warnMs = 2 * HOUR_MS,
		criticalMs = 30 * 60 * 1000,
		totalMs = null,
		expiredMode = 'overdue',
		serverNow = null
	}: {
		/** Timestamp absolut tenggat (dari server). */
		deadline: Date | string | number;
		/** Nama batas dalam huruf kecil awal, mis. "batas triase". */
		label?: string;
		/** Konsekuensi habisnya waktu, muncul di tingkat peringatan/kritis. */
		consequence?: string;
		/** Ambang peringatan (default 2 jam) — dioverride 25% bila `totalMs` diisi. */
		warnMs?: number;
		/** Ambang kritis (default 30 menit). */
		criticalMs?: number;
		/** Total durasi timer (opsional, untuk ambang 25%). */
		totalMs?: number | null;
		/** `processing` = setelah nol tampil "Sedang diproses sistem" (untuk transisi otomatis). */
		expiredMode?: 'overdue' | 'processing';
		/** Waktu server saat render (koreksi clock skew). */
		serverNow?: Date | string | number | null;
	} = $props();

	const deadlineMs = $derived(new Date(deadline).getTime());
	const skewMs = $derived(serverNow ? new Date(serverNow).getTime() - Date.now() : 0);

	let nowMs = $state(Date.now());
	let visible = $state(true);

	// Sinkronkan `nowMs` dengan detak interval; pause saat tab tersembunyi.
	$effect(() => {
		const remaining = deadlineMs - (nowMs + skewMs);
		const intervalMs = Math.abs(remaining) < HOUR_MS ? 1000 : 60_000;
		const timer = setInterval(() => {
			if (visible) nowMs = Date.now();
		}, intervalMs);
		return () => clearInterval(timer);
	});

	$effect(() => {
		const onVisibility = () => {
			visible = document.visibilityState === 'visible';
			if (visible) nowMs = Date.now();
		};
		document.addEventListener('visibilitychange', onVisibility);
		return () => document.removeEventListener('visibilitychange', onVisibility);
	});

	const remainingMs = $derived(deadlineMs - (nowMs + skewMs));
	const warnThreshold = $derived(
		totalMs && totalMs > 0 ? Math.max(warnMs, totalMs * 0.25) : warnMs
	);

	type Level = 'normal' | 'warning' | 'critical' | 'overdue' | 'processing';
	const level = $derived<Level>(
		remainingMs < 0
			? expiredMode === 'processing'
				? 'processing'
				: 'overdue'
			: remainingMs <= criticalMs
				? 'critical'
				: remainingMs <= warnThreshold
					? 'warning'
					: 'normal'
	);

	const text = $derived(
		level === 'processing'
			? `${label.charAt(0).toUpperCase() + label.slice(1)}: sedang diproses sistem`
			: formatRemaining(remainingMs, label)
	);

	const showConsequence = $derived(Boolean(consequence) && level !== 'normal');

	const levelCls = $derived(
		level === 'normal'
			? 'bg-brand-50 border-brand-200 text-brand-700'
			: level === 'warning'
				? 'bg-amber-50 border-amber-200 text-amber-700'
				: level === 'processing'
					? 'bg-white border-line text-muted'
					: 'bg-rose-50 border-rose-200 text-rose-700'
	);

	const ariaText = $derived(showConsequence ? `${text}. ${consequence}` : text);
</script>

<span
	class="inline-flex max-w-full flex-wrap items-center gap-x-2 gap-y-1 rounded-full border px-2.5 py-1 text-[11px] font-bold {levelCls}"
	role="timer"
	aria-label={ariaText}
	title={ariaText}
>
	<span class="tabular-nums">{text}</span>
	{#if showConsequence}
		<span class="font-semibold opacity-80">{consequence}</span>
	{/if}
</span>
