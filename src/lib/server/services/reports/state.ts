import { DomainError } from '../../errors';

export type ReportStatus =
	| 'reported'
	| 'valid'
	| 'claimed'
	| 'cleaned'
	| 'overdue_verification'
	| 'verified_clean'
	| 'rejected_after'
	| 'invalid'
	| 'expired';

export type ReportAction =
	| 'triage_valid'
	| 'triage_invalid'
	| 'claim'
	| 'claim_expire'
	| 'upload_after'
	| 'verify_clean'
	| 'verify_reject'
	| 'mark_overdue'
	| 'auto_verify'
	| 'expire_report';

/** Status terminal: tidak ada transisi keluar. */
export const TERMINAL_STATUSES: readonly ReportStatus[] = [
	'verified_clean',
	'invalid',
	'expired'
];

export function isTerminal(status: ReportStatus): boolean {
	return TERMINAL_STATUSES.includes(status);
}

/**
 * Tabel transisi state machine laporan (PRD §2.3).
 * `verify_reject` menghasilkan status `valid` kembali (bukan `rejected_after`):
 * hasil penolakan dicatat di tabel `verifications`, laporan kembali ke VALID (AC §2.2).
 */
const TRANSITIONS: Record<ReportAction, { from: readonly ReportStatus[]; to: ReportStatus }> = {
	triage_valid: { from: ['reported'], to: 'valid' },
	triage_invalid: { from: ['reported'], to: 'invalid' },
	claim: { from: ['valid'], to: 'claimed' },
	claim_expire: { from: ['claimed'], to: 'valid' },
	upload_after: { from: ['claimed'], to: 'cleaned' },
	verify_clean: { from: ['cleaned', 'overdue_verification'], to: 'verified_clean' },
	verify_reject: { from: ['cleaned', 'overdue_verification'], to: 'valid' },
	mark_overdue: { from: ['cleaned'], to: 'overdue_verification' },
	auto_verify: { from: ['overdue_verification'], to: 'verified_clean' },
	expire_report: { from: ['reported', 'valid'], to: 'expired' }
};

/** Status berikutnya, atau `null` bila aksi tidak sah dari status saat ini. */
export function nextStatus(current: ReportStatus, action: ReportAction): ReportStatus | null {
	const t = TRANSITIONS[action];
	return t.from.includes(current) ? t.to : null;
}

/** Terapkan transisi; lempar DomainError bila tidak sah. */
export function assertTransition(current: ReportStatus, action: ReportAction): ReportStatus {
	const next = nextStatus(current, action);
	if (!next) {
		throw new DomainError(
			'invalid_transition',
			`Aksi "${action}" tidak sah untuk laporan berstatus ${current}.`,
			409
		);
	}
	return next;
}

export interface Actor {
	id: number;
	role: 'user' | 'petugas' | 'admin';
	reputation: number;
}

export interface ClaimContext {
	report: { status: ReportStatus; reporterId: number; claimedBy: number | null };
	actor: Actor;
}

/**
 * Guard claim (PRD §2.2): hanya dari `valid`, tidak bisa klaim laporan sendiri,
 * laporan yang sedang diklaim orang lain tidak bisa di-claim.
 */
export function canClaim(ctx: ClaimContext): { ok: true } | { ok: false; code: string; message: string } {
	const { report, actor } = ctx;
	if (report.status !== 'valid') {
		return {
			ok: false,
			code: report.status === 'claimed' ? 'already_claimed' : 'invalid_status',
			message:
				report.status === 'claimed'
					? 'Laporan sudah diklaim orang lain. Cari laporan lain.'
					: 'Laporan ini tidak bisa diklaim saat ini.'
		};
	}
	if (report.reporterId === actor.id) {
		return {
			ok: false,
			code: 'self_claim',
			message: 'Kamu tidak bisa mengklaim laporan milik sendiri.'
		};
	}
	return { ok: true };
}

export interface VerifyContext {
	report: { status: ReportStatus; reporterId: number; claimedBy: number | null };
	verifier: Actor;
	/** Jarak verifier ke titik laporan (meter); null bila tidak dicatat (petugas self-verify). */
	distanceM: number | null;
	config: {
		verifier_checkin_radius_m: number;
		verifier_max_distance_m: number;
		verifier_min_reputation: number;
	};
}

/**
 * Guard verifikasi hybrid (PRD §2.2):
 * - hanya untuk `cleaned` / `overdue_verification`;
 * - segregation: bukan pelapor, bukan pembersih;
 *   **pengecualian**: petugas yang membersihkan boleh memverifikasi laporannya sendiri
 *   (bebas syarat reputasi & check-in) — tetap tidak boleh bila ia pelapor;
 * - verifikator user wajib: check-in ≤ radius, jarak ≤ maksimum, reputasi ≥ minimum.
 */
export function canVerify(
	ctx: VerifyContext
): { ok: true; selfVerify: boolean } | { ok: false; code: string; message: string } {
	const { report, verifier, distanceM, config } = ctx;

	if (report.status !== 'cleaned' && report.status !== 'overdue_verification') {
		return {
			ok: false,
			code: 'invalid_status',
			message: 'Laporan ini tidak sedang menunggu verifikasi.'
		};
	}

	if (report.reporterId === verifier.id) {
		return {
			ok: false,
			code: 'self_verify_forbidden',
			message: 'Pelapor tidak boleh memverifikasi laporannya sendiri.'
		};
	}

	const isPetugas = verifier.role === 'petugas' || verifier.role === 'admin';
	// Petugas/admin adalah verifikator berwenang: bebas syarat reputasi & check-in GPS user.
	// Tetap tidak boleh memverifikasi laporan yang ia laporkan sendiri (dicek di atas).
	// Self-verify (petugas yang membersihkan laporannya sendiri) ditandai lewat `selfVerify`.
	if (isPetugas) return { ok: true, selfVerify: report.claimedBy === verifier.id };

	if (report.claimedBy === verifier.id) {
		return {
			ok: false,
			code: 'self_verify_forbidden',
			message: 'Pembersih tidak boleh memverifikasi laporannya sendiri.'
		};
	}

	if (verifier.reputation < config.verifier_min_reputation) {
		return {
			ok: false,
			code: 'reputation_too_low',
			message: `Reputasi minimal untuk memverifikasi adalah ${config.verifier_min_reputation}.`
		};
	}

	if (distanceM === null) {
		return {
			ok: false,
			code: 'checkin_required',
			message: 'Kamu harus berada di lokasi laporan untuk memverifikasi.'
		};
	}
	if (distanceM > config.verifier_checkin_radius_m) {
		return {
			ok: false,
			code: 'too_far_checkin',
			message: `Kamu harus berada dalam radius ${config.verifier_checkin_radius_m} m dari titik laporan.`
		};
	}
	if (distanceM > config.verifier_max_distance_m) {
		return {
			ok: false,
			code: 'too_far',
			message: 'Jarakmu terlalu jauh dari laporan ini.'
		};
	}

	return { ok: true, selfVerify: false };
}

/**
 * Guard keputusan petugas (triage INVALID, override status, REJECTED_AFTER atas laporan sendiri):
 * hanya petugas/admin (PRD §2.4 poin 5).
 */
export function assertPetugas(actor: Actor, action: string): void {
	if (actor.role !== 'petugas' && actor.role !== 'admin') {
		throw new DomainError('forbidden', `Hanya petugas yang boleh melakukan ${action}.`, 403);
	}
}
