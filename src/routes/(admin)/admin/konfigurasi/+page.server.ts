import { fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { requireRole } from '#lib/server/auth/guards';
import { getAllConfig, setConfig } from '#lib/server/services/config';
import { CONFIG_KEYS, configDefinitions, type ConfigKey } from '#lib/server/services/config-schema';
import { isDomainError } from '#lib/server/errors';
import type { Actions, PageServerLoad } from './$types';

const GROUPS: { title: string; description: string; keys: ConfigKey[] }[] = [
	{
		title: 'Poin & Reputasi',
		description: 'Besaran poin per peran dan dampak reputasi.',
		keys: [
			'point_reporter',
			'point_cleaner_ringan',
			'point_cleaner_sedang',
			'point_cleaner_berat',
			'point_verifier',
			'reputation_initial',
			'reputation_delta_clean',
			'reputation_delta_invalid',
			'reputation_delta_rejected_after'
		]
	},
	{
		title: 'Radius & Wilayah',
		description: 'Batas jarak foto, kehadiran verifikator, dan deteksi duplikat.',
		keys: [
			'photo_radius_m',
			'pin_drag_max_m',
			'verifier_checkin_radius_m',
			'verifier_max_distance_m',
			'verifier_min_reputation',
			'duplicate_radius_m',
			'duplicate_window_hours',
			'hotspot_radius_m',
			'report_area_banten_enabled',
			'report_area_outside_banten_enabled'
		]
	},
	{
		title: 'Batas Waktu',
		description: 'Batas waktu pemeriksaan, klaim, verifikasi, dan kedaluwarsa laporan.',
		keys: [
			'sla_triage_hours',
			'auto_approve_after_sla_enabled',
			'claim_timeout_hours',
			'verification_deadline_hours',
			'verification_overdue_hours',
			'report_expiry_days'
		]
	},
	{
		title: 'Keamanan & Unggahan',
		description: 'Batas unggahan foto dan penentuan tingkat volume.',
		keys: [
			'max_photos_per_report',
			'max_photo_size_mb',
			'bracket_cap_step',
			'auto_verify_max_span_hours'
		]
	},
	{
		title: 'Verifikasi Otomatis & Laporan Berulang',
		description: 'Atur verifikasi otomatis dan deteksi laporan berulang.',
		keys: [
			'auto_verify_enabled',
			'auto_verify_hours',
			'auto_verify_point_ratio',
			'auto_verify_min_reputation',
			'hotspot_threshold',
			'hotspot_period_days',
			'voucher_code_expiry_days'
		]
	}
];

/** Label & aturan input per key (aturan nilai mengikuti `config-schema.ts`). */
interface ConfigFieldMeta {
	label: string;
	/** Petunjuk pendek untuk manusia (tanpa nama key). */
	hint?: string;
	min?: number;
	max?: number;
	step: string;
}

const FIELDS: Record<ConfigKey, ConfigFieldMeta> = {
	point_reporter: { label: 'Poin pelapor', min: 0, step: '1' },
	point_cleaner_ringan: { label: 'Poin pembersih (ringan)', min: 0, step: '1' },
	point_cleaner_sedang: { label: 'Poin pembersih (sedang)', min: 0, step: '1' },
	point_cleaner_berat: { label: 'Poin pembersih (berat)', min: 0, step: '1' },
	point_verifier: { label: 'Poin verifikator', min: 0, step: '1' },
	reputation_initial: { label: 'Reputasi awal', min: 0, max: 100, step: '1' },
	reputation_delta_clean: { label: 'Perubahan reputasi (bersih terverifikasi)', step: '1' },
	reputation_delta_invalid: { label: 'Perubahan reputasi (laporan tidak sah)', step: '1' },
	reputation_delta_rejected_after: { label: 'Perubahan reputasi (bukti ditolak)', step: '1' },
	photo_radius_m: { label: 'Radius foto (m)', min: 1, step: 'any' },
	pin_drag_max_m: { label: 'Geser pin maksimal (m)', min: 1, step: 'any' },
	verifier_checkin_radius_m: { label: 'Radius kehadiran verifikator (m)', min: 1, step: 'any' },
	verifier_max_distance_m: { label: 'Jarak maksimal verifikator (m)', min: 1, step: 'any' },
	verifier_min_reputation: { label: 'Reputasi minimal verifikator', min: 0, max: 100, step: '1' },
	duplicate_radius_m: { label: 'Radius duplikat (m)', min: 1, step: 'any' },
	duplicate_window_hours: { label: 'Rentang waktu duplikat (jam)', min: 0, step: 'any' },
	hotspot_threshold: { label: 'Ambang laporan berulang (jumlah)', min: 1, step: '1' },
	hotspot_period_days: { label: 'Periode laporan berulang (hari)', min: 1, step: '1' },
	hotspot_radius_m: { label: 'Radius laporan berulang (m)', min: 1, step: 'any' },
	report_area_banten_enabled: {
		label: 'Izinkan laporan di wilayah Banten',
		hint: 'Matikan bila laporan dari Banten tidak diterima.',
		step: '1'
	},
	report_area_outside_banten_enabled: {
		label: 'Izinkan laporan di luar Banten',
		hint: 'Aktifkan bila laporan dari luar Provinsi Banten diterima.',
		step: '1'
	},
	sla_triage_hours: { label: 'Batas pemeriksaan laporan (jam)', min: 0, step: 'any' },
	auto_approve_after_sla_enabled: {
		label: 'Setujui otomatis setelah batas pemeriksaan (SLA)',
		hint: 'Hanya laporan dengan estimasi AI yang berhasil; laporan yang butuh bracket manual tetap menunggu petugas.',
		step: '1'
	},
	claim_timeout_hours: { label: 'Batas klaim (jam)', min: 0, step: 'any' },
	verification_deadline_hours: { label: 'Batas verifikasi (jam)', min: 0, step: 'any' },
	verification_overdue_hours: { label: 'Batas lewat tenggat verifikasi (jam)', min: 0, step: 'any' },
	report_expiry_days: { label: 'Kedaluwarsa laporan (hari)', min: 0, step: '1' },
	auto_verify_enabled: { label: 'Verifikasi otomatis', step: '1' },
	auto_verify_hours: { label: 'Jeda verifikasi otomatis (jam)', min: 0, step: 'any' },
	auto_verify_point_ratio: {
		label: 'Rasio poin verifikasi otomatis',
		hint: 'Angka 0 sampai 1.',
		min: 0,
		max: 1,
		step: '0.05'
	},
	auto_verify_min_reputation: {
		label: 'Reputasi minimal verifikasi otomatis',
		min: 0,
		max: 100,
		step: '1'
	},
	auto_verify_max_span_hours: {
		label: 'Rentang maksimal foto sebelum dan sesudah untuk verifikasi otomatis (jam)',
		min: 0,
		step: 'any'
	},
	bracket_cap_step: { label: 'Batas kenaikan tingkat volume (tingkat)', min: 1, step: '1' },
	max_photos_per_report: { label: 'Maksimal foto per laporan', min: 1, step: '1' },
	max_photo_size_mb: { label: 'Maksimal ukuran foto (MB)', min: 1, step: 'any' },
	voucher_code_expiry_days: {
		label: 'Masa berlaku kode voucher (hari)',
		hint: 'Isi 0 untuk tanpa batas.',
		min: 0,
		step: '1'
	}
};

export const load: PageServerLoad = async () => {
	const user = requireRole('admin');
	const values = await getAllConfig();
	const meta = Object.fromEntries(
		CONFIG_KEYS.map((k) => [
			k,
			{
				label: FIELDS[k].label,
				hint: FIELDS[k].hint,
				type: typeof configDefinitions[k].default,
				min: FIELDS[k].min,
				max: FIELDS[k].max,
				step: FIELDS[k].step
			}
		])
	) as Record<
		ConfigKey,
		{
			label: string;
			hint?: string;
			type: 'number' | 'boolean' | 'string';
			min?: number;
			max?: number;
			step: string;
		}
	>;
	return { user, values, groups: GROUPS, meta };
};

export const actions: Actions = {
	save: async ({ request }) => {
		const user = requireRole('admin');
		const rateGate = limitAction('admin-konfigurasi', user.id, 30, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const groupKeys = form.getAll('keys').map(String) as ConfigKey[];
		const keys = groupKeys.filter((k): k is ConfigKey => (CONFIG_KEYS as string[]).includes(k));
		if (keys.length === 0) return fail(400, { message: 'Tidak ada konfigurasi yang disimpan.' });

		try {
			for (const key of keys) {
				const raw = typeof configDefinitions[key].default === 'boolean' ? (form.get(key) === 'on' ? 'true' : 'false') : form.get(key);
				await setConfig(key, raw, user.id);
			}
			return { ok: true, message: 'Perubahan tersimpan dan tercatat di Riwayat Aktivitas.' };
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			const message = err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.';
			return fail(400, { message });
		}
	}
};
