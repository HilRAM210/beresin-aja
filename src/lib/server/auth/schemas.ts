import * as v from 'valibot';

export const loginSchema = v.object({
	email: v.pipe(v.string(), v.trim(), v.email('Format email tidak valid.')),
	password: v.pipe(v.string(), v.minLength(1, 'Password wajib diisi.'))
});

export const registerSchema = v.object({
	name: v.pipe(v.string(), v.trim(), v.minLength(2, 'Nama minimal 2 karakter.')),
	email: v.pipe(v.string(), v.trim(), v.email('Format email tidak valid.')),
	password: v.pipe(v.string(), v.minLength(8, 'Password minimal 8 karakter.'))
});

export function formatValibotIssues(result: { issues: Array<{ message: string }> }): string {
	return result.issues.map((i) => i.message).join(' ');
}
