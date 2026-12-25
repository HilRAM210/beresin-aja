import { describe, expect, it } from 'vitest';
import {
	formatDistance,
	formatDuration,
	formatNumber,
	formatRemaining,
	formatSignedPoints,
	timeAgo
} from './format';

describe('format tampilan', () => {
	it('timeAgo konsisten tanpa singkatan', () => {
		const now = new Date('2026-12-25T12:00:00Z');
		expect(timeAgo(new Date('2026-12-25T11:59:30Z'), now)).toBe('baru saja');
		expect(timeAgo(new Date('2026-12-25T11:25:00Z'), now)).toBe('35 menit lalu');
		expect(timeAgo(new Date('2026-12-25T10:00:00Z'), now)).toBe('2 jam lalu');
		expect(timeAgo(new Date('2026-12-24T12:00:00Z'), now)).toBe('1 hari lalu');
		expect(timeAgo(null)).toBe('-');
	});

	it('formatDuration memakai satuan Indonesia', () => {
		expect(formatDuration(35 * 60_000)).toBe('35 menit');
		expect(formatDuration((2 * 60 + 5) * 60_000)).toBe('2 jam 5 menit');
		expect(formatDuration((26 * 60) * 60_000)).toBe('1 hari 2 jam');
		expect(formatDuration(0)).toBe('0 menit');
	});

	it('formatRemaining selalu menyebut acuan waktunya', () => {
		expect(formatRemaining((2 * 60 + 5) * 60_000, 'batas triase')).toBe(
			'Batas triase: sisa 2 jam 5 menit'
		);
		expect(formatRemaining(-(2 * 60 + 5) * 60_000, 'batas triase')).toBe(
			'Lewat batas triase 2 jam 5 menit'
		);
		expect(formatRemaining(30 * 60_000)).toBe('Sisa 30 menit');
		expect(formatRemaining(-30 * 60_000)).toBe('Lewat 30 menit');
		expect(formatRemaining(null)).toBe('-');
	});

	it('format angka & jarak', () => {
		expect(formatNumber(1000)).toBe('1.000');
		expect(formatSignedPoints(50)).toBe('+50');
		expect(formatSignedPoints(-20)).toBe('-20');
		expect(formatDistance(850)).toBe('850 m');
		expect(formatDistance(2400)).toBe('2,4 km');
		expect(formatDistance(null)).toBe('-');
	});
});
