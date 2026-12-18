import * as v from 'valibot';
import { fail, redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { dev } from '$app/env';
import { db } from '#lib/server/db/index';
import { users } from '#lib/server/db/schema';
import { verifyPassword } from '#lib/server/auth/password';
import { hit, reset } from '#lib/server/auth/rate-limit';
import { createSession, SESSION_COOKIE } from '#lib/server/auth/session';
import { homeFor } from '#lib/server/auth/guards';
import { loginSchema } from '#lib/server/auth/schemas';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
	if (locals.user) {
		redirect(303, safeRedirect(url.searchParams.get('redirectTo')) ?? homeFor(locals.user.role));
	}
};

function safeRedirect(target: string | null): string | null {
	// Hanya path internal (tolak //host untuk open-redirect)
	if (target && target.startsWith('/') && !target.startsWith('//')) return target;
	return null;
}

export const actions: Actions = {
	default: async (event) => {
		const formData = Object.fromEntries(await event.request.formData());
		const parsed = v.safeParse(loginSchema, {
			email: formData.email ?? '',
			password: formData.password ?? ''
		});
		if (!parsed.success) {
			return fail(400, { message: 'Email dan password wajib diisi dengan benar.' });
		}

		const email = parsed.output.email.toLowerCase();
		const ip = event.getClientAddress();
		const limitKey = `login:${email}:${ip}`;
		const limit = hit(limitKey, 5, 15 * 60 * 1000); // 5 percobaan / 15 menit
		if (!limit.allowed) {
			return fail(429, {
				message: `Terlalu banyak percobaan login. Coba lagi dalam ${limit.retryAfterSec} detik.`
			});
		}

		const rows = await db.select().from(users).where(eq(users.email, email)).limit(1);
		const user = rows[0];
		const passwordOk =
			user?.passwordHash != null && (await verifyPassword(user.passwordHash, parsed.output.password));

		// Pesan generik: jangan bocorkan apakah email terdaftar atau tidak
		if (!user || !passwordOk) {
			return fail(400, { message: 'Email atau password salah.' });
		}
		if (user.isBlocked) {
			return fail(403, { message: 'Akun ini diblokir. Hubungi admin bila ini keliru.' });
		}

		reset(limitKey);
		const { token, expiresAt } = await createSession(user.id);
		event.cookies.set(SESSION_COOKIE, token, {
			path: '/',
			httpOnly: true,
			sameSite: 'lax',
			secure: !dev,
			expires: expiresAt
		});

		const target = safeRedirect(event.url.searchParams.get('redirectTo')) ?? homeFor(user.role);
		redirect(303, target);
	}
};
