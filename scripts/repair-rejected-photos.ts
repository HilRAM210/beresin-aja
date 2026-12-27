/**
 * Perbaikan data laporan yang pernah ditolak (`rejected_after`) dengan aturan lama:
 * foto bukti cleaner dari percobaan yang ditolak masih dianggap aktif.
 *
 * Yang dilakukan (idempotent):
 * 1. Tandai `report_photos.voided_at = waktu rejected_after terakhir` untuk foto
 *    `before_cleaner`/`after` yang dibuat sebelum penolakan terakhir dan masih aktif.
 * 2. Reset `reports.bracket_cleaner` bila tidak ada lagi foto before_cleaner aktif.
 * 3. Bila laporan berstatus `cleaned`/`overdue_verification` tetapi bukti aktif tidak
 *    lengkap (before atau after kosong), kembalikan ke `valid` + revoke poin pending
 *    pembersih agar bisa dikerjakan ulang dari nol.
 *
 * Pemakaian:
 *   npm run db:repair:rejected              # dry-run (default, tidak mengubah data)
 *   npm run db:repair:rejected -- --apply   # eksekusi
 */
import postgres from 'postgres';

const url = process.env.DATABASE_URL;
if (!url) {
	console.error('DATABASE_URL belum di-set. Isi .env lalu jalankan ulang.');
	process.exit(1);
}

const APPLY = process.argv.includes('--apply');
const client = postgres(url, { max: 1, prepare: false, onnotice: () => {} });

interface RejectedReport {
	id: number;
	status: string;
	bracket_cleaner: string | null;
	last_rejected_at: Date;
}

interface PhotoRow {
	id: number;
	stage: string;
	created_at: Date;
	voided_at: Date | null;
}

async function main(): Promise<void> {
	const reports = await client<RejectedReport[]>`
		select r.id, r.status, r.bracket_cleaner, max(v.created_at) as last_rejected_at
		from reports r
		join verifications v on v.report_id = r.id and v.result = 'rejected_after'
		where r.status in ('reported', 'valid', 'claimed', 'cleaned', 'overdue_verification')
		group by r.id, r.status, r.bracket_cleaner
		order by r.id
	`;

	console.log(`== Repair foto percobaan ditolak (${APPLY ? 'APPLY' : 'DRY-RUN'}) ==`);
	console.log(`Laporan dengan riwayat rejected_after (status aktif): ${reports.length}`);

	let touchedReports = 0;
	let totalPhotos = 0;
	let totalBrackets = 0;
	let totalReverted = 0;

	for (const report of reports) {
		const photos = await client<PhotoRow[]>`
			select id, stage, created_at, voided_at
			from report_photos
			where report_id = ${report.id} and stage in ('before_cleaner', 'after')
			order by id
		`;
		const voidIds = photos
			.filter((p) => !p.voided_at && new Date(p.created_at).getTime() < new Date(report.last_rejected_at).getTime())
			.map((p) => p.id);
		const active = photos.filter((p) => !p.voided_at && !voidIds.includes(p.id));
		const activeBefore = active.filter((p) => p.stage === 'before_cleaner').length;
		const activeAfter = active.filter((p) => p.stage === 'after').length;

		const willClearBracket = activeBefore === 0 && report.bracket_cleaner != null;
		const willRevert =
			(report.status === 'cleaned' || report.status === 'overdue_verification') &&
			(activeBefore === 0 || activeAfter === 0);

		if (voidIds.length === 0 && !willClearBracket && !willRevert) continue;

		touchedReports++;
		totalPhotos += voidIds.length;
		if (willClearBracket) totalBrackets++;
		if (willRevert) totalReverted++;

		console.log(
			`- Laporan #${report.id} (${report.status}): arsipkan ${voidIds.length} foto` +
				`${willClearBracket ? ', reset bracket_cleaner' : ''}` +
				`${willRevert ? ', kembalikan ke valid + revoke poin pending pembersih' : ''}` +
				` [aktif sebelum=${activeBefore}, sesudah=${activeAfter}]`
		);

		if (!APPLY) continue;

		await client.begin(async (tx) => {
			const before = {
				status: report.status,
				bracketCleaner: report.bracket_cleaner,
				voidedPhotoIds: voidIds
			};
			const after = {
				status: willRevert ? 'valid' : report.status,
				bracketCleaner: willRevert || willClearBracket ? null : report.bracket_cleaner,
				voidedPhotoCount: voidIds.length,
				activeBefore,
				activeAfter
			};

			if (voidIds.length > 0) {
				await tx`
					update report_photos
					set voided_at = ${report.last_rejected_at}
					where id in ${tx(voidIds)} and voided_at is null
				`;
			}
			if (willRevert) {
				await tx`
					update reports
					set status = 'valid',
						claimed_by = null,
						claimed_at = null,
						claimed_expires_at = null,
						cleaned_at = null,
						overdue_at = null,
						verification_due_at = null,
						bracket_final = null,
						bracket_cleaner = null,
						verified_by = null,
						verified_at = null,
						updated_at = now()
					where id = ${report.id}
				`;
				await tx`
					update point_ledger
					set state = 'revoked', resolved_at = now()
					where report_id = ${report.id} and role = 'cleaner' and state = 'pending'
				`;
			} else if (willClearBracket) {
				await tx`
					update reports
					set bracket_cleaner = null, updated_at = now()
					where id = ${report.id}
				`;
			}

			await tx`
				insert into audit_log (actor_id, action, entity, entity_id, before, after)
				values (
					null,
					'REPAIR_REJECTED_PHOTOS',
					'report',
					${String(report.id)},
					${client.json(before)},
					${client.json(after)}
				)
			`;
		});
	}

	console.log(
		`Selesai: ${touchedReports} laporan terdampak, ${totalPhotos} foto diarsipkan, ` +
			`${totalBrackets} bracket dibersihkan, ${totalReverted} laporan dikembalikan ke valid.`
	);
	if (!APPLY && touchedReports > 0) {
		console.log('Mode dry-run — jalankan ulang dengan `npm run db:repair:rejected -- --apply` untuk menerapkan.');
	}
}

async function run(): Promise<void> {
	try {
		await main();
	} catch (err) {
		console.error('Repair gagal:', err instanceof Error ? err.message : err);
		process.exitCode = 1;
	} finally {
		await client.end();
	}
}

void run();
