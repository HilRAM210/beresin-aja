import { describe, expect, it } from 'vitest';
import { isAllowedReportArea, isInBanten } from './banten';

const SERANG = { lat: -6.12, lng: 106.15 };
const JAKARTA = { lat: -6.2, lng: 106.82 };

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

describe('isAllowedReportArea', () => {
	it('default (Banten saja): Banten lolos, luar ditolak', () => {
		const opts = { allowBanten: true, allowOutsideBanten: false };
		expect(isAllowedReportArea(SERANG.lat, SERANG.lng, opts)).toBe(true);
		expect(isAllowedReportArea(JAKARTA.lat, JAKARTA.lng, opts)).toBe(false);
	});

	it('keduanya aktif: di mana pun lolos', () => {
		const opts = { allowBanten: true, allowOutsideBanten: true };
		expect(isAllowedReportArea(SERANG.lat, SERANG.lng, opts)).toBe(true);
		expect(isAllowedReportArea(JAKARTA.lat, JAKARTA.lng, opts)).toBe(true);
	});

	it('hanya luar Banten: Banten ditolak, luar lolos', () => {
		const opts = { allowBanten: false, allowOutsideBanten: true };
		expect(isAllowedReportArea(SERANG.lat, SERANG.lng, opts)).toBe(false);
		expect(isAllowedReportArea(JAKARTA.lat, JAKARTA.lng, opts)).toBe(true);
	});

	it('keduanya mati: semua ditolak', () => {
		const opts = { allowBanten: false, allowOutsideBanten: false };
		expect(isAllowedReportArea(SERANG.lat, SERANG.lng, opts)).toBe(false);
		expect(isAllowedReportArea(JAKARTA.lat, JAKARTA.lng, opts)).toBe(false);
	});
});
