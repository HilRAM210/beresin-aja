import { randomUUID } from 'node:crypto';
import exifr from 'exifr';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index';
import { reportPhotos, reports } from '../../db/schema';
import { DomainError } from '../../errors';
import { writeAudit } from '../audit';
import { getConfig } from '../config';
import { assertReportAreaAllowed } from '../geo/report-area';
import { distanceMeters } from '../geo/distance';
import { createPending, revokePendingForReport } from '../points/ledger';
import { deleteObject, getObject, putObject } from '../storage/r2';
import { estimateBracket } from '../ai/estimate';
import { findDuplicatePrimary, findRecurrencePrimary } from './relations';

export interface UploadedPhoto {
	buffer: Buffer;
	mimeType: string;
	fileName: string;
	gps: { lat: number; lng: number };
}

export interface CreateReportInput {
	title: string;
	description: string;
	lat: number;
	lng: number;
	placeLabel: string;
	/**
	 * `dragged` = titik digeser dari GPS perangkat (≤ `pin_drag_max_m`).
	 * `deviceGps` = GPS perangkat saat lapor (sumber utama).
	 */
	deviceGps: { lat: number; lng: number };
	photos: UploadedPhoto[];
}

const MIME_EXT: Record<string, string> = {
	'image/jpeg': 'jpg',
	'image/png': 'png',
	'image/webp': 'webp'
};

/** Deteksi tipe dari magic bytes (bukan hanya klaim client). */
export function sniffImageMime(buffer: Buffer): string | null {
	if (buffer.length < 12) return null;
	if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
	if (
		buffer[0] === 0x89 &&
		buffer[1] === 0x50 &&
		buffer[2] === 0x4e &&
		buffer[3] === 0x47
	)
		return 'image/png';
	if (
		buffer.toString('ascii', 0, 4) === 'RIFF' &&
		buffer.toString('ascii', 8, 12) === 'WEBP'
	)
		return 'image/webp';
	return null;
}

/**
 * GPS dari EXIF foto, atau `null` bila absen/gagal dibaca.
 * Absennya EXIF bukan alasan menolak (foto kamera in-app memang
 * di-re-encode canvas sehingga EXIF hilang) — hanya dipakai untuk
 * menolak foto yang EXIF-nya jelas tidak cocok dengan titik laporan.
 */
export async function extractExifGps(
	buffer: Buffer
): Promise<{ lat: number; lng: number } | null> {
	try {
		const ex = await exifr.gps(buffer as unknown as ArrayBuffer);
		if (ex && Number.isFinite(ex.latitude) && Number.isFinite(ex.longitude)) {
			return { lat: ex.latitude, lng: ex.longitude };
		}
	} catch {
		// tanpa EXIF → cross-check absen, bukan alasan menolak
	}
	return null;
}

/**
 * Buat laporan baru (PRD §2.2, 01-role-user §3):
 * validasi → gate Banten → radius foto → simpan → deteksi duplicate/recurrence →
 * ledger pelapor pending → AI bracket (fire-and-forget, tidak memblokir alur).
 */
