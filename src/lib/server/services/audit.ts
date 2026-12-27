import { auditLog } from '../db/schema';
import type { db } from '../db/index';

/** Bisa db instance maupun transaksi yang sedang berjalan. */
export type DbOrTx = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

export type AuditAction =
	// Triase & status
	| 'INVALID_REPORT'
	| 'UPDATE_STATUS'
	| 'AUTO_TRIAGE_SLA'
	| 'REPAIR_REJECTED_PHOTOS'
	| 'SET_MANUAL_BRACKET'
	| 'CLAIM_REPORT'
	| 'VERIFY_REPORT'
	// User
	| 'BLOCK_USER'
	| 'UNBLOCK_USER'
	| 'UPDATE_REPUTATION'
	// Config
	| 'UPDATE_CONFIG'
	// Voucher
	| 'ADD_VOUCHER_STOCK'
	| 'VOUCHER_DISABLE'
	| 'CREATE_VOUCHER'
	| 'UPDATE_VOUCHER'
	| 'DELETE_VOUCHER'
	// Relasi & privasi
	| 'OVERRIDE_RELATION'
	| 'TAKEDOWN_PHOTO'
	// Auto-verify
	| 'AUTO_VERIFY_DECISION'
	| 'SAMPLING_DECISION'
	// Akun petugas/admin
	| 'CREATE_PETUGAS'
	| 'UPDATE_PETUGAS'
	| 'CREATE_ADMIN';

export interface AuditEntry {
	actorId?: number | null;
	action: AuditAction;
	entity: string;
	entityId?: string | null;
	before?: unknown;
	after?: unknown;
}

/**
 * Tulis baris audit_log. Wajib dipanggil untuk setiap aksi sensitif petugas/admin
 * (PRD §4.6). `actorId` null untuk keputusan sistem/cron (mis. auto-verify).
 */
export async function writeAudit(tx: DbOrTx, entry: AuditEntry): Promise<void> {
	await tx.insert(auditLog).values({
		actorId: entry.actorId ?? null,
		action: entry.action,
		entity: entry.entity,
		entityId: entry.entityId ?? null,
		before: entry.before ?? null,
		after: entry.after ?? null
	});
}
