import { describe, expect, it } from 'vitest';
import { DomainError } from '../../errors';
import { assertInBanten, isInBanten } from './banten';

describe('isInBanten', () => {
	it('kota di Banten → true', () => {
		expect(isInBanten(-6.12, 106.15)).toBe(true); // Serang
		expect(isInBanten(-6.0, 106.05)).toBe(true); // Cilegon
		expect(isInBanten(-6.18, 106.63)).toBe(true); // Tangerang
		expect(isInBanten(-6.31, 106.1)).toBe(true); // Pandeglang
	});

	it('di luar Banten → false', () => {
		expect(isInBanten(-6.2, 106.82)).toBe(false); // Jakarta
		expect(isInBanten(-6.9, 107.6)).toBe(false); // Bandung
		expect(isInBanten(-5.4, 105.2)).toBe(false); // Lampung
	});
});

describe('assertInBanten', () => {
	it('melempar DomainError dengan pesan jelas untuk lokasi di luar wilayah', () => {
		expect(() => assertInBanten(-6.2, 106.82)).toThrowError(DomainError);
		try {
			assertInBanten(-6.2, 106.82);
		} catch (err) {
			expect((err as DomainError).code).toBe('out_of_area');
			expect((err as DomainError).message).toContain('Banten');
		}
	});

	it('lolos untuk lokasi di dalam Banten', () => {
		expect(() => assertInBanten(-6.12, 106.15)).not.toThrow();
	});
});
