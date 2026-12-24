import { describe, expect, it } from 'vitest';
import { validateFinalBracket } from './bracket';

const base = {
	bracketAi: 'sedang' as const,
	bracketCleaner: 'sedang' as const,
	bracketFinal: 'sedang' as const,
	needsManualBracket: false,
	capStep: 1
};

describe('validateFinalBracket', () => {
	it('lolos bila bracket final sama dengan estimasi', () => {
		expect(validateFinalBracket(base)).toEqual({ ok: true, bracket: 'sedang' });
	});

	it('lolos bila naik maksimal capStep di atas estimasi pelapor', () => {
		expect(validateFinalBracket({ ...base, bracketFinal: 'berat' })).toEqual({
			ok: true,
			bracket: 'berat'
		});
	});

	it('menolak kenaikan 2 tingkat di atas estimasi pelapor', () => {
		const res = validateFinalBracket({ ...base, bracketAi: 'ringan', bracketFinal: 'berat' });
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.message).toContain('melebihi batas');
	});

	it('menolak bracket final kosong', () => {
		const res = validateFinalBracket({ ...base, bracketFinal: null });
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.message).toContain('wajib');
	});

	it('needsManualBracket: wajib diisi, tetapi tanpa cap bila bracketAi null', () => {
		const res = validateFinalBracket({
			...base,
			bracketAi: null,
			needsManualBracket: true,
			bracketFinal: 'berat'
		});
		expect(res).toEqual({ ok: true, bracket: 'berat' });
		const empty = validateFinalBracket({ ...base, needsManualBracket: true, bracketFinal: null });
		expect(empty.ok).toBe(false);
		if (!empty.ok) expect(empty.message).toContain('needs manual bracket');
	});

	it('menurunkan bracket selalu boleh', () => {
		expect(validateFinalBracket({ ...base, bracketAi: 'berat', bracketFinal: 'ringan' })).toEqual({
			ok: true,
			bracket: 'ringan'
		});
	});
});
