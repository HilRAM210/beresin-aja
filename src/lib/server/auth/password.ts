import { hash, verify } from '@node-rs/argon2';

/** Hash password Argon2id (PRD §2.2 Auth AC). */
export function hashPassword(password: string): Promise<string> {
	return hash(password);
}

/** Verifikasi password terhadap hash. Tidak membedakan "user tidak ada" vs "password salah" di caller. */
export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
	return verify(passwordHash, password);
}
