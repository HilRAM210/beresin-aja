import { eq } from 'drizzle-orm';
import { db } from '../../db/index';
import { reports, users } from '../../db/schema';
import { DomainError } from '../../errors';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { clampReputation, type Bracket } from '../points/calc';
import { revokePendingForReport } from '../points/ledger';
import { assertPetugas, assertTransition, type Actor, type ReportStatus } from './state';

const BRACKETS: readonly Bracket[] = ['ringan', 'sedang', 'berat'];

export function isBracket(value: unknown): value is Bracket {
	return typeof value === 'string' && (BRACKETS as readonly string[]).includes(value);
}

export interface TriageInput {
	decision: 'valid' | 'invalid';
	/** Wajib untuk `invalid`. */
	reason?: string;
	note?: string;
	/** Hanya dipakai bila laporan bertanda `needs_manual_bracket`. */
	bracketManual?: Bracket | null;
}

/**
 * Triage laporan REPORTED → VALID / INVALID (PRD §2.2, §2.4 poin 5).
 * - VALID: buka untuk di-claim; petugas bisa sekaligus mengisi bracket manual bila AI gagal.
 * - INVALID: alasan wajib; poin pelapor pending di-revoke + reputasi turun; audit INVALID_REPORT.
 */
export async function triageReport(
	actor: Actor,
	reportId: number,
	input: TriageInput
): Promise<{ status: ReportStatus }> {
	assertPetugas(actor, 'triage laporan');
	const deltaInvalid = await getConfig('reputation_delta_invalid');
	const now = new Date();

	return db.transaction(async (tx) => {
		const [report] = await tx.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

		const action = input.decision === 'valid' ? 'triage_valid' : 'triage_invalid';
		const next = assertTransition(report.status as ReportStatus, action);

		const patch: Partial<typeof reports.$inferInsert> = {
			status: next,
			triagedBy: actor.id,
			triagedAt: now,
			updatedAt: now
		};

		if (input.decision === 'valid') {
			if (input.bracketManual != null) {
				if (!isBracket(input.bracketManual)) {
					throw new DomainError('invalid_bracket', 'Tingkat volume tidak dikenal.', 400);
				}
				if (!report.needsManualBracket) {
					throw new DomainError(
						'new_manual_not_needed',
						'Laporan ini tidak ditandai butuh bracket manual.',
						400
					);
				}
				patch.bracketAi = input.bracketManual;
				patch.confidence = null;
				patch.needsManualBracket = false;
			}
			await tx.update(reports).set(patch).where(eq(reports.id, reportId));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(reportId),
				before: {
					status: report.status,
					bracketAi: report.bracketAi,
					needsManualBracket: report.needsManualBracket
				},
				after: {
					status: next,
					bracketAi: patch.bracketAi ?? report.bracketAi,
					needsManualBracket: patch.needsManualBracket ?? report.needsManualBracket
				}
			});
		} else {
			const reason = input.reason?.trim() ?? '';
			if (reason.length < 3) {
				throw new DomainError('reason_required', 'Alasan penolakan wajib diisi, minimal 3 karakter.', 400);
			}
			await tx.update(reports).set(patch).where(eq(reports.id, reportId));

			// Poin pending pelapor dibatalkan + reputasi turun
			await revokePendingForReport(tx, reportId, { role: 'reporter' });
			const [reporter] = await tx
				.select({ id: users.id, reputation: users.reputation })
				.from(users)
				.where(eq(users.id, report.reporterId))
				.limit(1);
			if (reporter) {
				await tx
					.update(users)
					.set({ reputation: clampReputation(reporter.reputation, deltaInvalid), updatedAt: now })
					.where(eq(users.id, reporter.id));
			}

			await writeAudit(tx, {
				actorId: actor.id,
				action: 'INVALID_REPORT',
				entity: 'report',
				entityId: String(reportId),
				before: { status: report.status },
				after: { status: next, reason, note: input.note?.trim() || null }
			});
		}

		return { status: next };
	});
}

/**
 * Isi bracket manual saat laporan `needs_manual_bracket` (AI gagal).
 * Nilai disimpan sebagai `bracket_ai` pengganti — tetap estimasi `pending`, bukan penentu poin.
 */
export async function setManualBracket(
	actor: Actor,
	reportId: number,
	bracket: Bracket
): Promise<void> {
	assertPetugas(actor, 'mengisi bracket manual');
	if (!isBracket(bracket)) throw new DomainError('invalid_bracket', 'Tingkat volume tidak dikenal.', 400);
	const now = new Date();

	await db.transaction(async (tx) => {
		const [report] = await tx.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);
		if (report.status !== 'reported') {
			throw new DomainError(
				'invalid_status',
				'Bracket manual hanya bisa diisi saat laporan masih menunggu triage.',
				409
			);
		}
		if (!report.needsManualBracket) {
			throw new DomainError('not_needed', 'Laporan ini sudah punya tingkat volume.', 400);
		}
		await tx
			.update(reports)
			.set({
				bracketAi: bracket,
				confidence: null,
				needsManualBracket: false,
				updatedAt: now
			})
			.where(eq(reports.id, reportId));
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'SET_MANUAL_BRACKET',
			entity: 'report',
			entityId: String(reportId),
			before: { bracketAi: report.bracketAi, needsManualBracket: true },
			after: { bracketAi: bracket, needsManualBracket: false }
		});
	});
}
