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

/**
 * Rate-limit untuk form action mutasi (per aktor + scope aksi).
 * Default 60 aksi / menit — longgar untuk pemakaian normal, menahan spam/script.
 */
export function limitAction(
	scope: string,
	actorId: number | string,
	max = 60,
	windowMs = 60_000
): RateLimitResult {
	return hit(`action:${scope}:${actorId}`, max, windowMs);
}

/** Pesan 429 yang konsisten untuk form action. */
export function actionLimitMessage(retryAfterSec: number): string {
	const wait =
		retryAfterSec >= 60 ? `${Math.ceil(retryAfterSec / 60)} menit` : `${retryAfterSec} detik`;
	return `Terlalu banyak aksi. Coba lagi dalam ${wait}.`;
}
