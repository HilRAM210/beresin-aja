import { describe, expect, it } from 'vitest';
import { DomainError } from '../../errors';
import {
	assertPetugas,
	assertTransition,
	canClaim,
	canVerify,
	isTerminal,
	nextStatus
} from './state';

const cfg = {
	verifier_checkin_radius_m: 500,
	verifier_max_distance_m: 5000,
	verifier_min_reputation: 60
};

describe('nextStatus / assertTransition', () => {
	it('reported → valid (triage_valid)', () => {
		expect(nextStatus('reported', 'triage_valid')).toBe('valid');
	});

	it('valid → claimed (claim)', () => {
		expect(nextStatus('valid', 'claim')).toBe('claimed');
	});

	it('claimed → cleaned (upload_after)', () => {
		expect(nextStatus('claimed', 'upload_after')).toBe('cleaned');
	});

	it('cleaned & overdue → verified_clean (verify_clean)', () => {
		expect(nextStatus('cleaned', 'verify_clean')).toBe('verified_clean');
		expect(nextStatus('overdue_verification', 'verify_clean')).toBe('verified_clean');
	});

	it('verify_reject mengembalikan status ke valid (bukan rejected_after)', () => {
		expect(nextStatus('cleaned', 'verify_reject')).toBe('valid');
		expect(nextStatus('overdue_verification', 'verify_reject')).toBe('valid');
	});

	it('cleaned → overdue_verification (mark_overdue)', () => {
		expect(nextStatus('cleaned', 'mark_overdue')).toBe('overdue_verification');
	});

	it('aksi tidak sah dari status salah → null / DomainError', () => {
		expect(nextStatus('reported', 'claim')).toBeNull();
		expect(nextStatus('verified_clean', 'verify_clean')).toBeNull();
		expect(() => assertTransition('reported', 'claim')).toThrowError(DomainError);
	});

	it('status terminal', () => {
		expect(isTerminal('verified_clean')).toBe(true);
		expect(isTerminal('invalid')).toBe(true);
		expect(isTerminal('expired')).toBe(true);
		expect(isTerminal('cleaned')).toBe(false);
	});
});

describe('canClaim (segregation pelapor ≠ pembersih)', () => {
	const report = { status: 'valid' as const, reporterId: 1, claimedBy: null };

	it('user lain boleh claim laporan valid', () => {
		expect(canClaim({ report, actor: { id: 2, role: 'user', reputation: 50 } }).ok).toBe(true);
	});

	it('pelapor tidak boleh claim laporannya sendiri', () => {
		const res = canClaim({ report, actor: { id: 1, role: 'user', reputation: 50 } });
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('self_claim');
	});

	it('laporan yang sudah diklaim tidak bisa diklaim lagi', () => {
		const res = canClaim({
			report: { ...report, status: 'claimed', claimedBy: 3 },
			actor: { id: 2, role: 'user', reputation: 50 }
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('already_claimed');
	});
});

describe('canVerify (hybrid + pengecualian petugas self-verify)', () => {
	const report = { status: 'cleaned' as const, reporterId: 1, claimedBy: 2 };

	it('verifikator user yang eligible lolos', () => {
		const res = canVerify({
			report,
			verifier: { id: 3, role: 'user', reputation: 70 },
			distanceM: 120,
			config: cfg
		});
		expect(res).toEqual({ ok: true, selfVerify: false });
	});

	it('pelapor tidak boleh memverifikasi laporannya sendiri', () => {
		const res = canVerify({
			report,
			verifier: { id: 1, role: 'user', reputation: 90 },
			distanceM: 10,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('self_verify_forbidden');
	});

	it('user biasa yang membersihkan tidak boleh self-verify', () => {
		const res = canVerify({
			report,
			verifier: { id: 2, role: 'user', reputation: 90 },
			distanceM: 10,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('self_verify_forbidden');
	});

	it('petugas pembersih BOLEH memverifikasi laporannya sendiri (bebas check-in & reputasi)', () => {
		const res = canVerify({
			report: { ...report, claimedBy: 7 },
			verifier: { id: 7, role: 'petugas', reputation: 0 },
			distanceM: null,
			config: cfg
		});
		expect(res).toEqual({ ok: true, selfVerify: true });
	});

	it('petugas lain (bukan pembersih) boleh memverifikasi tanpa check-in & syarat reputasi', () => {
		const res = canVerify({
			report,
			verifier: { id: 5, role: 'petugas', reputation: 0 },
			distanceM: null,
			config: cfg
		});
		expect(res).toEqual({ ok: true, selfVerify: false });
	});

	it('admin lain boleh memverifikasi tanpa check-in', () => {
		const res = canVerify({
			report,
			verifier: { id: 6, role: 'admin', reputation: 0 },
			distanceM: null,
			config: cfg
		});
		expect(res).toEqual({ ok: true, selfVerify: false });
	});

	it('petugas yang jadi pelapor tetap dilarang', () => {
		const res = canVerify({
			report: { ...report, claimedBy: 8 },
			verifier: { id: 1, role: 'petugas', reputation: 90 },
			distanceM: null,
			config: cfg
		});
		expect(res.ok).toBe(false);
	});

	it('user dengan reputasi di bawah minimum ditolak', () => {
		const res = canVerify({
			report,
			verifier: { id: 3, role: 'user', reputation: 55 },
			distanceM: 100,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('reputation_too_low');
	});

	it('user di luar radius check-in ditolak', () => {
		const res = canVerify({
			report,
			verifier: { id: 3, role: 'user', reputation: 70 },
			distanceM: 900,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('too_far_checkin');
	});

	it('tanpa check-in GPS ditolak', () => {
		const res = canVerify({
			report,
			verifier: { id: 3, role: 'user', reputation: 70 },
			distanceM: null,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('checkin_required');
	});

	it('status selain cleaned/overdue ditolak', () => {
		const res = canVerify({
			report: { ...report, status: 'valid' },
			verifier: { id: 3, role: 'user', reputation: 70 },
			distanceM: 100,
			config: cfg
		});
		expect(res.ok).toBe(false);
		if (!res.ok) expect(res.code).toBe('invalid_status');
	});
});

describe('assertPetugas (hanya petugas yang boleh INVALID)', () => {
	it('user biasa ditolak', () => {
		expect(() => assertPetugas({ id: 3, role: 'user', reputation: 70 }, 'INVALID')).toThrowError(
			DomainError
		);
	});

	it('petugas lolos', () => {
		expect(() => assertPetugas({ id: 3, role: 'petugas', reputation: 70 }, 'INVALID')).not.toThrow();
	});
});
