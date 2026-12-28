import { desc, eq, or } from 'drizzle-orm';
import { requireUserArea } from '#lib/server/auth/guards';
import { db } from '#lib/server/db/index';
import { reports } from '#lib/server/db/schema';
import type { PageServerLoad } from './$types';

/**
 * Feed notifikasi read-only (01-role-user.md: layar Notifikasi prototype tidak masuk MVP;
 * tombol lonceng menampilkan feed sederhana tanpa push). Diturunkan dari laporan yang
 * melibatkan user (pelapor / pembersih / verifikator), urut perubahan terbaru.
 */
export const load: PageServerLoad = async () => {
	const user = requireUserArea();
	const rows = await db
		.select({
			id: reports.id,
			title: reports.title,
			status: reports.status,
			updatedAt: reports.updatedAt,
			claimedBy: reports.claimedBy,
			reporterId: reports.reporterId,
			verifiedBy: reports.verifiedBy,
			autoVerified: reports.autoVerified
		})
		.from(reports)
		.where(
			or(
				eq(reports.reporterId, user.id),
				eq(reports.claimedBy, user.id),
				eq(reports.verifiedBy, user.id)
			)
		)
		.orderBy(desc(reports.updatedAt))
		.limit(40);

	type Tone = 'brand' | 'amber' | 'sky' | 'rose' | 'violet';
	const items: Array<{
		id: string;
		title: string;
		body: string;
		at: Date;
		tone: Tone;
		href: string;
	}> = [];

	for (const r of rows) {
		const isReporter = r.reporterId === user.id;
		const isCleaner = r.claimedBy === user.id;
		const isVerifier = r.verifiedBy === user.id;
		const href = `/laporan/${r.id}`;

		if (isReporter) {
			if (r.status === 'verified_clean')
				items.push({ id: `rep-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} selesai`, body: `"${r.title}" sudah dinyatakan bersih. Poin pelapor sudah masuk.${r.autoVerified ? ' Verifikasi dilakukan otomatis.' : ''}`, at: r.updatedAt, tone: 'brand', href });
			else if (r.status === 'invalid')
				items.push({ id: `rep-invalid-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} ditolak`, body: `"${r.title}" ditandai tidak sah. Poin dibatalkan dan reputasi berkurang.`, at: r.updatedAt, tone: 'rose', href });
			else if (r.status === 'valid')
				items.push({ id: `rep-valid-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} diterima`, body: `"${r.title}" sudah lolos pemeriksaan awal dan siap diklaim pembersih. Poin masih menunggu.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'claimed')
				items.push({ id: `rep-claimed-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} sedang dibersihkan`, body: `"${r.title}" sudah diklaim pembersih.`, at: r.updatedAt, tone: 'violet', href });
			else if (r.status === 'cleaned' || r.status === 'overdue_verification')
				items.push({ id: `rep-cleaned-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} menunggu verifikasi`, body: `"${r.title}" bukti kebersihannya sudah diunggah.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'reported')
				items.push({ id: `rep-reported-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} terkirim`, body: `"${r.title}" menunggu pemeriksaan petugas.`, at: r.updatedAt, tone: 'sky', href });
		}
		if (isCleaner) {
			if (r.status === 'verified_clean')
				items.push({ id: `cln-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Poin pembersih laporan #${r.id} masuk`, body: `"${r.title}" dinyatakan bersih.${r.autoVerified ? ' Sebagian poin menunggu pemeriksaan admin.' : ''}`, at: r.updatedAt, tone: 'brand', href });
			else if (r.status === 'cleaned')
				items.push({ id: `cln-cleaned-${r.id}-${r.updatedAt.getTime()}`, title: `Bukti laporan #${r.id} terunggah`, body: `"${r.title}" menunggu verifikasi. Poin pembersih masih menunggu.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'overdue_verification')
				items.push({ id: `cln-overdue-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} lewat tenggat verifikasi`, body: `"${r.title}" masuk antrean prioritas petugas. Poinmu tetap aman.`, at: r.updatedAt, tone: 'rose', href });
			else if (r.status === 'claimed')
				items.push({ id: `cln-claimed-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} jadi tanggung jawabmu`, body: `"${r.title}" unggah foto sebelum dan sesudah di lokasi.`, at: r.updatedAt, tone: 'violet', href });
			else if (r.status === 'valid')
				items.push({ id: `cln-rejected-${r.id}-${r.updatedAt.getTime()}`, title: `Bukti laporan #${r.id} ditolak`, body: `"${r.title}" kembali terbuka untuk dibersihkan.`, at: r.updatedAt, tone: 'rose', href });
		}
		if (isVerifier && r.status === 'verified_clean')
			items.push({ id: `ver-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Poin verifikator laporan #${r.id} masuk`, body: `"${r.title}" selesai diverifikasi. Terima kasih.`, at: r.updatedAt, tone: 'sky', href });
	}

	items.sort((a, b) => b.at.getTime() - a.at.getTime());
	return { user, items: items.slice(0, 30) };
};
