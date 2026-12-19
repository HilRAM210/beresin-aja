import { fail } from '@sveltejs/kit';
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
		title: 'Radius & Geofence',
		description: 'Batas jarak foto, check-in verifikator, dan deteksi duplikat.',
		keys: [
			'photo_radius_m',
			'pin_drag_max_m',
			'verifier_checkin_radius_m',
			'verifier_max_distance_m',
			'verifier_min_reputation',
			'duplicate_radius_m',
			'duplicate_window_hours',
			'hotspot_radius_m'
		]
	},
	{
		title: 'SLA & Timeout',
		description: 'Batas waktu triage, claim, verifikasi, dan kedaluwarsa laporan.',
		keys: [
			'sla_triage_hours',
			'claim_timeout_hours',
			'verification_deadline_hours',
			'verification_overdue_hours',
			'report_expiry_days'
		]
	},
	{
		title: 'Anti-Fraud & Upload',
		description: 'Batas upload dan guard bracket/estimasi.',
		keys: [
			'max_photos_per_report',
			'max_photo_size_mb',
			'bracket_cap_step',
			'auto_verify_max_span_hours'
		]
	},
	{
		title: 'Auto-Verify & Hotspot',
		description: 'Pengendalian auto-verify dan ambang hotspot recurrence.',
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

const LABELS: Record<ConfigKey, string> = {
	point_reporter: 'Poin pelapor',
	point_cleaner_ringan: 'Poin pembersih (ringan)',
	point_cleaner_sedang: 'Poin pembersih (sedang)',
	point_cleaner_berat: 'Poin pembersih (berat)',
	point_verifier: 'Poin verifikator',
	reputation_initial: 'Reputasi awal',
	reputation_delta_clean: 'Delta reputasi (bersih terverifikasi)',
	reputation_delta_invalid: 'Delta reputasi (laporan invalid)',
	reputation_delta_rejected_after: 'Delta reputasi (rejected after)',
	photo_radius_m: 'Radius foto (m)',
	pin_drag_max_m: 'Maks. geser pin (m)',
	verifier_checkin_radius_m: 'Radius check-in verifikator (m)',
	verifier_max_distance_m: 'Jarak maks. verifikator (m)',
	verifier_min_reputation: 'Reputasi min. verifikator',
	duplicate_radius_m: 'Radius duplikat (m)',
	duplicate_window_hours: 'Jendela duplikat (jam)',
	hotspot_threshold: 'Ambang hotspot (jumlah recurrence)',
	hotspot_period_days: 'Periode hotspot (hari)',
	hotspot_radius_m: 'Radius hotspot (m)',
	sla_triage_hours: 'SLA triage (jam)',
	claim_timeout_hours: 'Timeout claim (jam)',
	verification_deadline_hours: 'Deadline verifikasi (jam)',
	verification_overdue_hours: 'Overdue verifikasi (jam)',
	report_expiry_days: 'Kedaluwarsa laporan (hari)',
	auto_verify_enabled: 'Auto-verify aktif',
	auto_verify_hours: 'Delay auto-verify (jam)',
	auto_verify_point_ratio: 'Rasio poin auto-verify (0-1)',
	auto_verify_min_reputation: 'Reputasi min. auto-verify',
	auto_verify_max_span_hours: 'Maks. rentang before-after auto-verify (jam)',
	bracket_cap_step: 'Cap kenaikan bracket (step)',
	max_photos_per_report: 'Maks. foto per laporan',
	max_photo_size_mb: 'Maks. ukuran foto (MB)',
	voucher_code_expiry_days: 'Masa berlaku kode voucher (hari, 0=tanpa batas)'
};

export const load: PageServerLoad = async () => {
	const user = requireRole('admin');
	const values = await getAllConfig();
	const meta = Object.fromEntries(
		CONFIG_KEYS.map((k) => [k, { label: LABELS[k], type: typeof configDefinitions[k].default }])
	) as Record<ConfigKey, { label: string; type: 'number' | 'boolean' | 'string' }>;
	return { user, values, groups: GROUPS, meta };
};

export const actions: Actions = {
	save: async ({ request }) => {
		const user = requireRole('admin');
		const form = await request.formData();
		const groupKeys = form.getAll('keys').map(String) as ConfigKey[];
		const keys = groupKeys.filter((k): k is ConfigKey => (CONFIG_KEYS as string[]).includes(k));
		if (keys.length === 0) return fail(400, { message: 'Tidak ada konfigurasi yang disimpan.' });

		try {
			for (const key of keys) {
				const raw = typeof configDefinitions[key].default === 'boolean' ? (form.get(key) === 'on' ? 'true' : 'false') : form.get(key);
				await setConfig(key, raw, user.id);
			}
			return { ok: true, message: `Tersimpan (${keys.length} konfigurasi). Perubahan tercatat di audit log.` };
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			const message = err instanceof Error ? err.message : 'Gagal menyimpan konfigurasi.';
			return fail(400, { message });
		}
	}
};
