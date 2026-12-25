import { json } from '@sveltejs/kit';
import { requireUser } from '#lib/server/auth/guards';
import { isInBanten } from '#lib/server/services/geo/banten';
import type { RequestHandler } from './$types';

/** Cek wilayah operasional (Banten) untuk pin peta pada form lapor — live feedback. */
export const GET: RequestHandler = async ({ url }) => {
	requireUser();
	const lat = Number(url.searchParams.get('lat'));
	const lng = Number(url.searchParams.get('lng'));
	if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
		return json({ inArea: false }, { status: 400 });
	}
	return json({ inArea: isInBanten(lat, lng) });
};
