import { fail, redirect } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { count, desc, eq, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { reports, users, verifications } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { hashPassword } from '#lib/server/auth/password';
import { writeAudit } from '#lib/server/services/audit';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ url }) => {
	const user = requireRole('admin');

	// Kompatibilitas URL lama: /admin/petugas?id=N → halaman detail.
	const idParam = url.searchParams.get('id');
	if (idParam && /^\d+$/.test(idParam)) {
		redirect(303, '/admin/petugas/' + idParam);
	}

	const rows = await db
		.select({
			id: users.id,
			name: users.name,
			email: users.email,
			role: users.role,
			area: users.area,
			reputation: users.reputation,
			isBlocked: users.isBlocked,
			createdAt: users.createdAt
		})
		.from(users)
		.where(sql`${users.role} in ('petugas','admin')`)
		.orderBy(desc(users.role), desc(users.createdAt));

	const activeClaimCounts = await db
		.select({ userId: reports.claimedBy, total: count() })
		.from(reports)
		.where(eq(reports.status, 'claimed'))
		.groupBy(reports.claimedBy);
	const claimMap = new Map(activeClaimCounts.map((r) => [r.userId, Number(r.total)]));

	const verificationCounts = await db
		.select({ userId: verifications.verifierId, total: count() })
		.from(verifications)
		.groupBy(verifications.verifierId);
	const verifMap = new Map(verificationCounts.map((r) => [r.userId, Number(r.total)]));

	return {
		me: user,
		staff: rows.map((r) => ({
			...r,
			activeClaims: claimMap.get(r.id) ?? 0,
			verificationCount: verifMap.get(r.id) ?? 0
		}))
	};
};

export const actions: Actions = {
	create: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-petugas-create', actor.id, 10, 600000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const name = clean(form.get('name'));
		const email = clean(form.get('email')).toLowerCase();
		const area = clean(form.get('area')) || null;
		const role = clean(form.get('role')) === 'admin' ? 'admin' : 'petugas';
		const password = clean(form.get('password'));
		if (!name || !email || password.length < 8) {
			return fail(400, { message: 'Nama, email, dan kata sandi (minimal 8 karakter) wajib diisi.' });
		}
		const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
		if (existing[0]) return fail(400, { message: 'Email sudah terdaftar.' });

		const passwordHash = await hashPassword(password);
		await db.transaction(async (tx) => {
			const [created] = await tx
				.insert(users)
				.values({ name, email, area, role, passwordHash, reputation: 50, isBlocked: false })
				.returning({ id: users.id, name: users.name, email: users.email, role: users.role, area: users.area, isBlocked: users.isBlocked });
			await writeAudit(tx, {
				actorId: actor.id,
				action: role === 'admin' ? 'CREATE_ADMIN' : 'CREATE_PETUGAS',
				entity: 'user',
				entityId: String(created.id),
				before: null,
				after: created
			});
		});
		return { ok: true, message: `${role === 'admin' ? 'Admin' : 'Petugas'} berhasil ditambahkan.` };
	}
};
