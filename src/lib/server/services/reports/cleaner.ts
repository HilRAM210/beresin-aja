import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { db } from '../../db/index';
import { pointLedger, reportPhotos, reports } from '../../db/schema';
import { DomainError } from '../../errors';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { distanceMeters } from '../geo/distance';
import { cleanerPoints, type Bracket } from '../points/calc';
import { createPending } from '../points/ledger';
import { estimateBracket } from '../ai/estimate';
import { deleteObject, getObject, putObject } from '../storage/r2';
import { assertTransition, type ReportStatus } from './state';
import { extractExifGps, sniffImageMime, type UploadedPhoto } from './create';

const MIME_EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export type CleanerStage = 'before_cleaner' | 'after';

/**
 * Unggah foto pembersih (PRD §2.2, 01-role-user §6):
 * - `before_cleaner`: wajib saat tiba di lokasi (sebelum after), sumber bracket_cleaner.
 * - `after`: setelah semua after terunggah → status CLEANED + poin pembersih pending.
 *
 * Validasi server-side: pemegang claim, status CLAIMED, GPS foto ≤ photo_radius_m,
 * in-app camera (flag `fromCamera` wajib), multifoto ≤ max_photos_per_report per stage.
 */
export async function uploadCleanerPhotos(
	actor: { id: number; role: 'user' | 'petugas' | 'admin'; reputation: number },
	reportId: number,
	stage: CleanerStage,
	photos: UploadedPhoto[],
	opts: { fromCamera: boolean }
): Promise<{
	stage: CleanerStage;
	photoCount: number;
	status: ReportStatus;
	bracketCleaner?: Bracket | null;
}> {
	const [maxPhotos, maxSizeMb, photoRadiusM, deadlineHours, cfgRingan, cfgSedang, cfgBerat] =
		await Promise.all([
			getConfig('max_photos_per_report'),
			getConfig('max_photo_size_mb'),
			getConfig('photo_radius_m'),
			getConfig('verification_deadline_hours'),
			getConfig('point_cleaner_ringan'),
			getConfig('point_cleaner_sedang'),
			getConfig('point_cleaner_berat')
		]);

	if (!opts.fromCamera) {
		throw new DomainError(
			'camera_required',
			'Foto before/after wajib diambil dari kamera in-app di lokasi. Foto dari galeri ditolak.',
			422
		);
	}
	if (photos.length === 0) {
		throw new DomainError('photo_required', 'Unggah minimal satu foto.', 422);
	}

	const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
	if (!report) throw new DomainError('report_not_found', 'Laporan tidak ditemukan.', 404);

	if (report.status !== 'claimed') {
		throw new DomainError(
			'invalid_status',
			'Laporan tidak sedang dalam claim aktif kamu.',
			409
		);
	}
	if (report.claimedBy !== actor.id) {
		throw new DomainError('not_claim_holder', 'Hanya pembersih laporan ini yang bisa mengunggah foto.', 403);
	}
	const now = new Date();
	if (report.claimedExpiresAt && report.claimedExpiresAt.getTime() < now.getTime()) {
		throw new DomainError('claim_expired', 'Batas klaim sudah lewat. Laporan kembali ke antrean untuk dibersihkan.', 409);
	}

	// batas multifoto per stage (foto lama + baru)
	const existing = await db
		.select({ id: reportPhotos.id })
		.from(reportPhotos)
		.where(
			and(
				eq(reportPhotos.reportId, reportId),
				eq(reportPhotos.stage, stage),
				isNull(reportPhotos.voidedAt)
			)
		);
	if (existing.length + photos.length > maxPhotos) {
		throw new DomainError(
			'too_many_photos',
			`Maksimal ${maxPhotos} foto untuk tahap ini (sudah ada ${existing.length}).`,
			422
		);
	}

	// before wajib ada sebelum after
	if (stage === 'after') {
		const beforeRows = await db
			.select({ id: reportPhotos.id })
			.from(reportPhotos)
			.where(
				and(
					eq(reportPhotos.reportId, reportId),
					eq(reportPhotos.stage, 'before_cleaner'),
					isNull(reportPhotos.voidedAt)
				)
			);
		if (beforeRows.length === 0) {
			throw new DomainError(
				'before_required',
				'Unggah foto before pembersih terlebih dahulu sebelum foto after.',
				409
			);
		}
	}

	const maxBytes = maxSizeMb * 1024 * 1024;
	const exifByPhoto: Array<{ lat: number; lng: number } | null> = [];
	for (const photo of photos) {
		const mime = sniffImageMime(photo.buffer);
		if (!mime || !MIME_EXT[mime]) {
			throw new DomainError('invalid_photo_type', 'Format foto tidak didukung. Gunakan JPEG, PNG, atau WebP.', 422);
		}
		if (photo.buffer.length > maxBytes) {
			throw new DomainError('photo_too_large', `Ukuran foto maksimal ${maxSizeMb} MB.`, 422);
		}
		if (!photo.gps || !Number.isFinite(photo.gps.lat) || !Number.isFinite(photo.gps.lng)) {
			throw new DomainError('photo_gps_missing', 'Lokasi perangkat tidak terbaca. Aktifkan lokasi, lalu ambil ulang foto.', 422);
		}
		const dist = distanceMeters(photo.gps, { lat: report.lat, lng: report.lng });
		if (dist > photoRadiusM) {
			throw new DomainError(
				'photo_too_far',
				`Foto berada ${Math.round(dist)} m dari titik laporan — maksimal ${photoRadiusM} m. Semua foto harus diambil di dekat lokasi.`,
				422
			);
		}
		// Cross-check EXIF (mismatch-only, sama seperti create.ts): EXIF absen
		// tetap diterima — hanya EXIF yang jelas jauh dari titik laporan ditolak.
		const exifGps = await extractExifGps(photo.buffer);
		exifByPhoto.push(exifGps);
		if (exifGps) {
			const exifDist = distanceMeters(exifGps, { lat: report.lat, lng: report.lng });
			if (exifDist > photoRadiusM) {
				throw new DomainError(
					'photo_exif_mismatch',
					`Lokasi EXIF foto berjarak ${Math.round(exifDist)} m dari titik laporan — maksimal ${photoRadiusM} m. Foto harus diambil di lokasi laporan.`,
					422
				);
			}
		}
	}

	const uploadedKeys: string[] = [];
	try {
		for (let i = 0; i < photos.length; i++) {
			const photo = photos[i];
			const mime = sniffImageMime(photo.buffer)!;
			const key = `reports/${reportId}/${stage}/${randomUUID()}.${MIME_EXT[mime]}`;
			await putObject(key, new Uint8Array(photo.buffer), mime);
			uploadedKeys.push(key);
			await db.insert(reportPhotos).values({
				reportId,
				stage,
				r2Key: key,
				mimeType: mime,
				sizeBytes: photo.buffer.length,
				lat: photo.gps.lat,
				lng: photo.gps.lng,
				exifLat: exifByPhoto[i]?.lat ?? null,
				exifLng: exifByPhoto[i]?.lng ?? null,
				// timestamp server (upload time), bukan klaim client (PRD §2.4 poin 3)
				capturedAt: now,
				createdAt: now
			});
		}
	} catch (err) {
		for (const key of uploadedKeys) {
			try {
				await deleteObject(key);
			} catch {
				// abaikan
			}
		}
		throw err;
	}

	if (stage === 'before_cleaner') {
		// AI ke-2 (bracket kandidat) dijalankan fire-and-forget — upload tidak menunggu AI.
		// Hasilnya tersimpan ke `bracket_cleaner` begitu selesai (detail page refresh berikutnya).
		void runBeforeCleanerAi(reportId, uploadedKeys, report.needsManualBracket).catch(() => {});
		return { stage, photoCount: existing.length + photos.length, status: 'claimed', bracketCleaner: report.bracketCleaner };
	}

	// after: transisi CLAIMED → CLEANED + poin pembersih pending (satu transaksi)
	const next = assertTransition(report.status as ReportStatus, 'upload_after');
	const cleanedAt = now;
	const verificationDueAt = new Date(cleanedAt.getTime() + deadlineHours * 60 * 60 * 1000);
	// bracket kandidat: bracket_cleaner (dari before pembersih) → fallback bracket_ai
	const candidate = report.bracketCleaner ?? report.bracketAi;
	const pendingPoints = candidate ? cleanerPoints(candidate, { point_cleaner_ringan: cfgRingan, point_cleaner_sedang: cfgSedang, point_cleaner_berat: cfgBerat }) : 0;

	// hapus pending pembersih lama (bila ada) lalu buat baru — menjaga idempotensi retry tidak mungkin karena transisi status
	await db.transaction(async (tx) => {
		await tx
			.update(reports)
			.set({ status: next, cleanedAt, verificationDueAt, updatedAt: cleanedAt })
			.where(and(eq(reports.id, reportId), eq(reports.status, 'claimed')));
		await tx
			.delete(pointLedger)
			.where(and(eq(pointLedger.reportId, reportId), eq(pointLedger.role, 'cleaner'), eq(pointLedger.state, 'pending')));
		await createPending(tx, {
			userId: actor.id,
			reportId,
			role: 'cleaner',
			points: pendingPoints,
			reason: 'poin pembersih (menunggu konfirmasi bracket final verifikator)'
		});
		await writeAudit(tx, {
			actorId: actor.id,
			action: 'UPDATE_STATUS',
			entity: 'report',
			entityId: String(reportId),
			before: { status: 'claimed' },
			after: { status: next, cleanedAt: cleanedAt.toISOString(), pendingPoints }
		});
	});

	return { stage, photoCount: existing.length + photos.length, status: next };
}

async function estimateFromKeys(keys: string[]): Promise<{ bracket: Bracket | null; failed: boolean }> {
	const dataUrls: Array<{ dataUrl: string }> = [];
	for (const key of keys) {
		try {
			const res = await getObject(key);
			const buf = Buffer.from(await res.arrayBuffer());
			const mime = res.headers.get('content-type') ?? 'image/jpeg';
			dataUrls.push({ dataUrl: `data:${mime};base64,${buf.toString('base64')}` });
		} catch {
			// skip
		}
	}
	const res = await estimateBracket(dataUrls);
	return { bracket: res.bracket, failed: res.failed };
}

/** Simpan hasil AI ke-2 (`bracket_cleaner`) di latar belakang. */
async function runBeforeCleanerAi(
	reportId: number,
	keys: string[],
	needsManualBracket: boolean
): Promise<void> {
	const estimate = await estimateFromKeys(keys);
	await db
		.update(reports)
		.set({
			bracketCleaner: estimate.bracket,
			needsManualBracket: estimate.failed ? true : needsManualBracket,
			updatedAt: new Date()
		})
		.where(eq(reports.id, reportId));
}

