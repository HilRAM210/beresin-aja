import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { hit } from '#lib/server/auth/rate-limit';
import { uploadCleanerPhotos, type CleanerStage } from '#lib/server/services/reports/cleaner';
import type { UploadedPhoto } from '#lib/server/services/reports/create';
import type { RequestHandler } from './$types';

const MAX_FILE_BYTES = 10 * 1024 * 1024; // batas kasar server; batas sebenarnya dari config `max_photo_size_mb`

/**
 * Unggah foto pembersih (`before_cleaner` / `after`) — in-app camera, user pemegang claim.
 * Body: multipart FormData { stage, fromCamera: 'true', photos: File[], photoGps: JSON [{lat,lng}] }
 */
export const POST: RequestHandler = async ({ request, params }) => {
	const actor = requireUser();
	const reportId = Number(params.id);
	if (!Number.isInteger(reportId) || reportId <= 0) {
		return json({ message: 'Laporan tidak valid.' }, { status: 400 });
	}

	const limit = hit(`upload-cleaner:${actor.id}`, 30, 10 * 60 * 1000);
	if (!limit.allowed) {
		return json({ message: `Terlalu banyak unggahan. Coba lagi dalam ${limit.retryAfterSec} detik.` }, { status: 429 });
	}

	const form = await request.formData();
	const stageRaw = String(form.get('stage') ?? '');
	if (stageRaw !== 'before_cleaner' && stageRaw !== 'after') {
		return json({ message: 'Tahap foto tidak valid.' }, { status: 400 });
	}
	const stageName = stageRaw as CleanerStage;
	const fromCamera = String(form.get('fromCamera') ?? '') === 'true';

	const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
	if (files.length === 0) {
		return json({ message: 'Minimal 1 foto wajib diunggah.' }, { status: 422 });
	}
	for (const f of files) {
		if (f.size > MAX_FILE_BYTES) {
			return json({ message: 'Foto terlalu besar.' }, { status: 413 });
		}
	}

	let photoGps: Array<{ lat: number; lng: number }> = [];
	try {
		const raw = JSON.parse(String(form.get('photoGps') ?? '[]'));
		if (Array.isArray(raw)) photoGps = raw.map((p: any) => ({ lat: Number(p?.lat), lng: Number(p?.lng) }));
	} catch {
		return json({ message: 'Data lokasi foto tidak valid.' }, { status: 400 });
	}
	if (photoGps.length !== files.length) {
		return json({ message: 'Data lokasi foto tidak cocok dengan jumlah foto.' }, { status: 400 });
	}

	const photos: UploadedPhoto[] = [];
	for (let i = 0; i < files.length; i++) {
		const f = files[i];
		photos.push({
			buffer: Buffer.from(await f.arrayBuffer()),
			mimeType: f.type,
			fileName: f.name,
			gps: photoGps[i]
		});
	}

	try {
		const out = await uploadCleanerPhotos(actor, reportId, stageName, photos, { fromCamera });
		return json({ ok: true, ...out });
	} catch (err) {
		if (isDomainError(err)) return json({ message: err.message }, { status: err.status });
		throw err;
	}
};