export async function createReport(
	actor: { id: number; role: 'user' | 'petugas' | 'admin'; reputation: number },
	input: CreateReportInput
): Promise<{
	reportId: number;
	status: 'reported';
	duplicateOfId: number | null;
	recurrenceOfId: number | null;
	reporterPoints: number;
}> {
	const [
		pointReporter,
		maxPhotos,
		maxSizeMb,
		photoRadiusM,
		pinDragMaxM,
		dupRadiusM,
		dupWindowH,
		hotspotRadiusM
	] = await Promise.all([
		getConfig('point_reporter'),
		getConfig('max_photos_per_report'),
		getConfig('max_photo_size_mb'),
		getConfig('photo_radius_m'),
		getConfig('pin_drag_max_m'),
		getConfig('duplicate_radius_m'),
		getConfig('duplicate_window_hours'),
		getConfig('hotspot_radius_m')
	]);

	// --- validasi titik laporan ---
	await assertReportAreaAllowed(input.lat, input.lng);

	// titik boleh digeser dari GPS perangkat, maks `pin_drag_max_m`
	const dragDistance = distanceMeters(input.deviceGps, { lat: input.lat, lng: input.lng });
	if (dragDistance > pinDragMaxM) {
		throw new DomainError(
			'pin_too_far',
			`Titik laporan hanya bisa digeser maks. ${pinDragMaxM} m dari GPS perangkat.`,
			422
		);
	}

	// --- validasi foto (semua wajib di server) ---
	if (input.photos.length === 0) {
		throw new DomainError('photo_required', 'Minimal 1 foto sampah wajib diunggah.', 422);
	}
	if (input.photos.length > maxPhotos) {
		throw new DomainError(
			'too_many_photos',
			`Maksimal ${maxPhotos} foto per laporan.`,
			422
		);
	}
	const maxBytes = maxSizeMb * 1024 * 1024;
	const exifByPhoto: Array<{ lat: number; lng: number } | null> = [];
	for (const photo of input.photos) {
		const detected = sniffImageMime(photo.buffer);
		if (!detected || !MIME_EXT[detected]) {
			throw new DomainError(
				'invalid_photo_type',
				'Format foto tidak didukung. Gunakan JPEG, PNG, atau WebP.',
				422
			);
		}
		if (photo.buffer.length > maxBytes) {
			throw new DomainError(
				'photo_too_large',
				`Ukuran foto maksimal ${maxSizeMb} MB.`,
				422
			);
		}
		if (!photo.gps || !Number.isFinite(photo.gps.lat) || !Number.isFinite(photo.gps.lng)) {
			throw new DomainError(
				'photo_gps_missing',
				'Lokasi GPS tidak terbaca saat foto diambil. Aktifkan lokasi lalu ambil ulang foto.',
				422
			);
		}
		const photoDistance = distanceMeters(photo.gps, { lat: input.lat, lng: input.lng });
		if (photoDistance > photoRadiusM) {
			throw new DomainError(
				'photo_too_far',
				`Foto berada ${Math.round(photoDistance)} m dari titik laporan — maksimal ${photoRadiusM} m. Semua foto harus diambil di dekat lokasi.`,
				422
			);
		}
		// Cross-check EXIF (mismatch-only): GPS klaim client bisa dipalsukan,
		// tapi EXIF bawaan foto yang jelas jauh dari titik laporan ditolak.
		const exifGps = await extractExifGps(photo.buffer);
		exifByPhoto.push(exifGps);
		if (exifGps) {
			const exifDistance = distanceMeters(exifGps, { lat: input.lat, lng: input.lng });
			if (exifDistance > photoRadiusM) {
				throw new DomainError(
					'photo_exif_mismatch',
					`Lokasi EXIF foto berjarak ${Math.round(exifDistance)} m dari titik laporan — maksimal ${photoRadiusM} m. Foto harus diambil di lokasi laporan.`,
					422
				);
			}
		}
	}

	const now = new Date();
	const uploadedKeys: string[] = [];
	let reportId: number | null = null;

	try {
		const created = await db.transaction(async (tx) => {
			const [report] = await tx
				.insert(reports)
				.values({
					reporterId: actor.id,
					title: input.title,
					description: input.description || null,
					status: 'reported',
					lat: input.lat,
					lng: input.lng,
					placeLabel: input.placeLabel || null,
					createdAt: now,
					updatedAt: now
				})
				.returning({ id: reports.id });
			return report;
		});
		reportId = created.id;

		// --- unggah foto ke R2 & catat baris foto ---
		const exifChecks: Array<{ id: number; exifLat: number | null; exifLng: number | null }> = [];
		for (let i = 0; i < input.photos.length; i++) {
			const photo = input.photos[i];
			const mime = sniffImageMime(photo.buffer)!;
			const key = `reports/${reportId}/before_reporter/${randomUUID()}.${MIME_EXT[mime]}`;
			await putObject(key, new Uint8Array(photo.buffer), mime);
			uploadedKeys.push(key);

			// EXIF sudah diekstrak & dicek mismatch pada loop validasi di atas.
			const exifLat = exifByPhoto[i]?.lat ?? null;
			const exifLng = exifByPhoto[i]?.lng ?? null;

			const [row] = await db
				.insert(reportPhotos)
				.values({
					reportId,
					stage: 'before_reporter',
					r2Key: key,
					mimeType: mime,
					sizeBytes: photo.buffer.length,
					lat: photo.gps.lat,
					lng: photo.gps.lng,
					capturedAt: now,
					exifLat,
					exifLng
				})
				.returning({ id: reportPhotos.id });
			exifChecks.push({ id: row.id, exifLat, exifLng });
		}

		// --- relasi duplicate / recurrence + ledger pelapor ---
		const result = await db.transaction(async (tx) => {
			const duplicate = await findDuplicatePrimary(tx, {
				reportId: reportId!,
				lat: input.lat,
				lng: input.lng,
				createdAt: now,
				radiusM: dupRadiusM,
				windowHours: dupWindowH
			});
			const recurrence = duplicate
				? null
				: await findRecurrencePrimary(tx, {
						reportId: reportId!,
						lat: input.lat,
						lng: input.lng,
						radiusM: hotspotRadiusM
					});

			if (duplicate) {
				await tx
					.update(reports)
					.set({
						relationType: 'duplicate',
						duplicateOfId: duplicate.id,
						relatedReportId: duplicate.id,
						updatedAt: now
					})
					.where(eq(reports.id, reportId!));
			} else if (recurrence) {
				await tx
					.update(reports)
					.set({
						relationType: 'recurrence',
						relatedReportId: recurrence.id,
						updatedAt: now
					})
					.where(eq(reports.id, reportId!));
			}

			// poin pelapor pending — duplikat non-utama langsung revoked (hanya pelapor utama berhak)
			await createPending(tx, {
				userId: actor.id,
				reportId: reportId!,
				role: 'reporter',
				points: pointReporter,
				reason: 'poin pelapor'
			});
			if (duplicate) {
				await revokePendingForReport(tx, reportId!, { role: 'reporter' });
			}

			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(reportId),
				before: null,
				after: {
					status: 'reported',
					relationType: duplicate ? 'duplicate' : recurrence ? 'recurrence' : null,
					relatedReportId: duplicate?.id ?? recurrence?.id ?? null
				}
			});

			return { duplicateOfId: duplicate?.id ?? null, recurrenceOfId: recurrence?.id ?? null };
		});

		// AI bracket fire-and-forget (tidak memblokir alur — PRD §3)
		void runAiEstimate(reportId, uploadedKeys).catch(() => {});

		return {
			reportId,
			status: 'reported' as const,
			duplicateOfId: result.duplicateOfId,
			recurrenceOfId: result.recurrenceOfId,
			reporterPoints: result.duplicateOfId ? 0 : pointReporter
		};
	} catch (err) {
		// rollback best-effort: hapus objek yang sudah terunggah & laporan bila sudah dibuat
		for (const key of uploadedKeys) {
			try {
				await deleteObject(key);
			} catch {
				// abaikan
			}
		}
		if (reportId) {
			try {
				await db.delete(reports).where(eq(reports.id, reportId));
			} catch {
				// abaikan
			}
		}
		throw err;
	}
}

/** Panggil AI vision untuk foto `before_reporter`, simpan `bracket_ai` (estimasi pending). */
async function runAiEstimate(reportId: number, r2Keys: string[]): Promise<void> {
	const dataUrls: Array<{ dataUrl: string }> = [];
	for (const key of r2Keys) {
		try {
			const res = await getObject(key);
			const buf = Buffer.from(await res.arrayBuffer());
			const mime = res.headers.get('content-type') ?? 'image/jpeg';
			dataUrls.push({ dataUrl: `data:${mime};base64,${buf.toString('base64')}` });
		} catch {
			// foto gagal dibaca → AI tetap coba foto lain
		}
	}
	const result = await estimateBracket(dataUrls);
	const now = new Date();
	await db
		.update(reports)
		.set({
			bracketAi: result.bracket,
			confidence: result.confidence,
			needsManualBracket: result.failed,
			updatedAt: now
		})
		.where(eq(reports.id, reportId));
}

/**
 * AI dijalankan fire-and-forget; halaman detail memuat data segar dari DB pada request berikutnya.
 */
