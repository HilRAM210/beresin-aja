import { and, desc, eq, gt, ne } from 'drizzle-orm';
import { type DbOrTx } from '../audit';
import { reports } from '../../db/schema';
import { distanceMeters } from '../geo/distance';

const HOUR_MS = 60 * 60 * 1000;

export interface RelationCandidate {
	id: number;
	reporterId?: number;
	status: string;
	lat: number;
	lng: number;
	createdAt: Date;
	relationType: string | null;
	duplicateOfId: number | null;
}

/**
 * Pilih laporan utama duplikat (pure): kandidat dalam radius + bukan invalid/expired/duplikat
 * + belum selesai `verified_clean` (laporan di titik yang sama setelah beres = recurrence,
 * bukan duplicate — PRD §2.4 poin 11), lalu yang paling awal dibuat.
 */
export function pickDuplicatePrimary(
	candidates: RelationCandidate[],
	point: { lat: number; lng: number },
	radiusM: number
): RelationCandidate | null {
	const inRange = candidates.filter(
		(c) =>
			!['invalid', 'expired', 'verified_clean'].includes(c.status) &&
			!(c.relationType === 'duplicate' && c.duplicateOfId != null) &&
			distanceMeters(point, { lat: c.lat, lng: c.lng }) <= radiusM
	);
	if (inRange.length === 0) return null;
	return inRange.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())[0];
}

/**
 * Deteksi duplikat saat laporan baru dibuat (PRD §2.4 poin 8):
 * laporan lain dalam radius + jendela waktu → `relation_type = duplicate` dari laporan utama.
 */
export async function findDuplicatePrimary(
	tx: DbOrTx,
	params: { reportId: number; lat: number; lng: number; createdAt: Date; radiusM: number; windowHours: number }
): Promise<{ id: number; reporterId: number } | null> {
	const since = new Date(params.createdAt.getTime() - params.windowHours * HOUR_MS);
	const rows = await tx
		.select({
			id: reports.id,
			reporterId: reports.reporterId,
			status: reports.status,
			lat: reports.lat,
			lng: reports.lng,
			createdAt: reports.createdAt,
			relationType: reports.relationType,
			duplicateOfId: reports.duplicateOfId
		})
		.from(reports)
		.where(and(ne(reports.id, params.reportId), gt(reports.createdAt, since)))
		.orderBy(desc(reports.createdAt));
	const primary = pickDuplicatePrimary(rows, params, params.radiusM);
	return primary && primary.reporterId != null
		? { id: primary.id, reporterId: primary.reporterId }
		: null;
}

/**
 * Recurrence (PRD §2.4 poin 11): laporan baru di titik yang sama setelah laporan lama
 * `verified_clean`. Sinyal hotspot, bukan sanksi.
 */
export async function findRecurrencePrimary(
	tx: DbOrTx,
	params: { reportId: number; lat: number; lng: number; radiusM: number }
): Promise<{ id: number } | null> {
	const rows = await tx
		.select({ id: reports.id, lat: reports.lat, lng: reports.lng })
		.from(reports)
		.where(and(ne(reports.id, params.reportId), eq(reports.status, 'verified_clean')))
		.orderBy(desc(reports.createdAt))
		.limit(80);
	const hit = rows.find(
		(c) => distanceMeters(params, { lat: c.lat, lng: c.lng }) <= params.radiusM
	);
	return hit ? { id: hit.id } : null;
}
