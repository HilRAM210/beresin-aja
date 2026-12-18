import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password';

describe('password Argon2id', () => {
	it('hash → verify sukses untuk password yang sama', async () => {
		const hash = await hashPassword('rahasia123');
		expect(hash).not.toContain('rahasia123');
		expect(await verifyPassword(hash, 'rahasia123')).toBe(true);
	});

	it('verify gagal untuk password berbeda', async () => {
		const hash = await hashPassword('rahasia123');
		expect(await verifyPassword(hash, 'salah')).toBe(false);
	});

	it('hash berbeda untuk password yang sama (salt acak)', async () => {
		const a = await hashPassword('rahasia123');
		const b = await hashPassword('rahasia123');
		expect(a).not.toBe(b);
	});
});
