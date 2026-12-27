import { and, asc, desc, eq, ilike, inArray, isNull, or } from 'drizzle-orm';
import { db } from '../../db/index';
import {
	auditLog,
	pointLedger,
	reportPhotos,
	reports,
	users,
	verifications
} from '../../db/schema';
import { getConfig } from '../config';
import { distanceMeters } from '../geo/distance';
import { signPhotoUrl, signReportPhotos } from '../storage/photo';
import { computeSlaDeadline, hoursSince, isSlaOverdue, remainingMs } from './sla';
import type { ReportStatus } from './state';

const ACTIVE_MAP_STATUSES: ReportStatus[] = [
	'reported',
	'valid',
	'claimed',
	'cleaned',
	'overdue_verification'
];

// ============================================================
// Triage queue
// ============================================================

export async function listTriageQueue(opts: { q?: string } = {}) {
	const slaHours = await getConfig('sla_triage_hours');
	const where = [eq(reports.status, 'reported')];
	if (opts.q) {
		where.push(
			or(
				ilike(reports.title, `%${opts.q}%`),
				ilike(reports.placeLabel, `%${opts.q}%`),
				ilike(users.name, `%${opts.q}%`)
			)!
		);
	}

	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			reporterId: reports.reporterId,
			reporterName: users.name,
			createdAt: reports.createdAt,
			slaDeadline: reports.slaDeadline,
			bracketAi: reports.bracketAi,
			confidence: reports.confidence,
			needsManualBracket: reports.needsManualBracket,
			relationType: reports.relationType,
			duplicateOfId: reports.duplicateOfId
		})
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.where(and(...where));

	const ids = rows.map((r) => r.id);
	const thumbs = new Map<number, string | null>();
	if (ids.length > 0) {
		const photoRows = await db
			.select({
				reportId: reportPhotos.reportId,
				r2Key: reportPhotos.r2Key,
				isHidden: reportPhotos.isHidden
			})
			.from(reportPhotos)
			.where(
				and(
					inArray(reportPhotos.reportId, ids),
					eq(reportPhotos.stage, 'before_reporter')
				)
			)
			.orderBy(asc(reportPhotos.createdAt));
		for (const p of photoRows) {
			if (thumbs.has(p.reportId)) continue;
			thumbs.set(p.reportId, p.isHidden ? null : await signPhotoUrl(p.r2Key));
		}
	}

	const now = new Date();
	return rows
		.map((r) => {
			const deadlineAt = r.slaDeadline ?? computeSlaDeadline(r.createdAt, slaHours);
			const slaOverdue = isSlaOverdue(
				{ status: r.status as ReportStatus, slaDeadline: r.slaDeadline, createdAt: r.createdAt },
				now,
				slaHours
			);
			return {
				...r,
				deadlineAt,
				slaOverdue,
				remainingMs: remainingMs(deadlineAt, now),
				thumbUrl: thumbs.get(r.id) ?? null
			};
		})
		.sort((a, b) => {
			if (a.slaOverdue !== b.slaOverdue) return a.slaOverdue ? -1 : 1;
			return a.deadlineAt.getTime() - b.deadlineAt.getTime();
		});
}

// ============================================================
// Detail laporan (dipakai modal triage / verifikasi / peta)
// ============================================================

