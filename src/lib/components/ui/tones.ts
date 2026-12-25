/**
 * Satu kosakata tone untuk semua komponen (Chip, StatCard, ikon, dst.).
 * `neutral` = putih/netral; `slate` = abu-abu solid (status tak dikenal, nonaktif).
 */
export type Tone =
	| 'neutral'
	| 'brand'
	| 'amber'
	| 'sky'
	| 'rose'
	| 'violet'
	| 'emerald'
	| 'slate'
	| 'orange';

/** Kelas Tailwind statis per tone (jangan ditulis dinamis agar tetap ter-scan saat build). */
export const toneClasses: Record<Tone, { icon: string; chip: string; text: string }> = {
	neutral: {
		icon: 'bg-white text-muted',
		chip: 'bg-white text-muted',
		text: 'text-muted'
	},
	brand: {
		icon: 'bg-brand-50 text-brand-700',
		chip: 'bg-brand-50 text-brand-700',
		text: 'text-brand-700'
	},
	amber: {
		icon: 'bg-amber-50 text-amber-700',
		chip: 'bg-amber-50 text-amber-700',
		text: 'text-amber-700'
	},
	sky: {
		icon: 'bg-sky-50 text-sky-700',
		chip: 'bg-sky-50 text-sky-700',
		text: 'text-sky-700'
	},
	rose: {
		icon: 'bg-rose-50 text-rose-700',
		chip: 'bg-rose-50 text-rose-700',
		text: 'text-rose-700'
	},
	violet: {
		icon: 'bg-violet-50 text-violet-700',
		chip: 'bg-violet-50 text-violet-700',
		text: 'text-violet-700'
	},
	emerald: {
		icon: 'bg-emerald-50 text-emerald-700',
		chip: 'bg-emerald-50 text-emerald-700',
		text: 'text-emerald-700'
	},
	slate: {
		icon: 'bg-slate-100 text-slate-600',
		chip: 'bg-slate-100 text-slate-600',
		text: 'text-slate-600'
	},
	orange: {
		icon: 'bg-orange-50 text-orange-700',
		chip: 'bg-orange-50 text-orange-700',
		text: 'text-orange-700'
	}
};
