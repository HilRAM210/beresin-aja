/**
 * Seed idempotent: config default, akun admin pertama, katalog voucher contoh.
 *
 * Jalankan: `npm run db:seed` (dijalankan via node --import tsx --env-file=.env)
 * CATATAN: script ini sengaja TIDAK mengimpor modul SvelteKit (`$app/env/*`) —
 * koneksi pakai process.env langsung agar bisa jalan di luar runtime app.
 */
import { hash } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/lib/server/db/schema';
import {
	CONFIG_DEFAULTS,
	CONFIG_KEYS,
	parseConfigValue
} from '../src/lib/server/services/config-schema';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL belum di-set. Isi .env lalu jalankan ulang.');
	process.exit(1);
}

const client = postgres(url, { max: 1, prepare: false });
const db = drizzle({ client, schema });

async function seedConfig(): Promise<number> {
	let created = 0;
	for (const key of CONFIG_KEYS) {
		const value = parseConfigValue(key, CONFIG_DEFAULTS[key]);
		const res = await db
			.insert(schema.appConfig)
			.values({ key, value })
			.onConflictDoNothing({ target: schema.appConfig.key });
		// postgres-js: res.count = jumlah baris ter-insert
		if (res.count > 0) created++;
	}
	return created;
}

async function seedAdmin(): Promise<void> {
	const email = process.env.ADMIN_EMAIL || 'admin@beresinaja.local';
	const password = process.env.ADMIN_PASSWORD || 'admin12345';
	if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
		console.warn('ADMIN_EMAIL/ADMIN_PASSWORD tidak di-set — memakai default dev (admin@beresinaja.local / admin12345).');
	}

	const existing = await db
		.select({ id: schema.users.id })
		.from(schema.users)
		.where(eq(schema.users.email, email))
		.limit(1);
	if (existing.length > 0) {
		console.log(`Admin ${email} sudah ada (id ${existing[0].id}) — dilewati.`);
		return;
	}

	const passwordHash = await hash(password);
	const inserted = await db
		.insert(schema.users)
		.values({
			email,
			name: 'Admin Utama',
			passwordHash,
			role: 'admin'
		})
		.returning({ id: schema.users.id });
	console.log(`Admin ${email} dibuat (id ${inserted[0].id}).`);
}

const SAMPLE_VOUCHERS = [
	{ name: 'Voucher Makan Rp 10.000', kind: 'makanan', pointCost: 500 },
	{ name: 'Voucher GoFood Rp 20.000', kind: 'gojek', pointCost: 1000 },
	{ name: 'Voucher Gojek Rp 15.000', kind: 'gojek', pointCost: 750 }
];

async function seedVouchers(): Promise<void> {
	const existing = await db.select({ id: schema.vouchers.id }).from(schema.vouchers).limit(1);
	if (existing.length > 0) {
		console.log('Voucher contoh sudah ada — dilewati.');
		return;
	}
	for (const v of SAMPLE_VOUCHERS) {
		await db.insert(schema.vouchers).values(v);
	}
	console.log(`${SAMPLE_VOUCHERS.length} voucher contoh dibuat.`);
}

async function main() {
	console.log('== Seed Beresin Aja ==');
	const configCreated = await seedConfig();
	console.log(`Config: ${CONFIG_KEYS.length} key (${configCreated} baru, ${CONFIG_KEYS.length - configCreated} sudah ada).`);
	await seedAdmin();
	await seedVouchers();
	console.log('Selesai.');
}

main()
	.catch((err) => {
		console.error('Seed gagal:', err);
		process.exitCode = 1;
	})
	.finally(() => {
		void client.end();
	});
