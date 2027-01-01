import { DomainError } from '../../errors';
import { getConfig } from '../config';
import { isAllowedReportArea, isInBanten, outOfAreaMessage } from './banten';

/**
 * Guard create laporan: baca konfigurasi admin (`report_area_*_enabled`)
 * lalu lempar DomainError bila titik laporan di wilayah yang tidak diizinkan.
 * Dipisah dari `banten.ts` (murni, tanpa DB) agar test polygon tetap ringan.
 */
export async function assertReportAreaAllowed(lat: number, lng: number): Promise<void> {
	const [allowBanten, allowOutsideBanten] = await Promise.all([
		getConfig('report_area_banten_enabled'),
		getConfig('report_area_outside_banten_enabled')
	]);
	if (isAllowedReportArea(lat, lng, { allowBanten, allowOutsideBanten })) return;
	throw new DomainError('out_of_area', outOfAreaMessage(isInBanten(lat, lng)), 422);
}
