import { describe, expect, it } from 'vitest';
import { pickDuplicatePrimary, type RelationCandidate } from './relations';
import { parseInput, createReportSchema } from './schemas';

function candidate(over: Partial<RelationCandidate> & { id: number }): RelationCandidate {
	return {
		status: 'valid',
		lat: -6.12,
		lng: 106.15,
		createdAt: new Date('2026-12-20T10:00:00Z'),
		relationType: null,
		duplicateOfId: null,
		...over
	};
}

describe('pickDuplicatePrimary (PRD §2.4 poin 8)', () => {
	it('mengembalikan laporan paling awal dalam radius', () => {
		const list = [
			candidate({ id: 2, createdAt: new Date('2026-12-20T11:00:00Z') }),
			candidate({ id: 1, createdAt: new Date('2026-12-20T09:00:00Z'), lat: -6.12005, lng: 106.15002 })
		];
		const out = pickDuplicatePrimary(list, { lat: -6.12, lng: 106.15 }, 30);
		expect(out?.id).toBe(1);
	});

	it('mengabaikan kandidat di luar radius', () => {
		// ~11 km ke timur
		const list = [candidate({ id: 5, lng: 106.25 })];
		expect(pickDuplicatePrimary(list, { lat: -6.12, lng: 106.15 }, 30)).toBeNull();
	});

	it('mengabaikan laporan invalid/expired dan duplikat non-utama', () => {
		const list = [
			candidate({ id: 7, status: 'invalid', createdAt: new Date('2026-12-20T08:00:00Z') }),
			candidate({ id: 8, status: 'expired', createdAt: new Date('2026-12-20T08:30:00Z') }),
			candidate({
				id: 9,
				relationType: 'duplicate',
				duplicateOfId: 3,
				createdAt: new Date('2026-12-20T09:00:00Z')
			}),
			candidate({ id: 3, createdAt: new Date('2026-12-20T10:00:00Z') })
		];
		expect(pickDuplicatePrimary(list, { lat: -6.12, lng: 106.15 }, 30)?.id).toBe(3);
	});

	it('mengabaikan laporan verified_clean (itu recurrence, bukan duplicate)', () => {
		const list = [
			candidate({ id: 4, status: 'verified_clean', createdAt: new Date('2026-12-20T08:00:00Z') })
		];
		expect(pickDuplicatePrimary(list, { lat: -6.12, lng: 106.15 }, 30)).toBeNull();
	});
});

describe('createReportSchema', () => {
	const valid = {
		title: 'Tumpukan plastik',
		description: 'Di bahu jalan',
		lat: -6.12,
		lng: 106.15,
		placeLabel: 'Jl. Ciceri'
	};

	it('menerima input valid', () => {
		const res = parseInput(createReportSchema, valid);
		expect(res.ok).toBe(true);
	});

	it('menolak judul terlalu pendek dengan pesan ramah', () => {
		const res = parseInput(createReportSchema, { ...valid, title: 'ab' });
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.message).toContain('Judul');
	});

	it('menolak koordinat di luar rentang', () => {
		const res = parseInput(createReportSchema, { ...valid, lat: 200 });
		expect(res.ok).toBe(false);
	});
});
