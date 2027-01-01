import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards';
import { getConfig } from '#lib/server/services/config';
import { isAllowedReportArea, isInBanten } from '#lib/server/services/geo/banten';
import type { RequestHandler } from './$types';

/** Cek wilayah yang diizinkan untuk pin peta pada form lapor — live feedback. */
export const GET: RequestHandler = async ({ url }) => {
	requireUser();
	const lat = Number(url.searchParams.get('lat'));
	const lng = Number(url.searchParams.get('lng'));
	if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
		return json({ inArea: false, inBanten: false }, { status: 400 });
	}
	const inBanten = isInBanten(lat, lng);
	const [allowBanten, allowOutsideBanten] = await Promise.all([
		getConfig('report_area_banten_enabled'),
		getConfig('report_area_outside_banten_enabled')
	]);
	return json({
		inArea: isAllowedReportArea(lat, lng, { allowBanten, allowOutsideBanten }),
		inBanten
	});
};
