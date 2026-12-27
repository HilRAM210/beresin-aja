import { describe, expect, it } from 'vitest';
import { clusterRecurrenceHotspots, type RecurrencePoint } from './hotspot';

function point(over: Partial<RecurrencePoint> & { id: number }): RecurrencePoint {
	return {
		placeLabel: 'Titik A',
		lat: -6.12,
		lng: 106.15,
		createdAt: new Date('2026-12-20T10:00:00Z'),
		relatedReportId: 1,
		...over
	};
}

describe('clusterRecurrenceHotspots', () => {
	it('mengelompokkan recurrence berdekatan dalam radius dan memenuhi ambang', () => {
		const points = [
			point({ id: 1 }),
			point({ id: 2, lat: -6.1201 }),
			point({ id: 3, lat: -6.1202, placeLabel: 'Titik A (selatan)' })
		];
		const out = clusterRecurrenceHotspots(points, { radiusM: 30, threshold: 3 });
		expect(out).toHaveLength(1);
		expect(out[0].total).toBe(3);
		expect(out[0].reportIds).toEqual([1, 2, 3]);
		// label mayoritas
		expect(out[0].placeLabel).toBe('Titik A');
		expect(out[0].firstSeen.toISOString()).toBe('2026-12-20T10:00:00.000Z');
	});

	it('tidak menghitung cluster di bawah ambang', () => {
		const points = [point({ id: 1 }), point({ id: 2, lat: -6.1201 })];
		expect(clusterRecurrenceHotspots(points, { radiusM: 30, threshold: 3 })).toEqual([]);
	});

	it('memisahkan titik yang berjauhan (> radius)', () => {
		const points = [
			point({ id: 1 }),
			point({ id: 2, lat: -6.1201 }),
			point({ id: 3, lat: -6.1202 }),
			// ~1.1 km ke timur
			point({ id: 4, lng: 106.16 }),
			point({ id: 5, lng: 106.16005 }),
			point({ id: 6, lng: 106.1601 })
		];
		const out = clusterRecurrenceHotspots(points, { radiusM: 30, threshold: 3 });
		expect(out).toHaveLength(2);
		expect(out.map((h) => h.total)).toEqual([3, 3]);
	});

	it('rantai recurrence A→B→C→D di titik sama tetap satu hotspot (tidak pecah per related_report_id)', () => {
		const points = [
			point({ id: 10, relatedReportId: 1, createdAt: new Date('2026-12-01T01:00:00Z') }),
			point({ id: 11, relatedReportId: 10, createdAt: new Date('2026-12-02T01:00:00Z') }),
			point({ id: 12, relatedReportId: 11, createdAt: new Date('2026-12-03T01:00:00Z') })
		];
		const out = clusterRecurrenceHotspots(points, { radiusM: 30, threshold: 3 });
		expect(out).toHaveLength(1);
		expect(out[0].total).toBe(3);
		expect(out[0].relatedReportIds).toEqual([1, 10, 11]);
	});
});
