/**
 * Seed idempoten **aman produksi**: config default + 1 akun admin pertama.
 * - Tidak ada data contoh / voucher contoh di mode default.
 * - `ADMIN_EMAIL` & `ADMIN_PASSWORD` WAJIB diisi (tidak ada lagi password default `admin12345`).
 * - Mode development: `npm run db:seed:dev` (atau `scripts/seed.ts --dev`) menambah 3 voucher contoh;
 *   fixture laporan petugas dijalankan terpisah oleh `scripts/seed-petugas.ts`.
 *
 * Jalankan: `npm run db:seed` (dijalankan via node --import tsx --env-file=.env)
 * CATATAN: script ini sengaja TIDAK mengimpor modul SvelteKit (`$app/env/*`) —
 * koneksi pakai process.env langsung agar bisa jalan di luar runtime app.
 */
import { hash } from '@node-rs/argon2';
import { eq } from 'drizzle-orm';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { pathToFileURL } from 'node:url';
import * as schema from '../src/lib/server/db/schema';
import {
	CONFIG_DEFAULTS,
	CONFIG_KEYS,
	parseConfigValue
} from '../src/lib/server/services/config-schema';

export interface SeedOptions {
	/** Mode development: tambahkan voucher contoh. Jangan dipakai di produksi. */
	dev?: boolean;
}

const SAMPLE_VOUCHERS = [
	{ name: 'Voucher Makan Rp 10.000', kind: 'makanan', pointCost: 500 },
	{ name: 'Voucher GoFood Rp 20.000', kind: 'gojek', pointCost: 1000 },
	{ name: 'Voucher Gojek Rp 15.000', kind: 'gojek', pointCost: 750 }
];

/**
 * Jalankan seed: config default + admin pertama (+ voucher contoh bila `dev: true`).
 * Idempoten — aman dijalankan berulang.
 */
export async function seedDatabase(opts: SeedOptions = {}): Promise<void> {
	const url = process.env.DATABASE_URL;
	if (!url) {
		throw new Error('DATABASE_URL belum di-set. Isi .env lalu jalankan ulang.');
	}
	const adminEmail = process.env.ADMIN_EMAIL?.trim();
	const adminPassword = process.env.ADMIN_PASSWORD;
	if (!adminEmail || !adminPassword) {
		throw new Error(
			'ADMIN_EMAIL dan ADMIN_PASSWORD wajib diisi di .env untuk membuat akun admin pertama (tidak ada password default).'
		);
	}
	if (adminPassword.length < 8) {
		throw new Error('ADMIN_PASSWORD minimal 8 karakter.');
	}

	const client = postgres(url, { max: 1, prepare: false });
	const db = drizzle({ client, schema });

	try {
		console.log('== Seed Beresin Aja ==');

		// --- config default ---
		let configCreated = 0;
		for (const key of CONFIG_KEYS) {
			const value = parseConfigValue(key, CONFIG_DEFAULTS[key]);
			const res = await db
				.insert(schema.appConfig)
				.values({ key, value })
				.onConflictDoNothing({ target: schema.appConfig.key });
			if (res.count > 0) configCreated++;
		}
		console.log(
			`Config: ${CONFIG_KEYS.length} key (${configCreated} baru, ${CONFIG_KEYS.length - configCreated} sudah ada).`
		);

		// --- 1 akun admin pertama ---
		const existing = await db
			.select({ id: schema.users.id })
			.from(schema.users)
			.where(eq(schema.users.email, adminEmail))
			.limit(1);
		if (existing.length > 0) {
			console.log(`Admin ${adminEmail} sudah ada (id ${existing[0].id}) — dilewati.`);
		} else {
			const passwordHash = await hash(adminPassword);
			const inserted = await db
				.insert(schema.users)
				.values({
					email: adminEmail,
					name: 'Admin Utama',
					passwordHash,
					role: 'admin'
				})
				.returning({ id: schema.users.id });
			console.log(`Admin ${adminEmail} dibuat (id ${inserted[0].id}).`);
		}

		// --- voucher contoh: HANYA mode dev ---
		if (opts.dev) {
			const voucherExisting = await db
				.select({ id: schema.vouchers.id })
				.from(schema.vouchers)
				.limit(1);
			if (voucherExisting.length > 0) {
				console.log('Voucher contoh sudah ada — dilewati.');
			} else {
				for (const v of SAMPLE_VOUCHERS) {
					await db.insert(schema.vouchers).values(v);
				}
				console.log(`${SAMPLE_VOUCHERS.length} voucher contoh dibuat (mode dev).`);
			}
		} else {
			console.log('Voucher contoh dilewati (mode prod/aman — pakai `npm run db:seed:dev` untuk data contoh).');
		}

		console.log('Selesai.');
	} finally {
		await client.end();
	}
}

const isMain =
	Boolean(process.argv[1]) &&
	import.meta.url === pathToFileURL(process.argv[1] as string).href;

if (isMain) {
	seedDatabase({ dev: process.argv.includes('--dev') }).catch((err) => {
		console.error('Seed gagal:', err instanceof Error ? err.message : err);
		process.exitCode = 1;
	});
}
