import { fail } from '@sveltejs/kit';
import { requireUserArea } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { hit } from '#lib/server/auth/rate-limit';
import { getConfig } from '#lib/server/services/config';
import { createReport, type UploadedPhoto } from '#lib/server/services/reports/create';
import { parseInput, createReportSchema } from '#lib/server/services/reports/schemas';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const user = requireUserArea();
	const [
		maxPhotos,
		maxPhotoSizeMb,
		photoRadiusM,
		pinDragMaxM,
		pointReporter,
		ringan,
		sedang,
		berat
	] = await Promise.all([
		getConfig('max_photos_per_report'),
		getConfig('max_photo_size_mb'),
		getConfig('photo_radius_m'),
		getConfig('pin_drag_max_m'),
		getConfig('point_reporter'),
		getConfig('point_cleaner_ringan'),
		getConfig('point_cleaner_sedang'),
		getConfig('point_cleaner_berat')
	]);
	return {
		user,
		limits: { maxPhotos, maxPhotoSizeMb, photoRadiusM, pinDragMaxM },
		points: { reporter: pointReporter, cleaner: { ringan, sedang, berat } }
	};
};

export const actions: Actions = {
	create: async ({ request, getClientAddress }) => {
		void getClientAddress;
		const actor = requireUserArea();
		// rate-limit: 10 laporan / jam / user (01-role-user §3.2)
		const limit = hit(`lapor:${actor.id}`, 10, 60 * 60 * 1000);
		if (!limit.allowed) {
			return fail(429, {
				message: `Terlalu banyak laporan dibuat. Coba lagi dalam ${Math.ceil(limit.retryAfterSec / 60)} menit.`
			});
		}

		const form = await request.formData();
		const parsed = parseInput(createReportSchema, {
			title: form.get('title') ?? '',
			description: form.get('description') ?? '',
			placeLabel: form.get('placeLabel') ?? '',
			lat: Number(form.get('lat')),
			lng: Number(form.get('lng'))
		});
		if (!parsed.ok) return fail(400, { message: parsed.message });
		const input = parsed.output;
		if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng)) {
			return fail(400, { message: 'Lokasi tidak valid. Aktifkan GPS lalu pilih titik di peta.' });
		}

		const gpsLat = Number(form.get('gpsLat'));
		const gpsLng = Number(form.get('gpsLng'));
		if (!Number.isFinite(gpsLat) || !Number.isFinite(gpsLng) || gpsLat === 0 || gpsLng === 0) {
			return fail(400, { message: 'GPS perangkat tidak tersedia. Aktifkan izin lokasi lalu coba lagi.' });
		}

		const files = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
		if (files.length === 0) {
			return fail(400, { message: 'Minimal 1 foto sampah wajib ditambahkan.' });
		}
		if (String(form.get('fromCamera') ?? '') !== 'true') {
			return fail(422, {
				message:
					'Foto laporan wajib diambil dari kamera aplikasi. Foto dari galeri tidak diterima. Ambil foto lewat tombol Kamera.'
			});
		}

		let photoGps: Array<{ lat: number; lng: number }> = [];
		try {
			const raw = JSON.parse(String(form.get('photoGps') ?? '[]'));
			if (Array.isArray(raw)) {
				photoGps = raw.map((p: any) => ({ lat: Number(p?.lat), lng: Number(p?.lng) }));
			}
		} catch {
			return fail(400, { message: 'Data lokasi foto tidak valid.' });
		}
		if (photoGps.length !== files.length) {
			return fail(400, { message: 'Data lokasi foto tidak cocok dengan jumlah foto. Coba unggah ulang.' });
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
			const out = await createReport(actor, {
				title: input.title,
				description: input.description,
				lat: input.lat,
				lng: input.lng,
				placeLabel: input.placeLabel,
				deviceGps: { lat: gpsLat, lng: gpsLng },
				photos
			});
			return { ok: true, ...out };
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
