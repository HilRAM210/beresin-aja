import { eq } from 'drizzle-orm';
import { db } from '../db/index';
import { appConfig } from '../db/schema';
import {
	CONFIG_DEFAULTS,
	configDefinitions,
	parseConfigValue,
	type ConfigKey,
	type ConfigValue
} from './config-schema';
import { writeAudit } from './audit';

const cache = new Map<string, { value: unknown; at: number }>();
const TTL_MS = 30_000;

/** Paksa baca ulang config (dipanggil admin setelah update, atau cron). */
export function invalidateConfigCache(): void {
	cache.clear();
}

/** Ambil nilai config satu key; jatuh ke default bila belum ada di DB. Cache TTL 30 dtk. */
export async function getConfig<K extends ConfigKey>(key: K): Promise<ConfigValue<K>> {
	const hit = cache.get(key);
	if (hit && Date.now() - hit.at < TTL_MS) return hit.value as ConfigValue<K>;

	const row = await db.select().from(appConfig).where(eq(appConfig.key, key)).limit(1);
	const raw = row[0]?.value;
	let value: ConfigValue<K>;
	try {
		value = raw === undefined ? CONFIG_DEFAULTS[key] : parseConfigValue(key, raw);
	} catch {
		// Nilai DB tidak valid → fallback default (jangan blokir alur)
		value = CONFIG_DEFAULTS[key];
	}
	cache.set(key, { value, at: Date.now() });
	return value;
}

/** Semua config (untuk panel admin & seed verifikasi). */
export async function getAllConfig(): Promise<{ [K in ConfigKey]: ConfigValue<K> }> {
	const rows = await db.select().from(appConfig);
	const out: Partial<Record<ConfigKey, ConfigValue<ConfigKey>>> = {};
	for (const key of Object.keys(configDefinitions) as ConfigKey[]) {
		const row = rows.find((r) => r.key === key);
		try {
			out[key] = row ? parseConfigValue(key, row.value) : CONFIG_DEFAULTS[key];
		} catch {
			out[key] = CONFIG_DEFAULTS[key];
		}
	}
	return out as { [K in ConfigKey]: ConfigValue<K> };
}

/**
 * Simpan perubahan config (validasi → upsert → audit log dalam satu transaksi).
 * Semua perubahan config sensitif wajib tercatat (PRD §4.6).
 */
export async function setConfig<K extends ConfigKey>(
	key: K,
	raw: unknown,
	actorId: number | null
): Promise<ConfigValue<K>> {
	const value = parseConfigValue(key, raw);
	await db.transaction(async (tx) => {
		const existing = await tx.select().from(appConfig).where(eq(appConfig.key, key)).limit(1);
		const before = existing[0]?.value ?? CONFIG_DEFAULTS[key] ?? null;
		await tx
			.insert(appConfig)
			.values({ key, value, updatedBy: actorId, updatedAt: new Date() })
			.onConflictDoUpdate({
				target: appConfig.key,
				set: { value, updatedBy: actorId, updatedAt: new Date() }
			});
		await writeAudit(tx, {
			actorId,
			action: 'UPDATE_CONFIG',
			entity: 'app_config',
			entityId: key,
			before,
			after: value
		});
	});
	cache.delete(key);
	return value;
}