export async function getReportDetail(id: number, opts: { includeHidden?: boolean } = {}) {
	const [row] = await db
		.select({ report: reports, reporterName: users.name, reporterEmail: users.email })
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.where(eq(reports.id, id))
		.limit(1);
	if (!row) return null;

	const report = row.report;
	const now = new Date();

	let claimedByUser: { id: number; name: string; role: string } | null = null;
	if (report.claimedBy) {
		const [u] = await db
			.select({ id: users.id, name: users.name, role: users.role })
			.from(users)
			.where(eq(users.id, report.claimedBy))
			.limit(1);
		claimedByUser = u ?? null;
	}

	const photoRows = await db
		.select()
		.from(reportPhotos)
		.where(eq(reportPhotos.reportId, id))
		.orderBy(asc(reportPhotos.createdAt));
	const signed = await signReportPhotos(photoRows, {
		includeHidden: opts.includeHidden ?? false
	});
	const withDistance = (p: (typeof signed)[number]) => ({
		...p,
		exifDistanceM:
			p.exifLat != null && p.exifLng != null
				? Math.round(
						distanceMeters(
							{ lat: report.lat, lng: report.lng },
							{ lat: p.exifLat, lng: p.exifLng }
						)
					)
				: null
	});
	// Hanya foto aktif (belum di-void) yang dipakai untuk verifikasi/tampilan biasa.
	const activePhotos = signed.filter((p) => !p.voidedAt).map(withDistance);
	const archivedPhotos = signed.filter((p) => p.voidedAt).map(withDistance);
	const photos = {
		beforeReporter: activePhotos.filter((p) => p.stage === 'before_reporter'),
		beforeCleaner: activePhotos.filter((p) => p.stage === 'before_cleaner'),
		after: activePhotos.filter((p) => p.stage === 'after')
	};
	const voidedPhotos = {
		beforeCleaner: archivedPhotos.filter((p) => p.stage === 'before_cleaner'),
		after: archivedPhotos.filter((p) => p.stage === 'after')
	};

	const verificationRows = await db
		.select({
			id: verifications.id,
			result: verifications.result,
			bracketFinal: verifications.bracketFinal,
			autoVerified: verifications.autoVerified,
			note: verifications.note,
			createdAt: verifications.createdAt,
			verifierName: users.name,
			verifierRole: users.role
		})
		.from(verifications)
		.innerJoin(users, eq(verifications.verifierId, users.id))
		.where(eq(verifications.reportId, id))
		.orderBy(desc(verifications.createdAt));

	const ledger = await db
		.select({
			id: pointLedger.id,
			userId: pointLedger.userId,
			userName: users.name,
			role: pointLedger.role,
			points: pointLedger.points,
			state: pointLedger.state,
			reason: pointLedger.reason,
			createdAt: pointLedger.createdAt
		})
		.from(pointLedger)
		.innerJoin(users, eq(pointLedger.userId, users.id))
		.where(eq(pointLedger.reportId, id))
		.orderBy(desc(pointLedger.createdAt));

	let relatedTitle: string | null = null;
	const relatedId = report.duplicateOfId ?? report.relatedReportId;
	if (relatedId) {
		const [rel] = await db
			.select({ title: reports.title })
			.from(reports)
			.where(eq(reports.id, relatedId))
			.limit(1);
		relatedTitle = rel?.title ?? null;
	}

	const verificationDueAt =
		report.verificationDueAt ??
		(report.cleanedAt
			? new Date(
					report.cleanedAt.getTime() +
						(await getConfig('verification_deadline_hours')) * 60 * 60 * 1000
				)
			: null);

	return {
		report,
		reporterName: row.reporterName,
		reporterEmail: row.reporterEmail,
		claimedByUser,
		photos,
		voidedPhotos,
		verifications: verificationRows,
		ledger,
		relatedTitle,
		verificationDueAt,
		now
	};
}

// ============================================================
// Statistik dashboard petugas
// ============================================================

export async function getPetugasStats(userId: number) {
	const slaHours = await getConfig('sla_triage_hours');
	const now = new Date();

	const reportedRows = await db
		.select({ id: reports.id, createdAt: reports.createdAt, slaDeadline: reports.slaDeadline })
		.from(reports)
		.where(eq(reports.status, 'reported'));
	const triageOverdue = reportedRows.filter((r) =>
		isSlaOverdue(
			{ status: 'reported', slaDeadline: r.slaDeadline, createdAt: r.createdAt },
			now,
			slaHours
		)
	).length;

	const cleanedRows = await db
		.select({ id: reports.id })
		.from(reports)
		.where(eq(reports.status, 'cleaned'));
	const overdueRows = await db
		.select({ id: reports.id })
		.from(reports)
		.where(eq(reports.status, 'overdue_verification'));
	const activeTaskRows = await db
		.select({ id: reports.id })
		.from(reports)
		.where(
			and(
				eq(reports.claimedBy, userId),
				inArray(reports.status, ['claimed', 'cleaned', 'overdue_verification'])
			)
		);
	const verifiedRows = await db
		.select({ id: reports.id })
		.from(reports)
		.where(eq(reports.verifiedBy, userId));

	return {
		triageCount: reportedRows.length,
		triageOverdue,
		cleanedCount: cleanedRows.length,
		overdueCount: overdueRows.length,
		activeTasks: activeTaskRows.length,
		verifiedCount: verifiedRows.length
	};
}

// ============================================================
// Antrian verifikasi petugas
// ============================================================

