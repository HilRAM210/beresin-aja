import { describe, expect, it } from 'vitest';
import { CONFIG_DEFAULTS, CONFIG_KEYS, parseConfigValue } from './config-schema';

describe('config-schema', () => {
	it('mengandung semua key yang dikunci di plan (±33)', () => {
		expect(CONFIG_KEYS.length).toBeGreaterThanOrEqual(33);
		expect(CONFIG_DEFAULTS.auto_verify_enabled).toBe(false);
		expect(CONFIG_DEFAULTS.verification_overdue_hours).toBe(72);
		expect(CONFIG_DEFAULTS.auto_verify_point_ratio).toBeCloseTo(0.7);
		expect(CONFIG_DEFAULTS.hotspot_threshold).toBe(3);
		expect(CONFIG_DEFAULTS.hotspot_period_days).toBe(30);
		expect(CONFIG_DEFAULTS.report_area_banten_enabled).toBe(true);
		expect(CONFIG_DEFAULTS.report_area_outside_banten_enabled).toBe(false);
	});

	it('mem-parse string dari form admin', () => {
		expect(parseConfigValue('claim_timeout_hours', '48')).toBe(48);
		expect(parseConfigValue('auto_verify_enabled', 'true')).toBe(true);
		expect(parseConfigValue('auto_verify_point_ratio', '0.5')).toBeCloseTo(0.5);
	});

	it('menolak nilai tidak valid', () => {
		expect(() => parseConfigValue('auto_verify_point_ratio', 1.5)).toThrow();
		expect(() => parseConfigValue('point_reporter', -1)).toThrow();
		expect(() => parseConfigValue('auto_verify_enabled', 'bukan-boolean')).toThrow();
	});
});
