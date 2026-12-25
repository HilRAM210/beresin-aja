import { describe, expect, it } from 'vitest';
import {
	AUDIT_ACTIONS,
	LEDGER_ROLES,
	PHOTO_STAGES,
	POINT_STATES,
	RELATIONS,
	REPORT_STATUS,
	ROLES,
	VOLUME_LEVELS,
	auditActionLabel,
	ledgerRoleLabel,
	photoStageLabel,
	photoStageShort,
	pointStateLabel,
	relationLabel,
	roleLabel,
	statusDescription,
	statusLabel,
	statusShort,
	volumeLevelLabel
} from './labels';

describe('kamus label kanonik', () => {
	it('memuat 9 status laporan PRD', () => {
		expect(Object.keys(REPORT_STATUS).sort()).toEqual(
			[
				'claimed',
				'cleaned',
				'expired',
				'invalid',
				'overdue_verification',
				'rejected_after',
				'reported',
				'valid',
				'verified_clean'
			].sort()
		);
	});

	it('setiap label unik (tidak ada dua status dengan label sama)', () => {
		const labels = Object.values(REPORT_STATUS).map((s) => s.label);
		expect(new Set(labels).size).toBe(labels.length);
		const shorts = Object.values(REPORT_STATUS).map((s) => s.short);
		expect(new Set(shorts).size).toBe(shorts.length);
	});

	it('statusLabel/statusShort fallback jujur untuk status tak dikenal', () => {
		expect(statusLabel('mystery_status')).toBe('mystery_status');
		expect(statusShort('mystery_status')).toBe('mystery_status');
		expect(statusDescription('mystery_status')).toBe('mystery_status');
		expect(statusLabel(null)).toBe('-');
		expect(statusShort(undefined)).toBe('-');
	});

	it('label kanonik sesuai keputusan plan', () => {
		expect(statusLabel('claimed')).toBe('Sedang Dibersihkan');
		expect(statusShort('claimed')).toBe('Diklaim');
		expect(statusLabel('overdue_verification')).toBe('Lewat Tenggat Verifikasi');
		expect(statusShort('verified_clean')).toBe('Selesai');
		expect(statusLabel('verified_clean')).toBe('Terverifikasi Bersih');
	});

	it('state poin & peran konsisten', () => {
		expect(pointStateLabel('pending')).toBe('Menunggu');
		expect(pointStateLabel('available')).toBe('Tersedia');
		expect(pointStateLabel('revoked')).toBe('Dibatalkan');
		expect(pointStateLabel('unknown')).toBe('unknown');
		expect(roleLabel('user')).toBe('Warga');
		expect(ledgerRoleLabel('cleaner')).toBe('Pembersih');
		expect(Object.keys(POINT_STATES)).toHaveLength(3);
		expect(Object.keys(ROLES)).toHaveLength(3);
		expect(Object.keys(LEDGER_ROLES)).toHaveLength(4);
	});

	it('tingkat volume & relasi', () => {
		expect(volumeLevelLabel('ringan')).toBe('Ringan');
		expect(volumeLevelLabel(null)).toBe('-');
		expect(Object.keys(VOLUME_LEVELS)).toHaveLength(3);
		expect(relationLabel('duplicate')).toBe('Duplikat');
		expect(relationLabel('recurrence')).toBe('Laporan Berulang');
	});

	it('stage foto punya label & singkatan', () => {
		expect(photoStageLabel('before_reporter')).toBe('Foto Awal');
		expect(photoStageShort('after')).toBe('Sesudah');
		expect(photoStageLabel('unknown')).toBe('unknown');
		expect(Object.keys(PHOTO_STAGES)).toHaveLength(3);
	});

	it('semua aksi audit punya label Indonesia', () => {
		for (const action of Object.keys(AUDIT_ACTIONS)) {
			const label = auditActionLabel(action);
			expect(label).not.toBe(action);
			expect(label).not.toMatch(/[A-Z_]{2,}/); // tidak ada kode ALL-CAPS
		}
		expect(auditActionLabel('UNKNOWN_ACTION')).toBe('UNKNOWN_ACTION');
	});
});
