import cron, { type ScheduledTask } from 'node-cron';
import { dev } from '$app/env';
import { cleanupExpiredSessions } from '../auth/session';
import { releaseExpiredClaims } from '../services/reports/claim';
import {
	autoApproveOverdueTriage,
	expireStaleReports,
	expireVoucherCodes,
	markOverdueReports
} from '../services/reports/jobs';
import { evaluateAutoVerifications } from '../services/reports/auto-verify';

export type JobName =
	| 'claim-expiry'
	| 'sla-approve'
	| 'overdue'
	| 'auto-verify'
	| 'expire-reports'
	| 'voucher-expiry'
	| 'cleanup-sessions';

export const JOB_NAMES: JobName[] = [
	'claim-expiry',
	'sla-approve',
	'overdue',
	'auto-verify',
	'expire-reports',
	'voucher-expiry',
	'cleanup-sessions'
];

/** Jalankan satu job secara langsung (dipakai scheduler & endpoint fallback cron). */
export async function runJob(name: JobName, now: Date = new Date()): Promise<Record<string, unknown>> {
	switch (name) {
		case 'claim-expiry':
			return { released: await releaseExpiredClaims(now) };
		case 'sla-approve':
			return { approved: await autoApproveOverdueTriage(now) };
		case 'overdue':
			return { marked: await markOverdueReports(now) };
		case 'auto-verify':
			return { ...(await evaluateAutoVerifications(now)) };
		case 'expire-reports':
			return { expired: await expireStaleReports(now) };
		case 'voucher-expiry':
			return { expired: await expireVoucherCodes(now) };
		case 'cleanup-sessions':
			return { deleted: await cleanupExpiredSessions() };
	}
}

const SCHEDULES: Array<{ job: JobName; pattern: string }> = [
	{ job: 'claim-expiry', pattern: '*/15 * * * *' }, // tiap 15 menit
	{ job: 'sla-approve', pattern: '*/15 * * * *' }, // tiap 15 menit
	{ job: 'overdue', pattern: '0 * * * *' }, // tiap jam (menit 0)
	{ job: 'auto-verify', pattern: '5 * * * *' }, // tiap jam (menit 5, setelah overdue)
	{ job: 'cleanup-sessions', pattern: '30 * * * *' },
	{ job: 'expire-reports', pattern: '15 0 * * *' }, // harian 00:15 WIB
	{ job: 'voucher-expiry', pattern: '20 0 * * *' } // harian 00:20 WIB
];

let tasks: ScheduledTask[] = [];
let shutdownRegistered = false;

export function stopScheduler(): void {
	for (const task of tasks) {
		try {
			void task.stop();
		} catch {
			// abaikan
		}
		try {
			void task.destroy();
		} catch {
			// abaikan
		}
	}
	tasks = [];
}

/**
 * Start scheduler node-cron di proses adapter-node (timezone Asia/Jakarta).
 * - Skip di dev (`npm run dev`) supaya HMR tidak double-schedule; job bisa dipanggil
 *   via endpoint `/api/jobs/[job]?token=CRON_SECRET`.
 * - Task dihentikan saat `sveltekit:shutdown` agar graceful shutdown (Ctrl+C) tetap bersih.
 */
export function startScheduler(): () => void {
	if (dev) return () => {};
	if (tasks.length > 0) return stopScheduler;

	for (const { job, pattern } of SCHEDULES) {
		const task = cron.schedule(
			pattern,
			async () => {
				try {
					const result = await runJob(job);
					console.log(`[job:${job}]`, JSON.stringify(result));
				} catch (err) {
					console.error(`[job:${job}] gagal:`, err);
				}
			},
			{
				timezone: 'Asia/Jakarta',
				name: `beresin-${job}`,
				noOverlap: true,
				unref: true
			}
		);
		tasks.push(task);
	}

	if (!shutdownRegistered) {
		shutdownRegistered = true;
		process.once('sveltekit:shutdown', stopScheduler);
	}
	console.log(`[scheduler] aktif: ${SCHEDULES.map((s) => s.job).join(', ')}`);
	return stopScheduler;
}
