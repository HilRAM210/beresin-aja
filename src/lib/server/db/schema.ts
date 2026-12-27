import {
	boolean,
	doublePrecision,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	real,
	serial,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';

// ============================================================
// Enum
// ============================================================

export const userRoleEnum = pgEnum('user_role', ['user', 'petugas', 'admin']);

export const reportStatusEnum = pgEnum('report_status', [
	'reported',
	'valid',
	'claimed',
	'cleaned',
	'overdue_verification',
	'verified_clean',
	'rejected_after',
	'invalid',
	'expired'
]);

export const photoStageEnum = pgEnum('photo_stage', ['before_reporter', 'before_cleaner', 'after']);

export const bracketEnum = pgEnum('bracket', ['ringan', 'sedang', 'berat']);

export const verificationResultEnum = pgEnum('verification_result', ['clean', 'rejected_after']);

export const ledgerRoleEnum = pgEnum('ledger_role', ['reporter', 'cleaner', 'verifier', 'redemption']);

export const ledgerStateEnum = pgEnum('ledger_state', ['pending', 'available', 'revoked']);

export const voucherCodeStateEnum = pgEnum('voucher_code_state', ['tersedia', 'tertukar', 'expired', 'disabled']);

export const relationTypeEnum = pgEnum('relation_type', ['duplicate', 'recurrence']);

export const autoVerifyDecisionEnum = pgEnum('auto_verify_decision', ['approved', 'manipulated']);

// ============================================================
// Tabel
// ============================================================

export const users = pgTable(
	'users',
	{
		id: serial('id').primaryKey(),
		email: text('email').notNull(),
		name: text('name').notNull(),
		passwordHash: text('password_hash'),
		googleSub: text('google_sub'),
		role: userRoleEnum('role').notNull().default('user'),
		reputation: integer('reputation').notNull().default(50),
		area: text('area'),
		isBlocked: boolean('is_blocked').notNull().default(false),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		uniqueIndex('users_email_unique').on(t.email),
		uniqueIndex('users_google_sub_unique').on(t.googleSub)
	]
);

// Sesuai keputusan: session token opaque random; yang disimpan di DB hash token-nya.
export const sessions = pgTable(
	'sessions',
	{
		id: text('id').primaryKey(), // hash SHA-256 dari token cookie
		userId: integer('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'cascade' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [index('sessions_user_id_idx').on(t.userId)]
);

export const reports = pgTable(
	'reports',
	{
		id: serial('id').primaryKey(),
		reporterId: integer('reporter_id')
			.notNull()
			.references(() => users.id),
		title: text('title').notNull(),
		description: text('description'),
		status: reportStatusEnum('status').notNull().default('reported'),
		lat: doublePrecision('lat').notNull(),
		lng: doublePrecision('lng').notNull(),
		placeLabel: text('place_label'),

		// Estimasi AI (pending) — AI tidak pernah menentukan poin (PRD §3)
		bracketAi: bracketEnum('bracket_ai'),
		// Bracket kandidat final dari foto before pembersih
		bracketCleaner: bracketEnum('bracket_cleaner'),
		// Bracket final yang dikonfirmasi verifikator (sumber nilai fixed poin pembersih)
		bracketFinal: bracketEnum('bracket_final'),
		confidence: real('confidence'),
		needsManualBracket: boolean('needs_manual_bracket').notNull().default(false),

		claimedBy: integer('claimed_by').references(() => users.id),
		claimedAt: timestamp('claimed_at', { withTimezone: true }),
		claimedExpiresAt: timestamp('claimed_expires_at', { withTimezone: true }),
		cleanedAt: timestamp('cleaned_at', { withTimezone: true }),
		// cleaned_at + verification_deadline_hours (memudahkan query cron eskalasi)
		verificationDueAt: timestamp('verification_due_at', { withTimezone: true }),
		overdueAt: timestamp('overdue_at', { withTimezone: true }),
		verifiedBy: integer('verified_by').references(() => users.id),
		verifiedAt: timestamp('verified_at', { withTimezone: true }),
		autoVerified: boolean('auto_verified').notNull().default(false),

		triagedBy: integer('triaged_by').references(() => users.id),
		triagedAt: timestamp('triaged_at', { withTimezone: true }),
		slaDeadline: timestamp('sla_deadline', { withTimezone: true }),

		duplicateOfId: integer('duplicate_of_id'),
		relatedReportId: integer('related_report_id'),
		relationType: relationTypeEnum('relation_type'),

		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		index('reports_status_idx').on(t.status),
		// Index untuk job cron
		index('reports_status_sla_deadline_idx').on(t.status, t.slaDeadline),
		index('reports_status_claimed_expires_at_idx').on(t.status, t.claimedExpiresAt),
		index('reports_status_overdue_at_idx').on(t.status, t.overdueAt),
		// Query map/list terdekat
		index('reports_lat_lng_idx').on(t.lat, t.lng),
		index('reports_reporter_id_idx').on(t.reporterId),
		index('reports_claimed_by_idx').on(t.claimedBy)
	]
);

export const reportPhotos = pgTable(
	'report_photos',
	{
		id: serial('id').primaryKey(),
		reportId: integer('report_id')
			.notNull()
			.references(() => reports.id, { onDelete: 'cascade' }),
		stage: photoStageEnum('stage').notNull(),
		r2Key: text('r2_key').notNull(),
		mimeType: text('mime_type'),
		sizeBytes: integer('size_bytes'),
		lat: doublePrecision('lat'),
		lng: doublePrecision('lng'),
		// Waktu capture dicatat server (upload time), bukan klaim client (PRD §2.4 poin 3)
		capturedAt: timestamp('captured_at', { withTimezone: true }).notNull(),
		exifLat: doublePrecision('exif_lat'),
		exifLng: doublePrecision('exif_lng'),
		// Takedown foto (privasi: wajah/plat) oleh admin
		isHidden: boolean('is_hidden').notNull().default(false),
		// Foto percobaan lama yang ditolak (rejected_after) diarsipkan; null = bukti aktif percobaan berjalan
		voidedAt: timestamp('voided_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		index('report_photos_report_id_idx').on(t.reportId),
		index('report_photos_report_id_stage_idx').on(t.reportId, t.stage)
	]
);

export const verifications = pgTable(
	'verifications',
	{
		id: serial('id').primaryKey(),
		reportId: integer('report_id')
			.notNull()
			.references(() => reports.id, { onDelete: 'cascade' }),
		verifierId: integer('verifier_id')
			.notNull()
			.references(() => users.id),
		result: verificationResultEnum('result').notNull(),
		bracketFinal: bracketEnum('bracket_final'),
		// Nullable: petugas yang membersihkan laporannya sendiri dibebaskan check-in GPS
		verifierLat: doublePrecision('verifier_lat'),
		verifierLng: doublePrecision('verifier_lng'),
		autoVerified: boolean('auto_verified').notNull().default(false),
		note: text('note'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		index('verifications_report_id_idx').on(t.reportId),
		index('verifications_verifier_id_idx').on(t.verifierId)
	]
);

// Tambahan teknis: PRD tidak menyebut tabelnya, tapi sampling audit auto-verify wajib ada (§2.4 poin 12).
// Antrian sampling = reports.auto_verified = true yang belum punya baris di sini.
export const autoVerifyAudits = pgTable(
	'auto_verify_audits',
	{
		id: serial('id').primaryKey(),
		reportId: integer('report_id')
			.notNull()
			.references(() => reports.id, { onDelete: 'cascade' }),
		adminId: integer('admin_id').references(() => users.id),
		decision: autoVerifyDecisionEnum('decision').notNull(),
		note: text('note'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [uniqueIndex('auto_verify_audits_report_id_unique').on(t.reportId)]
);

export const pointLedger = pgTable(
	'point_ledger',
	{
		id: serial('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		reportId: integer('report_id').references(() => reports.id),
		// 'redemption' = baris debit redeem (points negatif), sumber kebenaran saldo tetap
		// agregasi ledger state 'available' sesuai PRD §4.3
		role: ledgerRoleEnum('role').notNull(),
		points: integer('points').notNull(),
		state: ledgerStateEnum('state').notNull().default('pending'),
		reason: text('reason'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
		resolvedAt: timestamp('resolved_at', { withTimezone: true })
	},
	(t) => [
		index('point_ledger_user_id_state_idx').on(t.userId, t.state),
		index('point_ledger_report_id_idx').on(t.reportId)
	]
);

export const vouchers = pgTable('vouchers', {
	id: serial('id').primaryKey(),
	name: text('name').notNull(),
	// Bukan enum: PRD menyebut `makanan|gojek|...` sehingga jenis harus ekstensibel
	kind: text('kind').notNull(),
	pointCost: integer('point_cost').notNull(),
	isActive: boolean('is_active').notNull().default(true),
	createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
});

export const voucherCodes = pgTable(
	'voucher_codes',
	{
		id: serial('id').primaryKey(),
		voucherId: integer('voucher_id')
			.notNull()
			.references(() => vouchers.id, { onDelete: 'cascade' }),
		code: text('code').notNull(),
		state: voucherCodeStateEnum('state').notNull().default('tersedia'),
		redeemedBy: integer('redeemed_by').references(() => users.id),
		redeemedAt: timestamp('redeemed_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		uniqueIndex('voucher_codes_code_unique').on(t.code),
		index('voucher_codes_voucher_id_state_idx').on(t.voucherId, t.state)
	]
);

export const redemptions = pgTable(
	'redemptions',
	{
		id: serial('id').primaryKey(),
		userId: integer('user_id')
			.notNull()
			.references(() => users.id),
		voucherId: integer('voucher_id')
			.notNull()
			.references(() => vouchers.id),
		// Unique = 1 kode tepat 1 redemption (tidak mungkin double-redeem)
		voucherCodeId: integer('voucher_code_id')
			.notNull()
			.references(() => voucherCodes.id),
		pointsSpent: integer('points_spent').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		uniqueIndex('redemptions_voucher_code_id_unique').on(t.voucherCodeId),
		index('redemptions_user_id_idx').on(t.userId)
	]
);

export const appConfig = pgTable('app_config', {
	key: text('key').primaryKey(),
	value: jsonb('value').notNull(),
	updatedBy: integer('updated_by').references(() => users.id),
	updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull()
});

export const auditLog = pgTable(
	'audit_log',
	{
		id: serial('id').primaryKey(),
		// Nullable untuk aksi sistem (mis. keputusan auto-verify oleh cron)
		actorId: integer('actor_id').references(() => users.id),
		action: text('action').notNull(),
		entity: text('entity').notNull(),
		entityId: text('entity_id'),
		before: jsonb('before'),
		after: jsonb('after'),
		createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull()
	},
	(t) => [
		index('audit_log_created_at_idx').on(t.createdAt),
		index('audit_log_actor_id_idx').on(t.actorId),
		index('audit_log_action_idx').on(t.action)
	]
);

// Tipe inferensi
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Report = typeof reports.$inferSelect;
export type NewReport = typeof reports.$inferInsert;
export type ReportPhoto = typeof reportPhotos.$inferSelect;
export type Verification = typeof verifications.$inferSelect;
export type PointLedgerRow = typeof pointLedger.$inferSelect;
export type Voucher = typeof vouchers.$inferSelect;
export type VoucherCode = typeof voucherCodes.$inferSelect;
export type Redemption = typeof redemptions.$inferSelect;
export type AuditLogRow = typeof auditLog.$inferSelect;
export type AutoVerifyAudit = typeof autoVerifyAudits.$inferSelect;
