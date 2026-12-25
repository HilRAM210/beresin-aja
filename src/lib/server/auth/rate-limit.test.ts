import { describe, expect, it } from 'vitest';
import { actionLimitMessage, hit, limitAction, reset } from './rate-limit';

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

describe('limitAction (guard form action)', () => {
	it('membatasi per scope + aktor', () => {
		const id = 900001;
		expect(limitAction('uji-a', id, 2, 60_000).allowed).toBe(true);
		expect(limitAction('uji-a', id, 2, 60_000).allowed).toBe(true);
		const blocked = limitAction('uji-a', id, 2, 60_000);
		expect(blocked.allowed).toBe(false);
		expect(blocked.retryAfterSec).toBeGreaterThan(0);
		// scope lain untuk aktor yang sama tetap boleh
		expect(limitAction('uji-b', id, 2, 60_000).allowed).toBe(true);
		reset(`action:uji-a:${id}`);
		reset(`action:uji-b:${id}`);
		expect(limitAction('uji-a', id, 2, 60_000).allowed).toBe(true);
		reset(`action:uji-a:${id}`);
	});

	it('pesan 429 memakai satuan yang ramah', () => {
		expect(actionLimitMessage(30)).toContain('30 detik');
		expect(actionLimitMessage(600)).toContain('10 menit');
	});
});
