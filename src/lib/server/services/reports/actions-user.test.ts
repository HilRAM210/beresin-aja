import { describe, expect, it } from 'vitest';
import { explainUserVerifyEligibility } from './verify-eligibility';
import type { Actor, ReportStatus } from './state';

const cfg = { checkinRadiusM: 500, maxDistanceM: 5000, minReputation: 60 };
const actor: Actor = { id: 10, role: 'user', reputation: 70 };
const baseReport = { status: 'cleaned' as ReportStatus, reporterId: 1, claimedBy: 2 };

describe('explainUserVerifyEligibility (PRD §2.2 verifikasi hybrid)', () => {
	it('user eligible dalam radius & reputasi cukup → ok', () => {
		const res = explainUserVerifyEligibility({
			report: baseReport,
			actor,
			distanceM: 120,
			checkinConfig: cfg
		});
		expect(res.ok).toBe(true);
	});

	it('pelapor tidak boleh verifikasi laporannya sendiri', () => {
		const res = explainUserVerifyEligibility({
			report: { ...baseReport, reporterId: actor.id },
			actor,
			distanceM: 50,
			checkinConfig: cfg
		});
		expect(res.ok).toBe(false);
	});

	it('pembersih tidak boleh verifikasi laporannya sendiri', () => {
		const res = explainUserVerifyEligibility({
			report: { ...baseReport, claimedBy: actor.id },
			actor,
			distanceM: 50,
			checkinConfig: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.message).toContain('Pembersih');
	});

	it('reputasi di bawah minimum → ditolak', () => {
		const res = explainUserVerifyEligibility({
			report: baseReport,
			actor: { ...actor, reputation: 55 },
			distanceM: 50,
			checkinConfig: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.message).toContain('60');
	});

	it('tanpa GPS check-in → ditolak', () => {
		const res = explainUserVerifyEligibility({
			report: baseReport,
			actor,
			distanceM: null,
			checkinConfig: cfg
		});
		expect(res.ok).toBe(false);
	});

	it('di luar radius check-in 500 m → ditolak, di luar 5 km → ditolak', () => {
		expect(
			explainUserVerifyEligibility({ report: baseReport, actor, distanceM: 800, checkinConfig: cfg }).ok
		).toBe(false);
		expect(
			explainUserVerifyEligibility({ report: baseReport, actor, distanceM: 6000, checkinConfig: cfg }).ok
		).toBe(false);
	});
});
