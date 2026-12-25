import { redirect } from '@sveltejs/kit';
import { and, desc, eq, ilike, or } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { reports, users } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import type { ReportStatus } from '#lib/server/services/reports/state';
import type { PageServerLoad } from './$types';

const STATUS: ReportStatus[] = ['reported','valid','claimed','cleaned','overdue_verification','verified_clean','rejected_after','invalid','expired'];

export const load: PageServerLoad = async ({ url }) => {
	requireRole('admin');

	// Kompatibilitas URL lama: /admin/laporan?id=N → halaman detail.
	const idParam = url.searchParams.get('id');
	if (idParam && /^\d+$/.test(idParam)) {
		redirect(303, '/admin/laporan/' + idParam);
	}

	const q = url.searchParams.get('q')?.trim() ?? '';
	const status = url.searchParams.get('status')?.trim() ?? '';
	const flag = url.searchParams.get('flag')?.trim() ?? '';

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

	return { rows, filters: { q, status, flag }, statuses: STATUS };
};
