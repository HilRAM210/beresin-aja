import { json } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';
import { JOB_NAMES, runJob, type JobName } from '#lib/server/jobs/scheduler';
import type { RequestHandler } from './$types';

function tokenValid(given: string): boolean {
	if (!CRON_SECRET || !given) return false;
	const a = Buffer.from(given);
	const b = Buffer.from(CRON_SECRET);
	return a.length === b.length && timingSafeEqual(a, b);
}

const handle: RequestHandler = async ({ params, url, request }) => {
	const given = url.searchParams.get('token') ?? request.headers.get('x-cron-secret') ?? '';
	if (!tokenValid(given)) {
		return json({ ok: false, message: 'Token cron tidak valid.' }, { status: 401 });
	}

	const job = String(params.job ?? '');
	try {
		if (job === 'all') {
			const results: Record<string, unknown> = {};
			for (const name of JOB_NAMES) results[name] = await runJob(name);
			return json({ ok: true, job: 'all', results });
		}
		if (!JOB_NAMES.includes(job as JobName)) {
			return json(
				{ ok: false, message: `Job tidak dikenal. Pilihan: ${JOB_NAMES.join(', ')}, all.` },
				{ status: 404 }
			);
		}
		const result = await runJob(job as JobName);
		return json({ ok: true, job, result });
	} catch (err) {
		console.error('[api/jobs]', err);
		return json(
			{ ok: false, message: err instanceof Error ? err.message : 'Job gagal dijalankan.' },
			{ status: 500 }
		);
	}
};

export const POST = handle;
export const GET = handle;
