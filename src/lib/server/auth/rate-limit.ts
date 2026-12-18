/**
 * Rate-limit sederhana in-memory per proses (cukup untuk MVP single-node).
 * Dipakai untuk login, register, dan nantinya lapor/claim/verifikasi/redeem (PRD §4.6).
 */
type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function prune(now: number): void {
	for (const [key, bucket] of buckets) {
		if (bucket.resetAt <= now) buckets.delete(key);
	}
}

export interface RateLimitResult {
	allowed: boolean;
	retryAfterSec: number;
}

/**
 * Catat 1 percobaan untuk `key`. Return `allowed = false` bila melewati `max`
 * dalam jendela `windowMs`.
 */
export function hit(key: string, max: number, windowMs: number): RateLimitResult {
	const now = Date.now();
	if (buckets.size > 10000) prune(now);

	let bucket = buckets.get(key);
	if (!bucket || bucket.resetAt <= now) {
		bucket = { count: 0, resetAt: now + windowMs };
		buckets.set(key, bucket);
	}
	bucket.count++;

	if (bucket.count > max) {
		return { allowed: false, retryAfterSec: Math.ceil((bucket.resetAt - now) / 1000) };
	}
	return { allowed: true, retryAfterSec: 0 };
}

/** Reset counter key (dipanggil saat login sukses agar percobaan berikutnya mulai dari nol). */
export function reset(key: string): void {
	buckets.delete(key);
}
