<script lang="ts">
	/**
	 * Badge status laporan (9 status PRD + flag auto_verified / kebutuhan bracket manual).
	 * Warna mengikuti prototype + varian baru untuk revisi overdue/auto-verify.
	 */
	let {
		status,
		autoVerified = false
	}: {
		status:
			| 'reported'
			| 'valid'
			| 'claimed'
			| 'cleaned'
			| 'overdue_verification'
			| 'verified_clean'
			| 'rejected_after'
			| 'invalid'
			| 'expired';
		autoVerified?: boolean;
	} = $props();

	const styles: Record<string, { label: string; cls: string }> = {
		reported: { label: 'Dilaporkan', cls: 'bg-amber-100 text-amber-800' },
		valid: { label: 'Valid', cls: 'bg-blue-100 text-blue-700' },
		claimed: { label: 'Di-claim', cls: 'bg-violet-100 text-violet-700' },
		cleaned: { label: 'Menunggu verifikasi', cls: 'bg-orange-100 text-orange-700' },
		overdue_verification: { label: 'Overdue verifikasi', cls: 'bg-rose-100 text-rose-700' },
		verified_clean: { label: 'Terverifikasi bersih', cls: 'bg-emerald-100 text-emerald-800' },
		rejected_after: { label: 'Ditolak', cls: 'bg-rose-100 text-rose-700' },
		invalid: { label: 'Tidak valid', cls: 'bg-red-100 text-red-700' },
		expired: { label: 'Kedaluwarsa', cls: 'bg-slate-100 text-slate-600' }
	};

	const style = $derived(styles[status] ?? styles.reported);
</script>

<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold {style.cls}">
	{style.label}
	{#if autoVerified}
		<span class="rounded-full bg-white/70 px-1.5 py-0.5 text-[9px] uppercase tracking-wide">
			Auto
		</span>
	{/if}
</span>
