import { fail } from '@sveltejs/kit';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { pointLedger, reportPhotos, reports, users, verifications } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { writeAudit } from '#lib/server/services/audit';
import { statusLabel } from '#lib/labels';
import type { ReportStatus } from '#lib/server/services/reports/state';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) {
	return String(v ?? '').trim();
}

const STATUS: ReportStatus[] = ['reported','valid','claimed','cleaned','overdue_verification','verified_clean','rejected_after','invalid','expired'];

export const load: PageServerLoad = async ({ url }) => {
	requireRole('admin');
	const q = url.searchParams.get('q')?.trim() ?? '';
	const status = url.searchParams.get('status')?.trim() ?? '';
	const flag = url.searchParams.get('flag')?.trim() ?? '';
	const detailId = Number(url.searchParams.get('id'));

	const where = [] as any[];
	if (q) where.push(or(ilike(reports.title, `%${q}%`), ilike(reports.placeLabel, `%${q}%`), ilike(users.name, `%${q}%`)));
	if (status && (STATUS as string[]).includes(status)) where.push(eq(reports.status, status as any));
	if (flag === 'auto') where.push(eq(reports.autoVerified, true));
	if (flag === 'manual') where.push(eq(reports.needsManualBracket, true));

	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			placeLabel: reports.placeLabel,
			createdAt: reports.createdAt,
			autoVerified: reports.autoVerified,
			needsManualBracket: reports.needsManualBracket,
			reporterId: reports.reporterId,
			reporterName: users.name,
			duplicateOfId: reports.duplicateOfId,
			relatedReportId: reports.relatedReportId,
			relationType: reports.relationType
		})
		.from(reports)
		.innerJoin(users, eq(reports.reporterId, users.id))
		.where(where.length ? and(...where) : undefined)
		.orderBy(desc(reports.createdAt))
		.limit(150);

	let detail: any = null;
	if (detailId) {
		const [r] = await db.select({
			report: reports,
			reporterName: users.name,
			reporterEmail: users.email
		}).from(reports).innerJoin(users, eq(reports.reporterId, users.id)).where(eq(reports.id, detailId)).limit(1);
		if (r) {
			const photos = await db.select().from(reportPhotos).where(eq(reportPhotos.reportId, detailId)).orderBy(desc(reportPhotos.createdAt));
			const reportVerifications = await db.select({
				id: verifications.id, result: verifications.result, bracketFinal: verifications.bracketFinal,
				autoVerified: verifications.autoVerified, note: verifications.note, createdAt: verifications.createdAt,
				verifierName: users.name
			}).from(verifications).innerJoin(users, eq(verifications.verifierId, users.id)).where(eq(verifications.reportId, detailId)).orderBy(desc(verifications.createdAt));
			const ledger = await db.select({ id: pointLedger.id, userId: pointLedger.userId, role: pointLedger.role, points: pointLedger.points, state: pointLedger.state, reason: pointLedger.reason, createdAt: pointLedger.createdAt, userName: users.name })
				.from(pointLedger).innerJoin(users, eq(pointLedger.userId, users.id)).where(eq(pointLedger.reportId, detailId)).orderBy(desc(pointLedger.createdAt));
			detail = { ...r, photos, verifications: reportVerifications, ledger };
		}
	}

	return { rows, detail, filters: { q, status, flag }, statuses: STATUS };
};

function canOverride(from: ReportStatus, to: ReportStatus): boolean {
	if (from === to) return true;
	// admin override: allow controlled moves; still use state guard where direct transition exists, else allow with audit for operational fix
	const direct: Record<string, ReportStatus[]> = {
		reported: ['valid','invalid','expired'],
		valid: ['claimed','expired','invalid','reported'],
		claimed: ['valid','cleaned','expired'],
		cleaned: ['overdue_verification','verified_clean','valid'],
		overdue_verification: ['verified_clean','valid','cleaned'],
		verified_clean: ['valid'],
		rejected_after: ['valid','invalid'],
		invalid: ['reported','valid'],
		expired: ['reported','valid']
	};
	return (direct[from] ?? []).includes(to);
}

