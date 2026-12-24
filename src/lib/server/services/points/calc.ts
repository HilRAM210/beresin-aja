export type Bracket = 'ringan' | 'sedang' | 'berat';

export interface PointConfig {
	point_cleaner_ringan: number;
	point_cleaner_sedang: number;
	point_cleaner_berat: number;
}

/** Poin pembersih dari bracket final (sumber nilai fixed, sudah dikonfirmasi verifikator). */
export function cleanerPoints(bracket: Bracket, cfg: PointConfig): number {
	switch (bracket) {
		case 'ringan':
			return cfg.point_cleaner_ringan;
		case 'sedang':
			return cfg.point_cleaner_sedang;
		case 'berat':
			return cfg.point_cleaner_berat;
	}
}

/**
 * Split poin pembersih saat auto-verify (PRD §2.2): sebagian `ratio` cair,
 * sisanya tetap `pending` sampai sampling admin.
 */
export function splitAutoVerify(
	points: number,
	ratio: number
): { released: number; remaining: number } {
	const released = Math.floor(points * Math.min(Math.max(ratio, 0), 1));
	return { released, remaining: points - released };
}

/** Ubah reputasi (0–100) dengan delta dari config; hasil selalu di-clamp. */
export function clampReputation(current: number, delta: number): number {
	return Math.min(100, Math.max(0, current + delta));
}

export interface LedgerRowLike {
	points: number;
	state: 'pending' | 'available' | 'revoked';
}

export interface Balance {
	available: number;
	pending: number;
	revoked: number;
}

/**
 * Agregasi saldo dari baris ledger.
 * Sumber kebenaran saldo = total `available` (termasuk baris `redemption` yang points-nya negatif).
 */
export function sumBalance(rows: LedgerRowLike[]): Balance {
	const out: Balance = { available: 0, pending: 0, revoked: 0 };
	for (const row of rows) {
		out[row.state] += row.points;
	}
	return out;
}
