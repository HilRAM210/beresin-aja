import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import { db } from '../db/index';
import { sessions, users } from '../db/schema';

export const SESSION_COOKIE = 'sid';
const SESSION_DAYS = 30;

export interface SessionUser {
	id: number;
	email: string;
	name: string;
	role: 'user' | 'petugas' | 'admin';
	reputation: number;
}

/** Hash token cookie sebelum disimpan — DB bocor tidak langsung membocorkan sesi. */
export function hashToken(token: string): string {
	return createHash('sha256').update(token).digest('hex');
}

/** Buat sesi baru; return token mentah untuk cookie (hanya tampil sekali). */
export async function createSession(userId: number): Promise<{ token: string; expiresAt: Date }> {
	const token = randomBytes(32).toString('hex');
	const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
	await db.insert(sessions).values({ id: hashToken(token), userId, expiresAt });
	return { token, expiresAt };
}

/** Ambil user aktif dari token cookie. Return null bila sesi tidak ada/kedaluwarsa. */
export async function getUserBySessionToken(token: string): Promise<SessionUser | null> {
	const rows = await db
		.select({
			id: users.id,
			email: users.email,
			name: users.name,
			role: users.role,
			reputation: users.reputation,
			isBlocked: users.isBlocked
		})
		.from(sessions)
		.innerJoin(users, eq(sessions.userId, users.id))
		.where(and(eq(sessions.id, hashToken(token)), gt(sessions.expiresAt, new Date())))
		.limit(1);

	const row = rows[0];
	if (!row || row.isBlocked) return null;
	return { id: row.id, email: row.email, name: row.name, role: row.role, reputation: row.reputation };
}

/** Hapus satu sesi (logout). */
export async function destroySession(token: string): Promise<void> {
	await db.delete(sessions).where(eq(sessions.id, hashToken(token)));
}

/** Bersihkan sesi kedaluwarsa (dijalankan periodik oleh init hook / cron). */
export async function cleanupExpiredSessions(): Promise<number> {
	const deleted = await db.delete(sessions).where(lt(sessions.expiresAt, new Date())).returning({ id: sessions.id });
	return deleted.length;
}
