import { presignGet } from './r2';

/**
 * Helper URL foto untuk bucket R2 privat (P1 di docs/my-plans/00-plan-petugas.md).
 * Presign best-effort: bila R2 belum siap, kembalikan null supaya halaman tidak 500.
 */
export async function signPhotoUrl(
	r2Key: string | null | undefined,
	expiresSec = 3600
): Promise<string | null> {
	if (!r2Key) return null;
	try {
		return await presignGet(r2Key, expiresSec);
	} catch {
		return null;
	}
}

export type SignablePhoto = { r2Key: string; isHidden?: boolean | null };

/**
 * Tandai URL presigned untuk daftar foto. Default: foto `isHidden` (takedown) disembunyikan.
 */
export async function signReportPhotos<T extends SignablePhoto>(
	photos: T[],
	opts: { includeHidden?: boolean } = {}
): Promise<Array<T & { url: string | null }>> {
	const visible = opts.includeHidden ? photos : photos.filter((p) => !p.isHidden);
	return Promise.all(
		visible.map(async (p) => ({
			...p,
			url: await signPhotoUrl(p.r2Key)
		}))
	);
}
