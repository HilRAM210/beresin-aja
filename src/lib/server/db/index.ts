import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { DATABASE_URL } from '$app/env/private';
import * as schema from './schema';

// prepare: false biar kompatibel sama pgBouncer (Neon pooler) pas pindah ke prod —
// tinggal ganti DATABASE_URL, kode gak perlu diubah.
const client = postgres(DATABASE_URL, { max: 10, prepare: false });

export const db = drizzle({ client, schema });

/**
 * Tutup pool koneksi PostgreSQL saat server shutdown (dipanggil dari hooks
 * `sveltekit:shutdown`) supaya koneksi idle tidak menahan proses tetap hidup.
 */
export async function closeDb(): Promise<void> {
	await client.end({ timeout: 2 });
}
