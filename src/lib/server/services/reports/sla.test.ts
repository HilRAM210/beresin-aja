import { describe, expect, it } from 'vitest';
import { computeSlaDeadline, hoursSince, isSlaOverdue, remainingMs } from './sla';

const now = new Date('2026-12-24T10:00:00Z');
const hoursAgo = (h: number) => new Date(now.getTime() - h * 60 * 60 * 1000);
const hoursAhead = (h: number) => new Date(now.getTime() + h * 60 * 60 * 1000);

describe('computeSlaDeadline', () => {
	it('menambah jumlah jam SLA', () => {
		const created = new Date('2026-12-24T00:00:00Z');
		expect(computeSlaDeadline(created, 12).toISOString()).toBe('2026-12-24T12:00:00.000Z');
	});
});

describe('isSlaOverdue', () => {
	it('true bila reported dan lewat slaDeadline', () => {
		expect(
			isSlaOverdue({ status: 'reported', slaDeadline: hoursAgo(1), createdAt: hoursAgo(13) }, now)
		).toBe(true);
	});

	it('false bila masih dalam SLA', () => {
		expect(
			isSlaOverdue({ status: 'reported', slaDeadline: hoursAhead(2), createdAt: hoursAgo(10) }, now)
		).toBe(false);
	});

	it('fallback created_at + slaTriageHours bila slaDeadline null', () => {
		expect(
			isSlaOverdue({ status: 'reported', slaDeadline: null, createdAt: hoursAgo(13) }, now, 12)
		).toBe(true);
		expect(
			isSlaOverdue({ status: 'reported', slaDeadline: null, createdAt: hoursAgo(2) }, now, 12)
		).toBe(false);
	});

	it('selalu false untuk status selain reported', () => {
		expect(
			isSlaOverdue({ status: 'valid', slaDeadline: hoursAgo(99), createdAt: hoursAgo(100) }, now)
		).toBe(false);
	});
});

describe('remainingMs & hoursSince', () => {
	it('remainingMs positif/negatif sesuai arah', () => {
		expect(remainingMs(hoursAhead(2), now)).toBe(2 * 60 * 60 * 1000);
		expect(remainingMs(hoursAgo(2), now)).toBe(-2 * 60 * 60 * 1000);
	});

	it('hoursSince menghitung selisih jam', () => {
		expect(hoursSince(hoursAgo(5), now)).toBe(5);
	});
});
