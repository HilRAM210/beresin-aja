import type { Bracket } from '../points/calc';

export const BRACKET_ORDER: Record<Bracket, number> = { ringan: 0, sedang: 1, berat: 2 };

export interface FinalBracketInput {
	bracketAi: Bracket | null;
	bracketCleaner: Bracket | null;
	bracketFinal: Bracket | null;
	needsManualBracket: boolean;
	capStep: number;
}

export type FinalBracketResult =
	| { ok: true; bracket: Bracket }
	| { ok: false; message: string };

/**
 * Validasi bracket final yang dikonfirmasi verifikator (PRD §2.2, §3):
 * - wajib diisi (terutama bila AI gagal / `needsManualBracket`);
 * - kenaikan di atas estimasi pelapor (`bracketAi`) dibatasi `bracket_cap_step` tingkat.
 */
export function validateFinalBracket(input: FinalBracketInput): FinalBracketResult {
	if (!input.bracketFinal) {
		return {
			ok: false,
			message: input.needsManualBracket
				? 'Bracket final wajib diisi karena estimasi AI tidak tersedia (needs manual bracket).'
				: 'Bracket final wajib dipilih.'
		};
	}
	if (input.bracketAi) {
		const diff = BRACKET_ORDER[input.bracketFinal] - BRACKET_ORDER[input.bracketAi];
		if (diff > input.capStep) {
			return {
				ok: false,
				message: `Kenaikan bracket melebihi batas (maks. ${input.capStep} tingkat di atas estimasi pelapor: ${input.bracketAi}).`
			};
		}
	}
	return { ok: true, bracket: input.bracketFinal };
}