export interface VerificationQueueItem {
	id: number;
	title: string;
	placeLabel: string | null;
	lat: number;
	lng: number;
	status: ReportStatus;
	createdAt: Date;
	cleanedAt: Date | null;
	verificationDueAt: Date | null;
	overdueAt: Date | null;
	bracketAi: 'ringan' | 'sedang' | 'berat' | null;
	bracketCleaner: 'ringan' | 'sedang' | 'berat' | null;
	needsManualBracket: boolean;
	reporterName: string;
	cleanerName: string | null;
	cleanerId: number | null;
	beforePhotos: string[];
	afterPhotos: string[];
	isOverdueStatus: boolean;
	escalated: boolean;
	deadlineAt: Date | null;
	remainingMs: number | null;
	overdueHours: number;
}

export async function listVerificationQueue(): Promise<VerificationQueueItem[]> {
	const deadlineHours = await getConfig('verification_deadline_hours');
	const now = new Date();

	const rows = await db
		.select({ report: reports, reporterName: users.name })
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.where(inArray(reports.status, ['cleaned', 'overdue_verification']));

	const ids = rows.map((r) => r.report.id);
	if (ids.length === 0) return [];

	const photoRows = await db
		.select({
			reportId: reportPhotos.reportId,
			stage: reportPhotos.stage,
			r2Key: reportPhotos.r2Key,
			isHidden: reportPhotos.isHidden
		})
		.from(reportPhotos)
		.where(
			and(
				inArray(reportPhotos.reportId, ids),
				inArray(reportPhotos.stage, ['before_cleaner', 'after']),
				isNull(reportPhotos.voidedAt)
			)
		)
		.orderBy(asc(reportPhotos.createdAt));

	const cleanerIds = Array.from(
		new Set(rows.map((r) => r.report.claimedBy).filter((v): v is number => v != null))
	);
	const cleanerNames = new Map<number, string>();
	if (cleanerIds.length > 0) {
		const cleaners = await db
			.select({ id: users.id, name: users.name })
			.from(users)
			.where(inArray(users.id, cleanerIds));
		for (const c of cleaners) cleanerNames.set(c.id, c.name);
	}

	const photosByReport = new Map<number, { before: string[]; after: string[] }>();
	for (const p of photoRows) {
		if (p.isHidden) continue;
		const url = await signPhotoUrl(p.r2Key);
		if (!url) continue;
		const entry = photosByReport.get(p.reportId) ?? { before: [], after: [] };
		if (p.stage === 'before_cleaner') entry.before.push(url);
		else if (p.stage === 'after') entry.after.push(url);
		photosByReport.set(p.reportId, entry);
	}

	const items: VerificationQueueItem[] = rows.map(({ report: r, reporterName }) => {
		const deadlineAt =
			r.verificationDueAt ??
			(r.cleanedAt
				? new Date(r.cleanedAt.getTime() + deadlineHours * 60 * 60 * 1000)
				: null);
		const isOverdueStatus = r.status === 'overdue_verification';
		const photos = photosByReport.get(r.id) ?? { before: [], after: [] };
		return {
			id: r.id,
			title: r.title,
			placeLabel: r.placeLabel,
			lat: r.lat,
			lng: r.lng,
			status: r.status as ReportStatus,
			createdAt: r.createdAt,
			cleanedAt: r.cleanedAt,
			verificationDueAt: r.verificationDueAt,
			overdueAt: r.overdueAt,
			bracketAi: r.bracketAi,
			bracketCleaner: r.bracketCleaner,
			needsManualBracket: r.needsManualBracket,
			reporterName,
			cleanerName: r.claimedBy ? (cleanerNames.get(r.claimedBy) ?? null) : null,
			cleanerId: r.claimedBy ?? null,
			beforePhotos: photos.before,
			afterPhotos: photos.after,
			isOverdueStatus,
			escalated: deadlineAt ? deadlineAt.getTime() <= now.getTime() : false,
			deadlineAt,
			remainingMs: deadlineAt ? remainingMs(deadlineAt, now) : null,
			overdueHours: isOverdueStatus
				? Math.max(
						0,
						Math.floor(hoursSince(r.overdueAt ?? r.cleanedAt ?? r.createdAt, now))
					)
				: 0
		};
	});

	return items.sort((a, b) => {
		if (a.isOverdueStatus !== b.isOverdueStatus) return a.isOverdueStatus ? -1 : 1;
		const at = a.deadlineAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
		const bt = b.deadlineAt?.getTime() ?? Number.MAX_SAFE_INTEGER;
		return at - bt;
	});
}

// ============================================================
// Tugas saya & laporan siap diambil (claim)
// ============================================================

