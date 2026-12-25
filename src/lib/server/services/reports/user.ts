import { and, asc, count, desc, eq, inArray, or, ilike, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '../../db/index';
import { pointLedger, reportPhotos, reports, users, verifications } from '../../db/schema';
import { getConfig } from '../config';
import { distanceMeters } from '../geo/distance';
import { getBalance } from '../points/ledger';
import { signPhotoUrl } from '../storage/photo';
import { getReportDetail } from './queries';
import type { ReportStatus } from './state';

/** Alias tabel users untuk pemegang claim (join terpisah dari pelapor). */
const claimer = alias(users, 'claimer');

/** Status yang tampil di peta/daftar user (default seperti prototype: aktif + selesai terbaru). */
const BROWSE_STATUSES: ReportStatus[] = [
	'reported',
	'valid',
	'claimed',
	'cleaned',
	'overdue_verification',
	'verified_clean'
];

export interface BrowseReport {
	id: number;
	title: string;
	status: ReportStatus;
	placeLabel: string | null;
	lat: number;
	lng: number;
	bracketAi: 'ringan' | 'sedang' | 'berat' | null;
	confidence: number | null;
	needsManualBracket: boolean;
	createdAt: Date;
	/** Waktu perubahan status terakhir (untuk urutan "status terbaru"). */
	updatedAt: Date;
	reporterId: number;
	reporterName: string;
	claimedBy: number | null;
	/** Nama pemegang claim saat ini (null bila belum/tidak ada claim). */
	claimedByName: string | null;
	autoVerified: boolean;
	photoCount: number;
	thumbUrl: string | null;
	distanceM: number | null;
	/** true = laporan milik user sendiri (tidak bisa diklaim). */
	isOwn: boolean;
	/** true = sudah di-claim orang lain / sudah lewat claim. */
	isClaimedByOther: boolean;
	/** true = user ini pemegang claim laporan tersebut. */
	isClaimedByMe: boolean;
}

/**
 * Daftar laporan untuk user: urut terdekat bila posisi tersedia, filter status & q.
 * Map + list memakai query yang sama.
 */
export async function listBrowseReports(
	viewer: { id: number },
	opts: {
		position?: { lat: number; lng: number } | null;
		statuses?: ReportStatus[];
		radiusM?: number | null;
		q?: string;
		limit?: number;
		/** true = semua status termasuk invalid/expired (untuk "Laporan saya"). */
		allStatuses?: boolean;
		/** true = hanya laporan milik viewer (pelapor atau pembersih). */
		mine?: boolean;
	}
): Promise<BrowseReport[]> {
	const where = [];
	if (!opts.allStatuses) {
		where.push(inArray(reports.status, opts.statuses ?? BROWSE_STATUSES));
	}
	if (opts.mine) {
		where.push(or(eq(reports.reporterId, viewer.id), eq(reports.claimedBy, viewer.id))!);
	}
	if (opts.q) {
		where.push(
			or(ilike(reports.title, `%${opts.q}%`), ilike(reports.placeLabel, `%${opts.q}%`))!
		);
	}

	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			lat: reports.lat,
			lng: reports.lng,
			bracketAi: reports.bracketAi,
			confidence: reports.confidence,
			needsManualBracket: reports.needsManualBracket,
			createdAt: reports.createdAt,
			updatedAt: reports.updatedAt,
			reporterId: reports.reporterId,
			reporterName: users.name,
			claimedBy: reports.claimedBy,
			claimedByName: claimer.name,
			autoVerified: reports.autoVerified,
			photoCount: sql<number>`(select count(*)::int from ${reportPhotos} rp where rp.report_id = ${reports.id} and rp.is_hidden = false)`
		})
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.leftJoin(claimer, eq(reports.claimedBy, claimer.id))
		.where(and(...where))
		.orderBy(desc(reports.createdAt))
		.limit(opts.limit ?? 120);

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
			.where(and(inArray(reportPhotos.reportId, ids), eq(reportPhotos.stage, 'before_reporter')))
			.orderBy(asc(reportPhotos.createdAt));
		for (const p of photoRows) {
			if (thumbs.has(p.reportId)) continue;
			thumbs.set(p.reportId, p.isHidden ? null : await signPhotoUrl(p.r2Key));
		}
	}

	const pos = opts.position ?? null;
	let mapped: BrowseReport[] = rows.map((r) => ({
		...r,
		status: r.status as ReportStatus,
		photoCount: Number(r.photoCount),
		thumbUrl: thumbs.get(r.id) ?? null,
		distanceM: pos ? distanceMeters(pos, { lat: r.lat, lng: r.lng }) : null,
		isOwn: r.reporterId === viewer.id,
		isClaimedByOther: r.status === 'claimed' && r.claimedBy != null && r.claimedBy !== viewer.id,
		isClaimedByMe: r.claimedBy != null && r.claimedBy === viewer.id
	}));

	if (opts.radiusM != null && pos) {
		mapped = mapped.filter((r) => r.distanceM == null || r.distanceM <= opts.radiusM!);
	}
	if (pos) {
		// jarak sama (mis. GPS sama) → yang paling baru duluan
		mapped.sort(
			(a, b) =>
				(a.distanceM ?? Infinity) - (b.distanceM ?? Infinity) ||
				b.createdAt.getTime() - a.createdAt.getTime()
		);
	}
	return mapped;
}

