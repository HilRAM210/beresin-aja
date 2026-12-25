/** Helper format tampilan (locale Indonesia). Label kanonik ada di `#lib/labels`. */

import {
	LEDGER_ROLES,
	POINT_STATES,
	VOLUME_LEVELS,
	ledgerRoleLabel,
	volumeLevelLabel
} from '../labels';

// Re-export agar pemanggil lama (dari '#lib/utils/format') tetap berfungsi.
// Sumber kebenaran tetap `src/lib/labels.ts`.
export {
	ledgerRoleLabel,
	pointStateLabel,
	roleLabel,
	statusDescription,
	statusLabel,
	statusShort
} from '../labels';

/** @deprecated Gunakan `volumeLevelLabel` dari `#lib/labels`. */
export const BRACKET_LABELS = VOLUME_LEVELS;

/** @deprecated Gunakan `volumeLevelLabel` dari `#lib/labels`. */
export function bracketLabel(bracket: string | null | undefined): string {
	return volumeLevelLabel(bracket);
}

/** @deprecated Gunakan `LEDGER_ROLES` dari `#lib/labels`. */
export const LEDGER_ROLE_LABELS = LEDGER_ROLES;

/** @deprecated Gunakan `POINT_STATES` dari `#lib/labels`. */
export const LEDGER_STATE_LABELS = POINT_STATES;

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

/** "baru saja", "35 menit lalu", "2 jam lalu", "1 hari lalu", lalu tanggal. */
export function timeAgo(date: Date | string | null | undefined, now: Date = new Date()): string {
	if (!date) return '-';
	const diffMs = now.getTime() - new Date(date).getTime();
	if (diffMs < 60_000) return 'baru saja';
	const minutes = Math.floor(diffMs / 60_000);
	if (minutes < 60) return `${minutes} menit lalu`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours} jam lalu`;
	const days = Math.floor(hours / 24);
	if (days < 7) return `${days} hari lalu`;
	return formatDate(date);
}

/** "0,4 km" / "45 m" (desimal koma, sesuai §3.3). */
export function formatDistance(meters: number | null | undefined): string {
	if (meters == null || !Number.isFinite(meters)) return '-';
	if (meters < 1000) return `${Math.round(meters)} m`;
	return `${(meters / 1000).toFixed(1).replace('.', ',')} km`;
}

/** Durasi absolut: "2 hari 3 jam", "2 jam 5 menit", "35 menit". */
export function formatDuration(ms: number): string {
	const totalMinutes = Math.floor(Math.abs(ms) / 60_000);
	const h = Math.floor(totalMinutes / 60);
	const m = totalMinutes % 60;
	if (h >= 24) return `${Math.floor(h / 24)} hari ${h % 24} jam`;
	if (h > 0) return `${h} jam ${m} menit`;
	return `${m} menit`;
}

function capitalizeFirst(text: string): string {
	return text.charAt(0).toUpperCase() + text.slice(1);
}

/**
 * Sisa waktu / lewat waktu yang selalu menyebut acuannya (§3.3 plan).
 * - tanpa `label`: "Sisa 2 jam 5 menit" / "Lewat 2 jam 5 menit"
 * - dengan `label` ("batas triase"): "Batas triase: sisa 2 jam 5 menit" /
 *   "Lewat batas triase 2 jam 5 menit"
 */
export function formatRemaining(ms: number | null | undefined, label?: string): string {
	if (ms == null) return '-';
	const duration = formatDuration(ms);
	if (!label) return ms < 0 ? `Lewat ${duration}` : `Sisa ${duration}`;
	const lower = label.charAt(0).toLowerCase() + label.slice(1);
	return ms < 0
		? capitalizeFirst(`lewat ${lower} ${duration}`)
		: `${capitalizeFirst(lower)}: sisa ${duration}`;
}
