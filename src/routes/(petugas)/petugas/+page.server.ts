import { requireRole } from '#lib/server/auth/guards';
import {
	getPetugasStats,
	listMapReports,
	listMyTasks,
	listTriageQueue,
	listVerificationQueue
} from '#lib/server/services/reports/queries';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const actor = requireRole('petugas');
	const [stats, triageQueue, verificationQueue, myTasks, mapReports] = await Promise.all([
		getPetugasStats(actor.id),
		listTriageQueue(),
		listVerificationQueue(),
		listMyTasks(actor.id),
		listMapReports()
	]);

	type PriorityItem = {
		id: number;
		title: string;
		label: string;
		sub: string;
		href: string;
		urgent: boolean;
		tone: 'rose' | 'amber' | 'orange';
	};

	const priority: PriorityItem[] = [];
	for (const v of verificationQueue.filter((x) => x.isOverdueStatus)) {
		priority.push({
			id: v.id,
			title: v.title,
			label: `Overdue verifikasi · ${v.overdueHours} jam`,
			sub: `Pembersih: ${v.cleanerName ?? '-'}`,
			href: `/petugas/verifikasi?id=${v.id}`,
			urgent: true,
			tone: 'rose'
		});
	}
	for (const t of triageQueue.filter((x) => x.slaOverdue)) {
		priority.push({
			id: t.id,
			title: t.title,
			label: 'Lewat SLA triage',
			sub: `Pelapor: ${t.reporterName}`,
			href: `/petugas/triage?id=${t.id}`,
			urgent: true,
			tone: 'amber'
		});
	}
	for (const v of verificationQueue.filter((x) => !x.isOverdueStatus && x.escalated)) {
		priority.push({
			id: v.id,
			title: v.title,
			label: 'Menunggu verifikasi (lewat deadline)',
			sub: `Pembersih: ${v.cleanerName ?? '-'}`,
			href: `/petugas/verifikasi?id=${v.id}`,
			urgent: false,
			tone: 'orange'
		});
	}

	const pins = mapReports.map((r) => ({
		id: r.id,
		lat: r.lat,
		lng: r.lng,
		title: `#${r.id} ${r.title}`,
		status: r.status as string
	}));

	return {
		user: actor,
		stats,
		triageNewest: triageQueue.slice(0, 5),
		verificationLatest: verificationQueue.slice(0, 3),
		myTasks: myTasks.slice(0, 4),
		priority: priority.slice(0, 8),
		pins
	};
};
