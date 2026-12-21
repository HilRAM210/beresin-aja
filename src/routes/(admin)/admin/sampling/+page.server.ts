import { fail } from '@sveltejs/kit';
import { and, desc, eq, isNull, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { autoVerifyAudits, pointLedger, reportPhotos, reports, users, verifications } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { writeAudit } from '#lib/server/services/audit';
import { getConfig } from '#lib/server/services/config';
import { resolveRemainingForSampling } from '#lib/server/services/points/ledger';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) { return String(v ?? '').trim(); }

export const load: PageServerLoad = async () => {
	requireRole('admin');

	const queue = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			cleanedAt: reports.cleanedAt,
			verifiedAt: reports.verifiedAt,
			bracketFinal: reports.bracketFinal,
			autoVerified: reports.autoVerified,
			claimedBy: reports.claimedBy,
			reporterId: reports.reporterId,
			cleanerName: users.name,
			cleanerReputation: users.reputation
		})
		.from(reports)
		.leftJoin(autoVerifyAudits, eq(autoVerifyAudits.reportId, reports.id))
		.leftJoin(users, eq(reports.claimedBy, users.id))
		.where(and(eq(reports.autoVerified, true), isNull(autoVerifyAudits.id)))
		.orderBy(desc(reports.verifiedAt), desc(reports.createdAt))
		.limit(100);

	// fetch photos and ledger for queued reports
	const ids = queue.map((r) => r.id);
	const photos = ids.length ? await db.select().from(reportPhotos).where(sql`${reportPhotos.reportId} in ${ids}`) : [];
	const ledgers = ids.length ? await db.select().from(pointLedger).where(and(sql`${pointLedger.reportId} in ${ids}`, eq(pointLedger.role, 'cleaner'))) : [];

	const photosByReport = new Map<number, typeof photos>();
	for (const p of photos) {
		const arr = photosByReport.get(p.reportId) ?? [];
		arr.push(p);
		photosByReport.set(p.reportId, arr);
	}
	const ledgerByReport = new Map<number, typeof ledgers>();
	for (const l of ledgers) {
		const arr = ledgerByReport.get(l.reportId!) ?? [];
		arr.push(l);
		ledgerByReport.set(l.reportId!, arr);
	}

	const [totalAuto] = await db.select({ total: sql<number>`count(*)` }).from(reports).where(eq(reports.autoVerified, true));
	const [totalSampled] = await db.select({ total: sql<number>`count(*)` }).from(autoVerifyAudits);
	const [manipulated] = await db.select({ total: sql<number>`count(*)` }).from(autoVerifyAudits).where(eq(autoVerifyAudits.decision, 'manipulated'));

	const ratio = await getConfig('auto_verify_point_ratio');

	return {
		queue: queue.map((r) => ({
			...r,
			photos: photosByReport.get(r.id) ?? [],
			cleanerLedger: ledgerByReport.get(r.id) ?? []
		})),
		stats: {
			totalAuto: Number(totalAuto?.total ?? 0),
			totalSampled: Number(totalSampled?.total ?? 0),
			manipulated: Number(manipulated?.total ?? 0),
			autoVerifyPointRatio: ratio
		}
	};
};

export const actions: Actions = {
	decide: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const decision = clean(form.get('decision')) as 'approved' | 'manipulated';
		const note = clean(form.get('note'));
		if (!reportId || !['approved', 'manipulated'].includes(decision)) {
			return fail(400, { message: 'Keputusan tidak valid.' });
		}
		if (decision === 'manipulated' && !note) {
			return fail(400, { message: 'Catatan wajib diisi untuk keputusan manipulasi.' });
		}

		const [report] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!report) return fail(404, { message: 'Laporan tidak ditemukan.' });
		if (!report.autoVerified) return fail(400, { message: 'Laporan ini bukan auto-verified.' });
		const [existing] = await db.select({ id: autoVerifyAudits.id }).from(autoVerifyAudits).where(eq(autoVerifyAudits.reportId, reportId)).limit(1);
		if (existing) return fail(400, { message: 'Laporan ini sudah disampling.' });

		const deltaRejected = await getConfig('reputation_delta_rejected_after');

		await db.transaction(async (tx) => {
			// lock-ish by unique constraint on auto_verify_audits.report_id
			await tx.insert(autoVerifyAudits).values({
				reportId,
				adminId: actor.id,
				decision,
				note: note || null
			});

			if (decision === 'approved') {
				await resolveRemainingForSampling(tx, reportId, 'approved');
			} else {
				await resolveRemainingForSampling(tx, reportId, 'manipulated');
				// penalize cleaner reputation and flag via audit/note; report marked for review by audit trail
				if (report.claimedBy) {
					const [cleaner] = await tx.select().from(users).where(eq(users.id, report.claimedBy)).limit(1);
					if (cleaner) {
						const nextRep = Math.max(0, Math.min(100, cleaner.reputation + Number(deltaRejected)));
						await tx.update(users).set({ reputation: nextRep, updatedAt: new Date() }).where(eq(users.id, cleaner.id));
						await writeAudit(tx, {
							actorId: actor.id,
							action: 'UPDATE_REPUTATION',
							entity: 'user',
							entityId: String(cleaner.id),
							before: { reputation: cleaner.reputation, source: 'sampling_manipulation', reportId },
							after: { reputation: nextRep, delta: Number(deltaRejected), reason: note || 'Manipulasi auto-verify' }
						});
					}
				}
			}

			await writeAudit(tx, {
				actorId: actor.id,
				action: 'SAMPLING_DECISION',
				entity: 'report',
				entityId: String(reportId),
				before: { autoVerified: report.autoVerified, status: report.status },
				after: { decision, note: note || null }
			});
		});

		return { ok: true, message: decision === 'approved' ? 'Sampling disetujui. Sisa poin pending dicairkan.' : 'Sampling ditandai manipulasi. Sisa poin dibatalkan dan reputasi pembersih disesuaikan.' };
	}
};
