import { describe, expect, it } from 'vitest';
import { clampReputation, cleanerPoints, splitAutoVerify, sumBalance } from './calc';

const cfg = { point_cleaner_ringan: 20, point_cleaner_sedang: 35, point_cleaner_berat: 50 };

describe('cleanerPoints', () => {
	it('mengikuti bracket final', () => {
		expect(cleanerPoints('ringan', cfg)).toBe(20);
		expect(cleanerPoints('sedang', cfg)).toBe(35);
		expect(cleanerPoints('berat', cfg)).toBe(50);
	});
});

describe('splitAutoVerify (rasio 0.7)', () => {
	it('70% cair, sisanya pending', () => {
		expect(splitAutoVerify(50, 0.7)).toEqual({ released: 35, remaining: 15 });
	});

	it('dibulatkan ke bawah untuk porsi yang cair', () => {
		expect(splitAutoVerify(51, 0.7)).toEqual({ released: 35, remaining: 16 });
	});

	it('rasio 1 → semua cair', () => {
		expect(splitAutoVerify(35, 1)).toEqual({ released: 35, remaining: 0 });
	});
});

describe('clampReputation', () => {
	it('menambah/mengurangi delta dan clamp 0–100', () => {
		expect(clampReputation(50, 2)).toBe(52);
		expect(clampReputation(50, -10)).toBe(40);
		expect(clampReputation(99, 5)).toBe(100);
		expect(clampReputation(3, -10)).toBe(0);
	});
});

describe('sumBalance', () => {
	it('menjumlahkan per state; baris redemption (negatif) mengurangi available', () => {
		const rows = [
			{ points: 10, state: 'available' as const },
			{ points: 35, state: 'available' as const },
			{ points: -500, state: 'available' as const },
			{ points: 40, state: 'pending' as const },
			{ points: 10, state: 'revoked' as const }
		];
		expect(sumBalance(rows)).toEqual({ available: -455, pending: 40, revoked: 10 });
	});

	it('saldo 0 untuk ledger kosong', () => {
		expect(sumBalance([])).toEqual({ available: 0, pending: 0, revoked: 0 });
	});
});
