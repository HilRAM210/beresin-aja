/**
 * Fixture dev khusus halaman Petugas (work package P0 di docs/my-plans/00-plan-petugas.md).
 *
 * Membuat laporan contoh di semua status penting (reported lewat/dalam SLA, valid,
 * claimed, cleaned, overdue_verification, cleaned oleh petugas untuk self-verify,
 * verified_clean, invalid), foto contoh di R2, dan baris point_ledger/verifications/audit.
 *
 * Jalankan: `npm run db:seed:petugas` (idempoten), atau `npm run db:seed:petugas -- --reset`
 * untuk menghapus fixture [DEMO] lalu membuat ulang.
 * Guard: hanya untuk database lokal (localhost/127.0.0.1) dan bukan NODE_ENV=production,
 * kecuali dipaksa dengan `--force`.
 *
 * CATATAN: script ini sengaja TIDAK mengimpor modul SvelteKit ($app/env/*) — pakai process.env.
 */
import { and, eq, inArray, like } from 'drizzle-orm';
import { AwsV4Signer } from 'aws4fetch';
import { hash } from '@node-rs/argon2';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import * as schema from '../src/lib/server/db/schema';
import { assertLocalDatabase } from './db-guard';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL belum di-set. Isi .env lalu jalankan ulang.');
	process.exit(1);
}

const RESET = process.argv.includes('--reset');
const FORCE = process.argv.includes('--force');
const HOUR = 60 * 60 * 1000;

// Fixture dev: tolak database remote / produksi kecuali dipaksa eksplisit.
assertLocalDatabase('db:seed:petugas', { force: FORCE });

const client = postgres(url, { max: 1, prepare: false });
const db = drizzle({ client, schema });

// ============================================================
// R2 helper (best-effort: kalau R2 belum siap, fixture tetap dibuat)
// ============================================================

