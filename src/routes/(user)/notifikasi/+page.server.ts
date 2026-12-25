import { desc, eq, or } from 'drizzle-orm';
import { requireUser } from '#lib/server/auth/guards';
import { db } from '#lib/server/db/index';
import { reports } from '#lib/server/db/schema';
import type { PageServerLoad } from './$types';

/**
 * Feed notifikasi read-only (01-role-user.md: layar Notifikasi prototype tidak masuk MVP;
 * tombol lonceng menampilkan feed sederhana tanpa push). Diturunkan dari laporan yang
 * melibatkan user (pelapor / pembersih / verifikator), urut perubahan terbaru.
 */
export const load: PageServerLoad = async () => {
	const user = requireUser();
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
				items.push({ id: `rep-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} terverifikasi bersih`, body: `"${r.title}" — poin pelapor cair${r.autoVerified ? ' (auto-verify)' : ''}.`, at: r.updatedAt, tone: 'brand', href });
			else if (r.status === 'invalid')
				items.push({ id: `rep-invalid-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} ditandai tidak valid`, body: `"${r.title}" — poin pelapor dibatalkan, reputasi turun.`, at: r.updatedAt, tone: 'rose', href });
			else if (r.status === 'valid')
				items.push({ id: `rep-valid-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} divalidasi petugas`, body: `"${r.title}" — menunggu pembersih. Poin masih pending.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'claimed')
				items.push({ id: `rep-claimed-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} sedang dibersihkan`, body: `"${r.title}" — sudah di-claim pembersih.`, at: r.updatedAt, tone: 'violet', href });
			else if (r.status === 'cleaned' || r.status === 'overdue_verification')
				items.push({ id: `rep-cleaned-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} menunggu verifikasi`, body: `"${r.title}" — foto after sudah diunggah.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'reported')
				items.push({ id: `rep-reported-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} terkirim`, body: `"${r.title}" — menunggu triage petugas.`, at: r.updatedAt, tone: 'sky', href });
		}
		if (isCleaner) {
			if (r.status === 'verified_clean')
				items.push({ id: `cln-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Poin pembersih laporan #${r.id} cair`, body: `"${r.title}" — ${r.autoVerified ? 'verifikasi otomatis (sebagian menunggu audit admin)' : 'terverifikasi bersih'}.`, at: r.updatedAt, tone: 'brand', href });
			else if (r.status === 'cleaned')
				items.push({ id: `cln-cleaned-${r.id}-${r.updatedAt.getTime()}`, title: `Foto after laporan #${r.id} terunggah`, body: `"${r.title}" — menunggu verifikasi. Poin pembersih masih pending.`, at: r.updatedAt, tone: 'amber', href });
			else if (r.status === 'overdue_verification')
				items.push({ id: `cln-overdue-${r.id}-${r.updatedAt.getTime()}`, title: `Laporan #${r.id} overdue verifikasi`, body: `"${r.title}" — masuk antrian prioritas petugas; poinmu tetap aman.`, at: r.updatedAt, tone: 'rose', href });
			else if (r.status === 'claimed')
				items.push({ id: `cln-claimed-${r.id}-${r.updatedAt.getTime()}`, title: `Kamu memegang claim laporan #${r.id}`, body: `"${r.title}" — unggah foto before pembersih lalu after di lokasi.`, at: r.updatedAt, tone: 'violet', href });
			else if (r.status === 'valid')
				items.push({ id: `cln-rejected-${r.id}-${r.updatedAt.getTime()}`, title: `Bukti after laporan #${r.id} ditolak`, body: `"${r.title}" — kembali terbuka untuk diklaim ulang.`, at: r.updatedAt, tone: 'rose', href });
		}
		if (isVerifier && r.status === 'verified_clean')
			items.push({ id: `ver-clean-${r.id}-${r.updatedAt.getTime()}`, title: `Poin verifikator laporan #${r.id} cair`, body: `"${r.title}" — terima kasih sudah memverifikasi.`, at: r.updatedAt, tone: 'sky', href });
	}

	items.sort((a, b) => b.at.getTime() - a.at.getTime());
	return { user, items: items.slice(0, 30) };
};
