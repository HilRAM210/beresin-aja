/**
 * Layanan profil mandiri (UI-layer): ubah nama tampilan & ganti kata sandi.
 * Tidak menyentuh logika bisnis lain — hanya mutasi profil akun sendiri.
 */
import { eq } from 'drizzle-orm';
import { db } from '../db/index';
import { users } from '../db/schema';
import { hashPassword, verifyPassword } from '../auth/password';
import { DomainError } from '../errors';

const NAME_MIN = 2;
const NAME_MAX = 100;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 200;

export async function updateProfileName(userId: number, name: string): Promise<string> {
	const clean = name.trim().replace(/\s+/g, ' ');
	if (clean.length < NAME_MIN || clean.length > NAME_MAX) {
		throw new DomainError(
			'invalid_name',
			`Nama tampilan harus ${NAME_MIN}–${NAME_MAX} karakter.`,
			400
		);
	}
	const updated = await db
		.update(users)
		.set({ name: clean, updatedAt: new Date() })
		.where(eq(users.id, userId))
		.returning({ name: users.name });
	if (updated.length === 0) {
		throw new DomainError('user_not_found', 'Akun tidak ditemukan.', 404);
	}
	return updated[0].name;
}

export async function changePassword(
	userId: number,
	currentPassword: string,
	newPassword: string
): Promise<void> {
	const rows = await db
		.select({ passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const user = rows[0];
	if (!user) throw new DomainError('user_not_found', 'Akun tidak ditemukan.', 404);
	if (!user.passwordHash) {
		throw new DomainError(
			'no_password',
			'Akun ini masuk lewat Google dan tidak punya kata sandi.',
			400
		);
	}
	if (!(await verifyPassword(user.passwordHash, currentPassword))) {
		throw new DomainError('wrong_password', 'Kata sandi saat ini tidak sesuai.', 400);
	}
	if (newPassword.length < PASSWORD_MIN || newPassword.length > PASSWORD_MAX) {
		throw new DomainError(
			'invalid_password',
			`Kata sandi baru minimal ${PASSWORD_MIN} karakter.`,
			400
		);
	}
	await db
		.update(users)
		.set({ passwordHash: await hashPassword(newPassword), updatedAt: new Date() })
		.where(eq(users.id, userId));
}

/** true bila akun punya kata sandi (bukan akun Google murni). */
export async function hasPassword(userId: number): Promise<boolean> {
	const rows = await db
		.select({ passwordHash: users.passwordHash })
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	return rows[0]?.passwordHash != null;
}