function fixtureSvg(label: string, bg: string, fg: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480" viewBox="0 0 640 480">
<rect width="640" height="480" fill="${bg}"/>
<rect x="24" y="24" width="592" height="432" rx="24" fill="none" stroke="${fg}" stroke-width="4" stroke-dasharray="12 10" opacity="0.5"/>
<text x="320" y="230" font-family="sans-serif" font-size="34" font-weight="700" fill="${fg}" text-anchor="middle">${label}</text>
<text x="320" y="275" font-family="sans-serif" font-size="18" fill="${fg}" text-anchor="middle" opacity="0.75">Fixture Beresin Aja</text>
</svg>`;
}

const R2_KEYS = {
	beforeReporter: 'fixtures/demo/before-reporter.svg',
	beforeCleaner: 'fixtures/demo/before-cleaner.svg',
	after: 'fixtures/demo/after.svg'
} as const;

async function uploadFixtureImage(key: string, body: string): Promise<boolean> {
	const endpoint = process.env.R2_ENDPOINT;
	const bucket = process.env.R2_BUCKET;
	const accessKeyId = process.env.R2_ACCESS_KEY_ID;
	const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;
	if (!endpoint || !bucket || !accessKeyId || !secretAccessKey) return false;
	try {
		const objectUrl = `${endpoint.replace(/\/+$/, '')}/${bucket}/${key}`;
		const signer = new AwsV4Signer({
			url: objectUrl,
			accessKeyId,
			secretAccessKey,
			method: 'PUT',
			body,
			headers: { 'content-type': 'image/svg+xml' },
			service: 's3',
			region: 'auto'
		});
		const signed = await signer.sign();
		const res = await fetch(signed.url, { method: signed.method, headers: signed.headers, body: signed.body });
		return res.ok;
	} catch {
		return false;
	}
}

// ============================================================
// Seed
// ============================================================

async function ensureUser(params: {
	email: string;
	name: string;
	role: 'user' | 'petugas' | 'admin';
	password?: string;
	area?: string;
}): Promise<number> {
	const existing = await db
		.select({ id: schema.users.id })
		.from(schema.users)
		.where(eq(schema.users.email, params.email))
		.limit(1);
	if (existing.length > 0) return existing[0].id;
	const passwordHash = params.password ? await hash(params.password) : null;
	const inserted = await db
		.insert(schema.users)
		.values({
			email: params.email,
			name: params.name,
			role: params.role,
			passwordHash,
			area: params.area ?? null
		})
		.returning({ id: schema.users.id });
	return inserted[0].id;
}

async function resetDemo(): Promise<void> {
	const demo = await db
		.select({ id: schema.reports.id })
		.from(schema.reports)
		.where(like(schema.reports.title, '[DEMO] %'));
	const ids = demo.map((r) => r.id);
	if (ids.length > 0) {
		await db.delete(schema.pointLedger).where(inArray(schema.pointLedger.reportId, ids));
		await db
			.delete(schema.auditLog)
			.where(
				and(
					eq(schema.auditLog.entity, 'report'),
					inArray(schema.auditLog.entityId, ids.map(String))
				)
			);
		await db.delete(schema.reports).where(inArray(schema.reports.id, ids)); // cascade photos/verifications/auto audits
		console.log(`Reset: ${ids.length} laporan [DEMO] lama dihapus.`);
	}
	// Kembalikan reputasi akun fixture ke nilai awal
	await db
		.update(schema.users)
		.set({ reputation: 50 })
		.where(
			inArray(schema.users.email, [
				'pelapor.demo@beresinaja.local',
				'pembersih.demo@beresinaja.local',
				'petugas.demo@beresinaja.local'
			])
		);
}

interface FixtureReport {
	title: string;
	status: (typeof schema.reportStatusEnum.enumValues)[number];
	titleSlug: string;
	description: string;
	lat: number;
	lng: number;
	placeLabel: string;
	createdAt: Date;
	slaDeadline?: Date | null;
	bracketAi?: 'ringan' | 'sedang' | 'berat' | null;
	confidence?: number | null;
	needsManualBracket?: boolean;
	triagedBy?: number | null;
	triagedAt?: Date | null;
	claimedBy?: number | null;
	claimedAt?: Date | null;
	claimedExpiresAt?: Date | null;
	cleanedAt?: Date | null;
	verificationDueAt?: Date | null;
	overdueAt?: Date | null;
	bracketCleaner?: 'ringan' | 'sedang' | 'berat' | null;
	bracketFinal?: 'ringan' | 'sedang' | 'berat' | null;
	verifiedBy?: number | null;
	verifiedAt?: Date | null;
	photos: Array<{ stage: 'before_reporter' | 'before_cleaner' | 'after'; r2Key: string }>;
	reporterLedger?: { points: number; state: 'pending' | 'available' | 'revoked' };
	cleaner?: { userId: number; points: number; state: 'pending' | 'available' };
	verifierPoints?: { userId: number; points: number };
	verifications?: Array<{
		verifierId: number;
		result: 'clean' | 'rejected_after';
		bracketFinal: 'ringan' | 'sedang' | 'berat' | null;
		note?: string;
	}>;
}

async function seedReports(params: {
	pelaporId: number;
	pembersihId: number;
	petugasId: number;
}): Promise<void> {
	const { pelaporId, pembersihId, petugasId } = params;
	const now = new Date();
	const t = (hoursAgo: number) => new Date(now.getTime() - hoursAgo * HOUR);
	const future = (hours: number) => new Date(now.getTime() + hours * HOUR);

	const fixtures: FixtureReport[] = [
		{
			title: '[DEMO] Tumpukan plastik di pinggir jalan',
			status: 'reported',
			titleSlug: 'plastik-lewat-sla',
			description: 'Tumpukan plastik menumpuk di pinggir jalan, bau menyengat.',
			lat: -6.1204,
			lng: 106.1502,
			placeLabel: 'Jl. Ciceri, Serang',
			createdAt: t(13),
			slaDeadline: t(1), // lewat SLA
			bracketAi: 'sedang',
			confidence: 0.82,
			photos: [{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter }],
			reporterLedger: { points: 10, state: 'pending' }
		},
		{
			title: '[DEMO] Kardus basah di bahu jalan',
			status: 'reported',
			titleSlug: 'kardus-manual-bracket',
			description: 'Kardus basah bekas packing menumpuk di bahu jalan.',
			lat: -6.11,
			lng: 106.14,
			placeLabel: 'Kramatwatu, Serang',
			createdAt: t(2),
			slaDeadline: future(10),
			bracketAi: null,
			confidence: null,
			needsManualBracket: true,
			photos: [{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter }],
			reporterLedger: { points: 10, state: 'pending' }
		},
		{
			title: '[DEMO] Botol plastik di pinggir drainase',
			status: 'valid',
			titleSlug: 'botol-valid',
			description: 'Plastik dan botol tersangkut di pinggir drainase.',
			lat: -6.125,
			lng: 106.155,
			placeLabel: 'Cipocok Jaya, Serang',
			createdAt: t(5),
			slaDeadline: t(2),
			bracketAi: 'ringan',
			confidence: 0.84,
			triagedBy: petugasId,
			triagedAt: t(1),
			photos: [{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter }],
			reporterLedger: { points: 10, state: 'pending' }
		},
		{
			title: '[DEMO] Karung sampah di bahu jalan',
			status: 'claimed',
			titleSlug: 'karung-claimed',
			description: 'Karung sampah menumpuk di bahu jalan.',
			lat: -6.105,
			lng: 106.13,
			placeLabel: 'Kramatwatu, Serang',
			createdAt: t(12),
			slaDeadline: t(10),
			bracketAi: 'sedang',
			confidence: 0.79,
			triagedBy: petugasId,
			triagedAt: t(3),
			claimedBy: pembersihId,
			claimedAt: t(2),
			claimedExpiresAt: future(22),
			photos: [{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter }],
			reporterLedger: { points: 10, state: 'pending' }
		},
		{
			title: '[DEMO] Sampah daun di taman lingkungan',
			status: 'cleaned',
			titleSlug: 'daun-cleaned-manual',
			description: 'Daun kering dan sampah ringan sudah disapu dan dikantongi.',
			lat: -6.115,
			lng: 106.16,
			placeLabel: 'Taktakan, Serang',
			createdAt: t(30),
			slaDeadline: t(26),
			bracketAi: 'ringan',
			confidence: 0.9,
			needsManualBracket: true, // AI bracket pembersih gagal → verifikator wajib mengisi bracket final
			triagedBy: petugasId,
			triagedAt: t(27),
			claimedBy: pembersihId,
			claimedAt: t(28),
			cleanedAt: t(26),
			verificationDueAt: t(2), // lewat deadline → flag eskalasi
			bracketCleaner: null,
			photos: [
				{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter },
				{ stage: 'before_cleaner', r2Key: R2_KEYS.beforeCleaner },
				{ stage: 'after', r2Key: R2_KEYS.after }
			],
			reporterLedger: { points: 10, state: 'pending' },
			cleaner: { userId: pembersihId, points: 20, state: 'pending' }
		},
		{
			title: '[DEMO] Puing dan kardus bekas bongkaran',
			status: 'overdue_verification',
			titleSlug: 'puing-overdue',
			description: 'Puing bekas bongkaran sudah dikumpulkan. Menunggu verifikasi.',
			lat: -6.13,
			lng: 106.145,
			placeLabel: 'Cipocok Jaya, Serang',
			createdAt: t(82),
			slaDeadline: t(78),
			bracketAi: 'berat',
			confidence: 0.88,
			triagedBy: petugasId,
			triagedAt: t(79),
			claimedBy: pembersihId,
			claimedAt: t(80),
			cleanedAt: t(76),
			verificationDueAt: t(52),
			overdueAt: t(4),
			bracketCleaner: 'berat',
			photos: [
				{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter },
				{ stage: 'before_cleaner', r2Key: R2_KEYS.beforeCleaner },
				{ stage: 'after', r2Key: R2_KEYS.after }
			],
			reporterLedger: { points: 10, state: 'pending' },
			cleaner: { userId: pembersihId, points: 50, state: 'pending' }
		},
		{
			title: '[DEMO] Tumpukan kantong sampah di gang pasar',
			status: 'cleaned',
			titleSlug: 'kantong-self-verify',
			description: 'Kantong sampah menumpuk di sisi gang pasar. Dibersihkan petugas.',
			lat: -6.118,
			lng: 106.148,
			placeLabel: 'Pasar Rau, Serang',
			createdAt: t(18),
			slaDeadline: t(8),
			bracketAi: 'sedang',
			confidence: 0.79,
			triagedBy: petugasId,
			triagedAt: t(7),
			claimedBy: petugasId, // petugas pembersih → self-verify diizinkan
			claimedAt: t(6),
			cleanedAt: t(3),
			verificationDueAt: future(21),
			bracketCleaner: 'sedang',
			photos: [
				{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter },
				{ stage: 'before_cleaner', r2Key: R2_KEYS.beforeCleaner },
				{ stage: 'after', r2Key: R2_KEYS.after }
			],
			reporterLedger: { points: 10, state: 'pending' },
			cleaner: { userId: petugasId, points: 35, state: 'pending' }
		},
		{
			title: '[DEMO] Botol kaca di area taman',
			status: 'verified_clean',
			titleSlug: 'botol-kaca-verified',
			description: 'Sudah diverifikasi bersih.',
			lat: -6.133,
			lng: 106.17,
			placeLabel: 'Taman Sari, Serang',
			createdAt: t(62),
			slaDeadline: t(50),
			bracketAi: 'ringan',
			confidence: 0.91,
			triagedBy: petugasId,
			triagedAt: t(60),
			claimedBy: pembersihId,
			claimedAt: t(50),
			cleanedAt: t(48),
			verificationDueAt: t(24),
			bracketCleaner: 'ringan',
			bracketFinal: 'ringan',
			verifiedBy: petugasId,
			verifiedAt: t(30),
			photos: [
				{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter },
				{ stage: 'before_cleaner', r2Key: R2_KEYS.beforeCleaner },
				{ stage: 'after', r2Key: R2_KEYS.after }
			],
			reporterLedger: { points: 10, state: 'available' },
			cleaner: { userId: pembersihId, points: 20, state: 'available' },
			verifierPoints: { userId: petugasId, points: 5 },
			verifications: [{ verifierId: petugasId, result: 'clean', bracketFinal: 'ringan', note: 'Sudah dicek, bersih.' }]
		},
		{
			title: '[DEMO] Laporan tidak relevan',
			status: 'invalid',
			titleSlug: 'tidak-relevan',
			description: 'Foto tidak sesuai lokasi laporan.',
			lat: -6.121,
			lng: 106.141,
			placeLabel: 'Serang',
			createdAt: t(10),
			slaDeadline: t(6),
			bracketAi: 'ringan',
			confidence: 0.4,
			triagedBy: petugasId,
			triagedAt: t(4),
			photos: [{ stage: 'before_reporter', r2Key: R2_KEYS.beforeReporter }],
			reporterLedger: { points: 10, state: 'revoked' }
		}
	];

	for (const f of fixtures) {
		const inserted = await db
			.insert(schema.reports)
			.values({
				reporterId: pelaporId,
				title: f.title,
				description: f.description,
				status: f.status,
				lat: f.lat,
				lng: f.lng,
				placeLabel: f.placeLabel,
				createdAt: f.createdAt,
				updatedAt: now,
				slaDeadline: f.slaDeadline ?? null,
				bracketAi: f.bracketAi ?? null,
				confidence: f.confidence ?? null,
				needsManualBracket: f.needsManualBracket ?? false,
				triagedBy: f.triagedBy ?? null,
				triagedAt: f.triagedAt ?? null,
				claimedBy: f.claimedBy ?? null,
				claimedAt: f.claimedAt ?? null,
				claimedExpiresAt: f.claimedExpiresAt ?? null,
				cleanedAt: f.cleanedAt ?? null,
				verificationDueAt: f.verificationDueAt ?? null,
				overdueAt: f.overdueAt ?? null,
				bracketCleaner: f.bracketCleaner ?? null,
				bracketFinal: f.bracketFinal ?? null,
				verifiedBy: f.verifiedBy ?? null,
				verifiedAt: f.verifiedAt ?? null
			})
			.returning({ id: schema.reports.id });
		const reportId = inserted[0].id;

		for (const p of f.photos) {
			await db.insert(schema.reportPhotos).values({
				reportId,
				stage: p.stage,
				r2Key: p.r2Key,
				mimeType: 'image/svg+xml',
				sizeBytes: 1024,
				lat: f.lat,
				lng: f.lng,
				capturedAt: p.stage === 'after' ? (f.cleanedAt ?? now) : f.createdAt,
				exifLat: p.stage === 'before_reporter' ? f.lat + 0.00005 : null,
				exifLng: p.stage === 'before_reporter' ? f.lng + 0.00005 : null
			});
		}

		if (f.reporterLedger) {
			await db.insert(schema.pointLedger).values({
				userId: pelaporId,
				reportId,
				role: 'reporter',
				points: f.reporterLedger.points,
				state: f.reporterLedger.state,
				reason: f.reporterLedger.state === 'revoked' ? 'laporan tidak valid' : 'poin pelapor',
				resolvedAt: f.reporterLedger.state === 'available' ? (f.verifiedAt ?? now) : null
			});
		}
		if (f.cleaner) {
			await db.insert(schema.pointLedger).values({
				userId: f.cleaner.userId,
				reportId,
				role: 'cleaner',
				points: f.cleaner.points,
				state: f.cleaner.state,
				reason: 'poin pembersih',
				resolvedAt: f.cleaner.state === 'available' ? (f.verifiedAt ?? now) : null
			});
		}
		if (f.verifierPoints) {
			await db.insert(schema.pointLedger).values({
				userId: f.verifierPoints.userId,
				reportId,
				role: 'verifier',
				points: f.verifierPoints.points,
				state: 'available',
				reason: 'poin verifikator',
				resolvedAt: f.verifiedAt ?? now
			});
		}
		for (const v of f.verifications ?? []) {
			await db.insert(schema.verifications).values({
				reportId,
				verifierId: v.verifierId,
				result: v.result,
				bracketFinal: v.bracketFinal,
				note: v.note ?? null,
				createdAt: f.verifiedAt ?? now
			});
		}

		// Beberapa audit log supaya halaman riwayat petugas ada isinya
		if (f.titleSlug === 'botol-valid') {
			await db.insert(schema.auditLog).values({
				actorId: petugasId,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(reportId),
				before: { status: 'reported' },
				after: { status: 'valid' },
				createdAt: t(1)
			});
		}
		if (f.titleSlug === 'tidak-relevan') {
			await db.insert(schema.auditLog).values({
				actorId: petugasId,
				action: 'INVALID_REPORT',
				entity: 'report',
				entityId: String(reportId),
				before: { status: 'reported' },
				after: { status: 'invalid', reason: 'Foto tidak relevan' },
				createdAt: t(4)
			});
		}
		if (f.titleSlug === 'botol-kaca-verified') {
			await db.insert(schema.auditLog).values({
				actorId: petugasId,
				action: 'VERIFY_REPORT',
				entity: 'report',
				entityId: String(reportId),
				before: { status: 'cleaned', bracketFinal: null },
				after: { status: 'verified_clean', bracketFinal: 'ringan' },
				createdAt: t(30)
			});
		}
		if (f.titleSlug === 'karung-claimed') {
			await db.insert(schema.auditLog).values({
				actorId: pembersihId,
				action: 'CLAIM_REPORT',
				entity: 'report',
				entityId: String(reportId),
				before: { status: 'valid' },
				after: { status: 'claimed' },
				createdAt: t(2)
			});
		}
	}

	console.log(`${fixtures.length} laporan [DEMO] dibuat.`);
}

async function main() {
	console.log('== Seed Fixture Petugas ==');
	const petugasId = await ensureUser({
		email: 'petugas.demo@beresinaja.local',
		name: 'Rina Petugas',
		role: 'petugas',
		password: 'petugas123',
		area: 'Serang'
	});
	const pelaporId = await ensureUser({
		email: 'pelapor.demo@beresinaja.local',
		name: 'Alya Pelapor',
		role: 'user'
	});
	const pembersihId = await ensureUser({
		email: 'pembersih.demo@beresinaja.local',
		name: 'Andi Pembersih',
		role: 'user'
	});
	console.log(`Akun fixture: petugas.demo@beresinaja.local / petugas123 (id ${petugasId})`);

	if (RESET) await resetDemo();

	const existing = await db
		.select({ id: schema.reports.id })
		.from(schema.reports)
		.where(like(schema.reports.title, '[DEMO] %'))
		.limit(1);
	if (existing.length > 0) {
		console.log('Fixture [DEMO] sudah ada — dilewati (pakai -- --reset untuk buat ulang).');
		return;
	}

	// Upload gambar contoh ke R2 (best-effort)
	const uploads = [
		uploadFixtureImage(R2_KEYS.beforeReporter, fixtureSvg('SEBELUM (Pelapor)', '#fef3c7', '#92400e')),
		uploadFixtureImage(R2_KEYS.beforeCleaner, fixtureSvg('SEBELUM (Pembersih)', '#dbeafe', '#1d4ed8')),
		uploadFixtureImage(R2_KEYS.after, fixtureSvg('SESUDAH (Bersih)', '#dcfce7', '#166534'))
	];
	const uploaded = (await Promise.all(uploads)).filter(Boolean).length;
	if (uploaded === 3) console.log('3 gambar fixture diunggah ke R2.');
	else console.log(`Upload gambar fixture ke R2: ${uploaded}/3 (sisanya fallback tanpa URL).`);

	await seedReports({ pelaporId, pembersihId, petugasId });
	console.log('Selesai.');
}

main()
	.catch((err) => {
		console.error('Seed fixture gagal:', err);
		process.exitCode = 1;
	})
	.finally(() => {
		void client.end();
	});
