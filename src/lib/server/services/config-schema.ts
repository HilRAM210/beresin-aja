import * as v from 'valibot';

/**
 * Definisi semua key `app_config` (sumber kebenaran default + validasi).
 * Dipakai oleh: seed (scripts/seed.ts), service config, dan panel admin (Fase 6).
 * Sesuai docs/plans/00-overview.md §1.
 */
export const configDefinitions = {
	// ---- Poin & reputasi (§1.1) ----
	point_reporter: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 10 },
	point_cleaner_ringan: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 20 },
	point_cleaner_sedang: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 35 },
	point_cleaner_berat: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 50 },
	point_verifier: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 5 },
	reputation_initial: { schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)), default: 50 },
	reputation_delta_clean: { schema: v.pipe(v.number(), v.integer()), default: 2 },
	reputation_delta_invalid: { schema: v.pipe(v.number(), v.integer()), default: -10 },
	reputation_delta_rejected_after: { schema: v.pipe(v.number(), v.integer()), default: -5 },

	// ---- Radius & geofence (§1.2) ----
	photo_radius_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 100 },
	pin_drag_max_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 100 },
	verifier_checkin_radius_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 500 },
	verifier_max_distance_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 5000 },
	verifier_min_reputation: { schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)), default: 60 },
	duplicate_radius_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 30 },
	duplicate_window_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 24 },
	hotspot_threshold: { schema: v.pipe(v.number(), v.integer(), v.minValue(1)), default: 3 },
	hotspot_period_days: { schema: v.pipe(v.number(), v.integer(), v.minValue(1)), default: 30 },
	hotspot_radius_m: { schema: v.pipe(v.number(), v.minValue(1)), default: 30 },
	/** Wilayah laporan yang diterima. Default = perilaku lama: Banten saja. */
	report_area_banten_enabled: { schema: v.boolean(), default: true },
	report_area_outside_banten_enabled: { schema: v.boolean(), default: false },

	// ---- SLA & timeout (§1.3) ----
	sla_triage_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 12 },
	/** Auto-approve laporan REPORTED yang lewat SLA triage (hanya bila AI sukses). Default OFF. */
	auto_approve_after_sla_enabled: { schema: v.boolean(), default: false },
	claim_timeout_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 24 },
	verification_deadline_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 24 },
	verification_overdue_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 72 },
	report_expiry_days: { schema: v.pipe(v.number(), v.minValue(0)), default: 14 },

	// ---- Auto-verify (§1.4) ----
	auto_verify_enabled: { schema: v.boolean(), default: false },
	auto_verify_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 48 },
	auto_verify_point_ratio: { schema: v.pipe(v.number(), v.minValue(0), v.maxValue(1)), default: 0.7 },
	auto_verify_min_reputation: {
		schema: v.pipe(v.number(), v.integer(), v.minValue(0), v.maxValue(100)),
		default: 60
	},
	auto_verify_max_span_hours: { schema: v.pipe(v.number(), v.minValue(0)), default: 24 },

	// ---- Anti-fraud & batas upload (§1.5) ----
	bracket_cap_step: { schema: v.pipe(v.number(), v.integer(), v.minValue(1)), default: 1 },
	max_photos_per_report: { schema: v.pipe(v.number(), v.integer(), v.minValue(1)), default: 5 },
	max_photo_size_mb: { schema: v.pipe(v.number(), v.minValue(1)), default: 5 },

	// ---- Voucher ----
	// 0 = kode tidak pernah kedaluwarsa
	voucher_code_expiry_days: { schema: v.pipe(v.number(), v.integer(), v.minValue(0)), default: 0 }
} as const;

export type ConfigKey = keyof typeof configDefinitions;
export type ConfigValue<K extends ConfigKey> = v.InferOutput<(typeof configDefinitions)[K]['schema']>;

/** Nilai default semua key (dipakai seed). */
export const CONFIG_DEFAULTS = Object.fromEntries(
	Object.entries(configDefinitions).map(([key, def]) => [key, def.default])
) as { [K in ConfigKey]: ConfigValue<K> };

export const CONFIG_KEYS = Object.keys(configDefinitions) as ConfigKey[];

/**
 * Validasi & normalisasi nilai config mentah (mis. dari form admin atau JSON DB).
 * Melempar `valiError` bila tidak valid.
 */
export function parseConfigValue<K extends ConfigKey>(key: K, raw: unknown): ConfigValue<K> {
	const def = configDefinitions[key] as {
		schema: v.GenericSchema;
		default: number | boolean | string;
	};
	let value = raw;
	// Form HTML mengirim string; toleransi untuk boolean/number
	if (typeof value === 'string') {
		if (typeof def.default === 'boolean') {
			if (value === 'true') value = true;
			else if (value === 'false') value = false;
		} else if (typeof def.default === 'number') {
			const n = Number(value);
			if (!Number.isNaN(n)) value = n;
		}
	}
	return v.parse(def.schema, value) as ConfigValue<K>;
}
