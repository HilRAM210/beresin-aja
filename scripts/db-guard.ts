/**
 * Guard script database destruktif / khusus development.
 * Mencegah seed dev atau fresh database tidak sengaja jalan di database produksi/remote.
 */
export function isLocalDatabaseUrl(url: string): boolean {
	try {
		const u = new URL(url);
		const host = u.hostname.replace(/^\[|\]$/g, '');
		// Unix socket (`postgres:///db?host=/var/run/postgresql`) → hostname kosong → lokal.
		return host === '' || host === 'localhost' || host === '127.0.0.1' || host === '::1';
	} catch {
		return false;
	}
}

/** Hentikan proses bila database bukan lokal atau NODE_ENV=production (kecuali `--force`). */
export function assertLocalDatabase(label: string, opts: { force?: boolean } = {}): void {
	if (process.env.NODE_ENV === 'production') {
		console.error(
			`[${label}] Ditolak: NODE_ENV=production. Script ini hanya untuk database development.`
		);
		process.exit(1);
	}
	const url = process.env.DATABASE_URL ?? '';
	if (!isLocalDatabaseUrl(url) && !opts.force) {
		console.error(
			`[${label}] Ditolak: DATABASE_URL bukan database lokal (localhost/127.0.0.1).\n` +
				'Script ini khusus development. Kalau memang sadar ingin menjalankan di database remote, ulangi dengan --force.'
		);
		process.exit(1);
	}
}
