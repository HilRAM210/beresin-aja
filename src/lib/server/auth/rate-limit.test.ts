import { describe, expect, it } from 'vitest';
import { hit, reset } from './rate-limit';

describe('rate-limit in-memory', () => {
	it('mengizinkan sampai max lalu memblokir', () => {
		const key = 'test:a';
		for (let i = 0; i < 5; i++) {
			expect(hit(key, 5, 60_000).allowed).toBe(true);
		}
		const blocked = hit(key, 5, 60_000);
		expect(blocked.allowed).toBe(false);
		expect(blocked.retryAfterSec).toBeGreaterThan(0);
		reset(key);
	});

	it('reset memulai hitungan dari awal', () => {
		const key = 'test:b';
		hit(key, 1, 60_000);
		expect(hit(key, 1, 60_000).allowed).toBe(false);
		reset(key);
		expect(hit(key, 1, 60_000).allowed).toBe(true);
		reset(key);
	});

	it('key berbeda tidak saling memengaruhi', () => {
		expect(hit('test:c', 1, 60_000).allowed).toBe(true);
		expect(hit('test:d', 1, 60_000).allowed).toBe(true);
		reset('test:c');
		reset('test:d');
	});
});
