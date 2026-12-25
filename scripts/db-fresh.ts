/**
 * Fresh database: hapus SEMUA schema → migrasi ulang dari nol → seed.
 *
 * Jalankan:
 *   npm run db:fresh                  # konfirmasi interaktif, seed prod-safe
 *   npm run db:fresh -- --yes         # tanpa konfirmasi (CI / otomatis)
 *   npm run db:fresh:dev -- --yes     # + voucher contoh + fixture laporan petugas
 *   npm run db:fresh -- --yes --force # paksa jalan di database remote (hati-hati!)
 *
 * Guard:
 * - Menolak bila NODE_ENV=production.
 * - Menolak bila DATABASE_URL bukan lokal (localhost/127.0.0.1) kecuali `--force`.
 * - Butuh konfirmasi interaktif atau flag `--yes`.
 */
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { assertLocalDatabase } from './db-guard';
import { seedDatabase } from './seed';

const FORCE = process.argv.includes('--force');
const YES = process.argv.includes('--yes');
const DEV = process.argv.includes('--dev');

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(scriptDir, '..');

async function confirm(url: string): Promise<boolean> {
	if (YES) return true;
	if (!input.isTTY) {
		throw new Error(
			'Konfirmasi diperlukan di mode non-interaktif. Jalankan ulang dengan flag --yes.'
		);
	}
	let host = '(lokal)';
	try {
		host = new URL(url).host || host;
	} catch {
		// biarkan default
	}
	const rl = createInterface({ input, output });
	try {
		const answer = (
			await rl.question(
				`\n⚠️  FRESH DATABASE: SEMUA data di ${host} akan DIHAPUS permanen.\nKetik "ya" untuk lanjut: `
			)
		)
			.trim()
			.toLowerCase();
		return answer === 'ya' || answer === 'y';
	} finally {
		rl.close();
	}
}

async function main(): Promise<void> {
	const url = process.env.DATABASE_URL;
	if (!url) throw new Error('DATABASE_URL belum di-set. Isi .env lalu jalankan ulang.');

	assertLocalDatabase('db:fresh', { force: FORCE });
	if (!(await confirm(url))) {
		console.log('Dibatalkan — tidak ada data yang dihapus.');
		return;
	}

	const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });
	try {
		console.log('Menghapus schema public & drizzle (termasuk tabel migrasi)...');
		await client.unsafe('drop schema if exists drizzle cascade');
		await client.unsafe('drop schema if exists public cascade');
		await client.unsafe('create schema public');

		console.log('Menjalankan migrasi dari folder drizzle/...');
		const db = drizzle({ client });
		await migrate(db, { migrationsFolder: path.join(rootDir, 'drizzle') });
	} finally {
		await client.end();
	}

	console.log('Seed database...');
	await seedDatabase({ dev: DEV });

	if (DEV) {
		console.log('Seed fixture dev petugas...');
		const args = ['--import', 'tsx', '--env-file=.env', 'scripts/seed-petugas.ts'];
		if (FORCE) args.push('--force');
		const res = spawnSync(process.execPath, args, { stdio: 'inherit', cwd: rootDir });
		if (res.status !== 0) throw new Error('Seed fixture dev petugas gagal.');
	}

	console.log('\n✅ Database fresh selesai.');
}

main().catch((err) => {
	console.error('db:fresh gagal:', err instanceof Error ? err.message : err);
	process.exitCode = 1;
});