export const actions: Actions = {
	overrideStatus: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const nextStatus = clean(form.get('status')) as ReportStatus;
		const reason = clean(form.get('reason'));
		if (!reportId || !STATUS.includes(nextStatus) || !reason) return fail(400, { message: 'Status tujuan dan alasan wajib diisi.' });

		const [before] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!before) return fail(404, { message: 'Laporan tidak ditemukan.' });
		if (!canOverride(before.status as ReportStatus, nextStatus)) {
			return fail(400, {
				message: `Perubahan status dari ${statusLabel(before.status)} ke ${statusLabel(nextStatus)} tidak diizinkan.`
			});
		}

		await db.transaction(async (tx) => {
			// apply side effects for key transitions
			const patch: any = { status: nextStatus, updatedAt: new Date() };
			if (nextStatus === 'valid' && before.status === 'claimed') {
				patch.claimedBy = null; patch.claimedAt = null; patch.claimedExpiresAt = null;
			}
			if (nextStatus === 'verified_clean') {
				patch.verifiedAt = before.verifiedAt ?? new Date();
			}
			if (nextStatus === 'invalid') {
				// revoke pending reporter points
				await tx.update(pointLedger).set({ state: 'revoked', resolvedAt: new Date() })
					.where(and(eq(pointLedger.reportId, reportId), eq(pointLedger.state, 'pending'), eq(pointLedger.role, 'reporter')));
			}
			await tx.update(reports).set(patch).where(eq(reports.id, reportId));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_STATUS',
				entity: 'report',
				entityId: String(reportId),
				before: { status: before.status, claimedBy: before.claimedBy, autoVerified: before.autoVerified },
				after: { status: nextStatus, reason }
			});
		});
		return { ok: true, message: 'Status laporan diperbarui.' };
	},

	overrideRelation: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const reportId = Number(form.get('reportId'));
		const relationType = clean(form.get('relationType'));
		const relatedReportId = form.get('relatedReportId') ? Number(form.get('relatedReportId')) : null;
		const reason = clean(form.get('reason'));
		if (!reportId || !reason) return fail(400, { message: 'Laporan dan alasan wajib diisi.' });
		if (relationType && !['duplicate', 'recurrence'].includes(relationType)) return fail(400, { message: 'Jenis relasi tidak dikenal.' });
		if (relationType === 'duplicate' && !relatedReportId) return fail(400, { message: 'Nomor laporan utama wajib diisi.' });
		if (relatedReportId === reportId) return fail(400, { message: 'Laporan terkait tidak boleh laporan yang sama.' });

		const [before] = await db.select().from(reports).where(eq(reports.id, reportId)).limit(1);
		if (!before) return fail(404, { message: 'Laporan tidak ditemukan.' });

		await db.transaction(async (tx) => {
			const nextRelation = relationType || null;
			const nextRelated = relatedReportId || null;
			await tx.update(reports).set({
				relationType: nextRelation as any,
				relatedReportId: nextRelated,
				duplicateOfId: nextRelation === 'duplicate' ? nextRelated : null,
				updatedAt: new Date()
			}).where(eq(reports.id, reportId));

			// consequence: duplicate non-utama -> revoke reporter pending points
			if (nextRelation === 'duplicate' && nextRelated) {
				await tx.update(pointLedger).set({ state: 'revoked', resolvedAt: new Date() })
					.where(and(eq(pointLedger.reportId, reportId), eq(pointLedger.role, 'reporter'), eq(pointLedger.state, 'pending')));
			}

			await writeAudit(tx, {
				actorId: actor.id,
				action: 'OVERRIDE_RELATION',
				entity: 'report',
				entityId: String(reportId),
				before: { relationType: before.relationType, relatedReportId: before.relatedReportId, duplicateOfId: before.duplicateOfId },
				after: { relationType: nextRelation, relatedReportId: nextRelated, reason }
			});
		});
		return { ok: true, message: 'Relasi laporan diperbarui.' };
	},

	takedownPhoto: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const photoId = Number(form.get('photoId'));
		const reportId = Number(form.get('reportId'));
		const reason = clean(form.get('reason'));
		if (!photoId || !reportId || !reason) return fail(400, { message: 'Foto dan alasan wajib diisi.' });
		const [photo] = await db.select().from(reportPhotos).where(and(eq(reportPhotos.id, photoId), eq(reportPhotos.reportId, reportId))).limit(1);
		if (!photo) return fail(404, { message: 'Foto tidak ditemukan.' });
		await db.transaction(async (tx) => {
			await tx.update(reportPhotos).set({ isHidden: !photo.isHidden }).where(eq(reportPhotos.id, photoId));
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'TAKEDOWN_PHOTO',
				entity: 'report_photo',
				entityId: String(photoId),
				before: { isHidden: photo.isHidden, reportId: photo.reportId, r2Key: photo.r2Key },
				after: { isHidden: !photo.isHidden, reportId: photo.reportId, reason }
			});
		});
		return { ok: true, message: photo.isHidden ? 'Foto ditampilkan kembali.' : 'Foto disembunyikan.' };
	}
};
