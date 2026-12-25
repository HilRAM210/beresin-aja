/** Helper format tampilan (locale Indonesia) untuk halaman user. */

export const BRACKET_LABELS: Record<string, string> = {
	ringan: 'Ringan',
	sedang: 'Sedang',
	berat: 'Berat'
};

export function bracketLabel(bracket: string | null | undefined): string {
	return bracket ? (BRACKET_LABELS[bracket] ?? bracket) : '-';
}

const TONE_BY_BRACKET: Record<string, string> = {
	ringan: 'brand',
	sedang: 'amber',
	berat: 'rose'
};

export function bracketTone(bracket: string | null | undefined): 'brand' | 'amber' | 'rose' {
	return (TONE_BY_BRACKET[bracket ?? ''] ?? 'neutral') as 'brand' | 'amber' | 'rose';
}

export function formatNumber(n: number): string {
	return new Intl.NumberFormat('id-ID').format(n);
}

export function formatSignedPoints(n: number): string {
	return n > 0 ? `+${formatNumber(n)}` : formatNumber(n);
}

export function formatDateTime(date: Date | string | null | undefined): string {
	if (!date) return '-';
	return new Date(date).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDate(date: Date | string | null | undefined): string {
	if (!date) return '-';
	return new Date(date).toLocaleDateString('id-ID', { dateStyle: 'medium' });
}

/** "baru saja", "35 mnt lalu", "2 jam lalu", "1 hari lalu", lalu tanggal. */
export function timeAgo(date: Date | string | null | undefined, now: Date = new Date()): string {
	if (!date) return '-';
	const diffMs = now.getTime() - new Date(date).getTime();
	if (diffMs < 60_000) return 'baru saja';
	const minutes = Math.floor(diffMs / 60_000);
	if (minutes < 60) return `${minutes} mnt lalu`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours} jam lalu`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days} hari lalu`;
	return formatDate(date);
}

/** "0.4 km" / "45 m". */
export function formatDistance(meters: number | null | undefined): string {
	if (meters == null || !Number.isFinite(meters)) return '-';
	if (meters < 1000) return `${Math.round(meters)} m`;
	return `${(meters / 1000).toFixed(1)} km`;
}

/** Sisa waktu / lewat waktu. */
export function formatRemaining(ms: number | null | undefined): string {
	if (ms == null) return '-';
	const abs = Math.abs(ms);
	const totalMinutes = Math.floor(abs / 60_000);
	const h = Math.floor(totalMinutes / 60);
	const m = totalMinutes % 60;
	const label =
		h >= 24 ? `${Math.floor(h / 24)} hari ${h % 24} jam` : h > 0 ? `${h} jam ${m} menit` : `${m} menit`;
	return ms < 0 ? `Lewat ${label}` : `${label} lagi`;
}

export const LEDGER_ROLE_LABELS: Record<string, string> = {
	reporter: 'Pelapor',
	cleaner: 'Pembersih',
	verifier: 'Verifikator',
	redemption: 'Tukar voucher'
};

export const LEDGER_STATE_LABELS: Record<string, string> = {
	pending: 'Pending',
	available: 'Tersedia',
	revoked: 'Dibatalkan'
};
