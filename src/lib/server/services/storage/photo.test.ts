import { describe, expect, it, vi } from 'vitest';

vi.mock('./r2', () => ({
	presignGet: vi.fn(async (key: string) => `https://signed.example/${key}`)
}));

import { signPhotoUrl, signReportPhotos } from './photo';

describe('foto privat & takedown', () => {
	const photos = [
		{ r2Key: 'reports/1/before_a.jpg', isHidden: false },
		{ r2Key: 'reports/1/before_b.jpg', isHidden: true },
		{ r2Key: 'reports/1/after_a.jpg' }
	];

	it('menyembunyikan foto isHidden dari tampilan default', async () => {
		const signed = await signReportPhotos(photos);
		expect(signed.map((p) => p.r2Key)).toEqual([
			'reports/1/before_a.jpg',
			'reports/1/after_a.jpg'
		]);
		expect(signed.every((p) => p.url?.startsWith('https://signed.example/'))).toBe(true);
	});

	it('admin bisa meminta foto tersembunyi (includeHidden)', async () => {
		const signed = await signReportPhotos(photos, { includeHidden: true });
		expect(signed).toHaveLength(3);
		expect(signed[1].url).toBe('https://signed.example/reports/1/before_b.jpg');
	});

	it('key kosong tidak menghasilkan URL', async () => {
		expect(await signPhotoUrl(null)).toBeNull();
		expect(await signPhotoUrl(undefined)).toBeNull();
	});
});
