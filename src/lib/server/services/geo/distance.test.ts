import { describe, expect, it } from 'vitest';
import { distanceMeters, withinRadius } from './distance';

describe('distanceMeters (haversine)', () => {
	it('0 untuk titik yang sama', () => {
		expect(distanceMeters({ lat: -6.12, lng: 106.15 }, { lat: -6.12, lng: 106.15 })).toBe(0);
	});

	it('1 derajat longitude di ekuator ≈ 111 km', () => {
		const d = distanceMeters({ lat: 0, lng: 0 }, { lat: 0, lng: 1 });
		expect(d).toBeGreaterThan(110000);
		expect(d).toBeLessThan(112500);
	});

	it('Serang → Cilegon dalam hitungan puluhan km', () => {
		const d = distanceMeters({ lat: -6.12, lng: 106.15 }, { lat: -6.0, lng: 106.05 });
		expect(d).toBeGreaterThan(10000);
		expect(d).toBeLessThan(25000);
	});
});

describe('withinRadius', () => {
	it('true bila dalam radius, false bila di luar', () => {
		const a = { lat: -6.12, lng: 106.15 };
		const b = { lat: -6.121, lng: 106.151 }; // ≈ 156 m dari a
		expect(withinRadius(a, b, 200)).toBe(true);
		expect(withinRadius(a, b, 100)).toBe(false);
	});
});
