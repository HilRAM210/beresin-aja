import { error, fail } from '@sveltejs/kit';
import { actionLimitMessage, limitAction } from '#lib/server/auth/rate-limit';
import { and, count, eq } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { reports, users, verifications } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { writeAudit } from '#lib/server/services/audit';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ params }) => {
	requireRole('admin');
	const id = Number(params.id);
	if (!Number.isInteger(id) || id <= 0) {
		error(404, 'Akun petugas atau admin tidak ditemukan.');
	}

	const [person] = await db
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
		.where(eq(users.id, id))
		.limit(1);
	if (!person || (person.role !== 'petugas' && person.role !== 'admin')) {
		error(404, 'Akun petugas atau admin tidak ditemukan.');
	}

	const [activeClaim] = await db
		.select({ total: count() })
		.from(reports)
		.where(and(eq(reports.status, 'claimed'), eq(reports.claimedBy, id)));
	const [verification] = await db
		.select({ total: count() })
		.from(verifications)
		.where(eq(verifications.verifierId, id));

	return {
		person: {
			...person,
			activeClaims: Number(activeClaim?.total ?? 0),
			verificationCount: Number(verification?.total ?? 0)
		}
	};
};

export const actions: Actions = {
	update: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-petugas-update', actor.id, 30, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const id = Number(form.get('id'));
		const name = clean(form.get('name'));
		const area = clean(form.get('area')) || null;
		if (!id || !name) return fail(400, { message: 'Data tidak valid.' });

		const [before] = await db.select().from(users).where(eq(users.id, id)).limit(1);
		if (!before || (before.role !== 'petugas' && before.role !== 'admin')) {
			return fail(404, { message: 'Akun petugas atau admin tidak ditemukan.' });
		}
		const [after] = await db
			.update(users)
			.set({ name, area, updatedAt: new Date() })
			.where(eq(users.id, id))
			.returning();
		await db.transaction(async (tx) => {
			await writeAudit(tx, {
				actorId: actor.id,
				action: 'UPDATE_PETUGAS',
				entity: 'user',
				entityId: String(id),
				before: { name: before.name, area: before.area, role: before.role, isBlocked: before.isBlocked },
				after: { name: after.name, area: after.area, role: after.role, isBlocked: after.isBlocked }
			});
		});
		return { ok: true, message: 'Data akun diperbarui.' };
	},

	toggleBlock: async ({ request }) => {
		const actor = requireRole('admin');
		const rateGate = limitAction('admin-petugas-block', actor.id, 30, 60000);
		if (!rateGate.allowed) return fail(429, { message: actionLimitMessage(rateGate.retryAfterSec) });
		const form = await request.formData();
		const id = Number(form.get('id'));
		const reason = clean(form.get('reason'));
		if (!id) return fail(400, { message: 'Data tidak valid.' });
		if (!reason) return fail(400, { message: 'Alasan wajib diisi.' });

		const [target] = await db.select().from(users).where(eq(users.id, id)).limit(1);
		if (!target || (target.role !== 'petugas' && target.role !== 'admin')) {
			return fail(404, { message: 'Akun tidak ditemukan.' });
		}

		const nextBlocked = !target.isBlocked;
		if (nextBlocked) {
			// guard min 1 active admin / self last
			if (target.role === 'admin') {
				const [activeAdmins] = await db
					.select({ total: count() })
					.from(users)
					.where(and(eq(users.role, 'admin'), eq(users.isBlocked, false)));
				if (Number(activeAdmins.total) <= 1) {
					return fail(400, { message: 'Selalu harus ada minimal satu admin aktif.' });
				}
				if (target.id === actor.id) {
					return fail(400, { message: 'Kamu tidak bisa memblokir akunmu sendiri.' });
				}
			}
		}

		await db.transaction(async (tx) => {
			await tx.update(users).set({ isBlocked: nextBlocked, updatedAt: new Date() }).where(eq(users.id, id));
			await writeAudit(tx, {
				actorId: actor.id,
				action: nextBlocked ? 'BLOCK_USER' : 'UNBLOCK_USER',
				entity: 'user',
				entityId: String(id),
				before: { isBlocked: target.isBlocked, role: target.role, name: target.name, email: target.email },
				after: { isBlocked: nextBlocked, role: target.role, name: target.name, email: target.email, reason }
			});
		});
		return { ok: true, message: nextBlocked ? 'Akun diblokir.' : 'Blokir akun dibuka.' };
	}
};
