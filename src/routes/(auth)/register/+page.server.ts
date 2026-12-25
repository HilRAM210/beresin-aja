import * as v from 'valibot';
import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { dev } from '$app/env';
import { db } from '#lib/server/db/index';
import { users } from '#lib/server/db/schema';
import { hashPassword } from '#lib/server/auth/password';
import { hit } from '#lib/server/auth/rate-limit';
import { createSession, SESSION_COOKIE } from '#lib/server/auth/session';
import { homeFor } from '#lib/server/auth/guards';
import { registerSchema } from '#lib/server/auth/schemas';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, homeFor(locals.user.role));
};

export const actions: Actions = {
	default: async (event) => {
		const formData = Object.fromEntries(await event.request.formData());
		const parsed = v.safeParse(registerSchema, {
			name: formData.name ?? '',
			email: formData.email ?? '',
			password: formData.password ?? ''
		});
		if (!parsed.success) {
			const message = parsed.issues[0]?.message ?? 'Data tidak valid.';
			// Label kanonik untuk teks UI: "kata sandi" (bukan "password").
			return fail(400, { message: message.replace('Password', 'Kata sandi').replace('password', 'kata sandi') });
		}

		const email = parsed.output.email.toLowerCase();
		const ip = event.getClientAddress();
		const limit = hit(`register:${ip}`, 5, 60 * 60 * 1000); // 5 registrasi / jam / IP
		if (!limit.allowed) {
			return fail(429, { message: 'Terlalu banyak pendaftaran dari jaringan ini. Coba nanti.' });
		}

		const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
		if (existing.length > 0) {
			return fail(400, { message: 'Email sudah terdaftar. Silakan masuk.' });
		}

		// 1 email = 1 akun (PRD §2.4 poin 9)
		const inserted = await db
			.insert(users)
			.values({
				email,
				name: parsed.output.name,
				passwordHash: await hashPassword(parsed.output.password),
				role: 'user'
			})
			.returning({ id: users.id, role: users.role });

		const { token, expiresAt } = await createSession(inserted[0].id);
		event.cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			expires: expiresAt
		});

		redirect(303, homeFor(inserted[0].role));
	}
};
