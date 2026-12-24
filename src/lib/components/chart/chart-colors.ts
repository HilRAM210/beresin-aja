/** Palet chart mengikuti design token Beresin Aja. */
export const BRAND_CHART = {
	primary: '#168a4d',
	primarySoft: 'rgba(22, 138, 77, 0.10)',
	mid: '#22a861',
	light: '#4ade80',
	pale: '#86efb0'
} as const;

/** Warna per status laporan (konsisten dengan badge & pin peta). */
export const STATUS_CHART_COLORS: Record<string, string> = {
	reported: '#f59e0b',
	valid: '#3b82f6',
	claimed: '#8b5cf6',
	cleaned: '#f97316',
	overdue_verification: '#e11d48',
	verified_clean: '#10b981',
	rejected_after: '#fb7185',
	invalid: '#dc2626',
	expired: '#94a3b8'
};

/** Warna pin peta laporan aktif. */
export const STATUS_MAP_COLORS: Record<string, string> = {
	reported: '#f59e0b',
	valid: '#3b82f6',
	claimed: '#8b5cf6',
	cleaned: '#f97316',
	overdue_verification: '#e11d48',
	verified_clean: '#10b981'
};

export function hexToRgba(hex: string, alpha: number): string {
	const clean = hex.replace('#', '');
	const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
	const num = Number.parseInt(full, 16);
	const r = (num >> 16) & 255;
	const g = (num >> 8) & 255;
	const b = num & 255;
	return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