/** Ringkasan beranda & profil: saldo poin, jumlah laporan, lokasi dibersihkan. */
export async function getUserSummary(userId: number) {
	const [balance, [created], [cleaned], [verified]] = await Promise.all([
		getBalance(db, userId),
		db
			.select({ n: count() })
			.from(reports)
			.where(eq(reports.reporterId, userId)),
		db
			.select({ n: count() })
			.from(reports)
			.where(and(eq(reports.claimedBy, userId), inArray(reports.status, ['cleaned', 'overdue_verification', 'verified_clean']))),
		db
			.select({ n: count() })
			.from(verifications)
			.where(eq(verifications.verifierId, userId))
	]);

	// breakdown pending/available per peran
	const roleRows = await db
		.select({
			role: pointLedger.role,
			state: pointLedger.state,
			total: sql<number>`coalesce(sum(${pointLedger.points}), 0)::int`
		})
		.from(pointLedger)
		.where(eq(pointLedger.userId, userId))
		.groupBy(pointLedger.role, pointLedger.state);

	const byRole: Record<string, { pending: number; available: number; revoked: number }> = {};
	for (const r of roleRows) {
		const entry = (byRole[r.role] ??= { pending: 0, available: 0, revoked: 0 });
		entry[r.state as 'pending' | 'available' | 'revoked'] += Number(r.total);
	}

	return {
		balance,
		byRole,
		reportsCreated: Number(created.n),
		cleanedCount: Number(cleaned.n),
		verifiedCount: Number(verified.n)
	};
}

/** Riwayat kontribusi user dari point_ledger + laporan terkait. */
export async function listUserLedger(
	userId: number,
	limit = 50
) {
	const rows = await db
		.select({
			id: pointLedger.id,
			role: pointLedger.role,
			points: pointLedger.points,
			state: pointLedger.state,
			reason: pointLedger.reason,
			createdAt: pointLedger.createdAt,
			reportId: pointLedger.reportId,
			reportTitle: reports.title,
			reportStatus: reports.status
		})
		.from(pointLedger)
		.leftJoin(reports, eq(pointLedger.reportId, reports.id))
		.where(eq(pointLedger.userId, userId))
		.orderBy(desc(pointLedger.createdAt))
		.limit(limit);
	return rows;
}

/** Detail laporan sisi user: melengkapi getReportDetail dengan info jarak & kelayakan aksi. */
export async function getUserReportView(
	reportId: number,
	viewer: { id: number; role: 'user' | 'petugas' | 'admin'; reputation: number },
	position?: { lat: number; lng: number } | null
) {
	const detail = await getReportDetail(reportId);
	if (!detail) return null;
	const [config, cleaner, verifier, reporter] = await Promise.all([
		Promise.all([
			getConfig('photo_radius_m'),
			getConfig('verifier_checkin_radius_m'),
			getConfig('verifier_min_reputation'),
			getConfig('verifier_max_distance_m'),
			getConfig('claim_timeout_hours'),
			getConfig('point_reporter'),
			getConfig('point_verifier'),
			getConfig('point_cleaner_ringan'),
			getConfig('point_cleaner_sedang'),
			getConfig('point_cleaner_berat'),
			getConfig('bracket_cap_step'),
			getConfig('auto_verify_point_ratio'),
			getConfig('auto_verify_enabled')
		]).then((c) => ({
			photoRadiusM: c[0],
			verifierCheckinRadiusM: c[1],
			verifierMinReputation: c[2],
			verifierMaxDistanceM: c[3],
			claimTimeoutHours: c[4],
			pointReporter: c[5],
			pointVerifier: c[6],
			pointCleaner: { ringan: c[7], sedang: c[8], berat: c[9] },
			bracketCapStep: c[10],
			autoVerifyPointRatio: c[11],
			autoVerifyEnabled: c[12]
		})),
		detail.report.claimedBy
			? db
					.select({ id: users.id, name: users.name, reputation: users.reputation })
					.from(users)
					.where(eq(users.id, detail.report.claimedBy))
					.limit(1)
					.then((r) => r[0] ?? null)
			: Promise.resolve(null),
		detail.report.verifiedBy
			? db
					.select({ id: users.id, name: users.name })
					.from(users)
					.where(eq(users.id, detail.report.verifiedBy))
					.limit(1)
					.then((r) => r[0] ?? null)
			: Promise.resolve(null),
		db
			.select({ id: users.id, name: users.name, reputation: users.reputation })
			.from(users)
			.where(eq(users.id, detail.report.reporterId))
			.limit(1)
			.then((r) => r[0] ?? null)
	]);

	const r = detail.report;
	const distanceM = position ? distanceMeters(position, { lat: r.lat, lng: r.lng }) : null;

	return {
		...detail,
		config,
		cleanerUser: cleaner,
		verifierUser: verifier,
		reporter: reporter ?? { id: r.reporterId, name: detail.reporterName, reputation: null },
		viewer,
		distanceM,
		isReporter: r.reporterId === viewer.id,
		isCleaner: r.claimedBy === viewer.id
	};
}