export async function listMyTasks(userId: number) {
	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			lat: reports.lat,
			lng: reports.lng,
			claimedAt: reports.claimedAt,
			claimedExpiresAt: reports.claimedExpiresAt,
			cleanedAt: reports.cleanedAt,
			verificationDueAt: reports.verificationDueAt,
			needsManualBracket: reports.needsManualBracket
		})
		.from(reports)
		.where(
			and(
				eq(reports.claimedBy, userId),
				inArray(reports.status, ['claimed', 'cleaned', 'overdue_verification'])
			)
		)
		.orderBy(desc(reports.updatedAt));

	const ids = rows.map((r) => r.id);
	const photoRows =
		ids.length > 0
			? await db
					.select({
						id: reportPhotos.id,
						reportId: reportPhotos.reportId,
						stage: reportPhotos.stage,
						r2Key: reportPhotos.r2Key,
						isHidden: reportPhotos.isHidden
					})
					.from(reportPhotos)
					.where(
						and(
							inArray(reportPhotos.reportId, ids),
							inArray(reportPhotos.stage, ['before_cleaner', 'after']),
							isNull(reportPhotos.voidedAt)
						)
					)
					.orderBy(asc(reportPhotos.createdAt))
			: [];
	const signedPhotos = await signReportPhotos(photoRows, { includeHidden: false });

	const now = new Date();
	return rows.map((r) => {
		const photos = signedPhotos.filter((p) => p.reportId === r.id);
		const beforePhotos = photos
			.filter((p) => p.stage === 'before_cleaner')
			.map((p) => ({ id: p.id, url: p.url }));
		const afterPhotos = photos
			.filter((p) => p.stage === 'after')
			.map((p) => ({ id: p.id, url: p.url }));
		return {
			...r,
			claimRemainingMs: r.claimedExpiresAt ? remainingMs(r.claimedExpiresAt, now) : null,
			verificationRemainingMs: r.verificationDueAt ? remainingMs(r.verificationDueAt, now) : null,
			beforeCount: beforePhotos.length,
			afterCount: afterPhotos.length,
			beforePhotos,
			afterPhotos
		};
	});
}

export async function listClaimableReports(actorId: number) {
	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			placeLabel: reports.placeLabel,
			reporterId: reports.reporterId,
			reporterName: users.name,
			createdAt: reports.createdAt,
			bracketAi: reports.bracketAi,
			confidence: reports.confidence,
			needsManualBracket: reports.needsManualBracket,
			relationType: reports.relationType,
			duplicateOfId: reports.duplicateOfId
		})
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.where(eq(reports.status, 'valid'))
		.orderBy(desc(reports.createdAt))
		.limit(60);

	const claimable = rows.filter(
		(r) =>
			r.reporterId !== actorId &&
			!(r.relationType === 'duplicate' && r.duplicateOfId != null)
	);
	const ids = claimable.map((r) => r.id);
	const thumbs = new Map<number, string | null>();
	if (ids.length > 0) {
		const photoRows = await db
			.select({
				reportId: reportPhotos.reportId,
				r2Key: reportPhotos.r2Key,
				isHidden: reportPhotos.isHidden
			})
			.from(reportPhotos)
			.where(
				and(
					inArray(reportPhotos.reportId, ids),
					eq(reportPhotos.stage, 'before_reporter')
				)
			)
			.orderBy(asc(reportPhotos.createdAt));
		for (const p of photoRows) {
			if (thumbs.has(p.reportId)) continue;
			thumbs.set(p.reportId, p.isHidden ? null : await signPhotoUrl(p.r2Key));
		}
	}
	return claimable.map((r) => ({ ...r, thumbUrl: thumbs.get(r.id) ?? null }));
}

// ============================================================
// Riwayat aksi saya
// ============================================================

export async function listMyAudit(actorId: number, limit = 80) {
	return db
		.select()
		.from(auditLog)
		.where(eq(auditLog.actorId, actorId))
		.orderBy(desc(auditLog.createdAt))
		.limit(limit);
}

// ============================================================
// Peta laporan aktif
// ============================================================

export async function listMapReports() {
	return db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			lat: reports.lat,
			lng: reports.lng,
			bracketAi: reports.bracketAi,
			needsManualBracket: reports.needsManualBracket,
			createdAt: reports.createdAt
		})
		.from(reports)
		.where(inArray(reports.status, ACTIVE_MAP_STATUSES))
		.orderBy(desc(reports.createdAt));
}
