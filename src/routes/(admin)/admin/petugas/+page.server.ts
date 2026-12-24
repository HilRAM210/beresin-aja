import { fail } from '@sveltejs/kit';
import { and, count, desc, eq, ne, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index';
import { auditLog, reports, users, verifications } from '#lib/server/db/schema';
import { requireRole } from '#lib/server/auth/guards';
import { hashPassword } from '#lib/server/auth/password';
import { writeAudit } from '#lib/server/services/audit';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null) {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async ({ url }) => {
	const user = requireRole('admin');
	const selectedId = Number(url.searchParams.get('id')) || null;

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
		selectedId,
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
		const form = await request.formData();
		const name = clean(form.get('name'));
		const email = clean(form.get('email')).toLowerCase();
		const area = clean(form.get('area')) || null;
		const role = clean(form.get('role')) === 'admin' ? 'admin' : 'petugas';
		const password = clean(form.get('password'));
		if (!name || !email || password.length < 8) {
			return fail(400, { message: 'Nama, email, dan password (min 8 karakter) wajib diisi.' });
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
	},

	update: async ({ request }) => {
		const actor = requireRole('admin');
		const form = await request.formData();
		const id = Number(form.get('id'));
		const name = clean(form.get('name'));
		const area = clean(form.get('area')) || null;
		if (!id || !name) return fail(400, { message: 'Data tidak valid.' });

		const [before] = await db.select().from(users).where(eq(users.id, id)).limit(1);
		if (!before || (before.role !== 'petugas' && before.role !== 'admin')) {
			return fail(404, { message: 'Akun petugas/admin tidak ditemukan.' });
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
					return fail(400, { message: 'Tidak bisa menonaktifkan admin terakhir yang masih aktif.' });
				}
				if (target.id === actor.id) {
					return fail(400, { message: 'Tidak bisa menonaktifkan akun admin sendiri saat masih menjadi admin aktif terakhir/konteks saat ini.' });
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
		return { ok: true, message: nextBlocked ? 'Akun dinonaktifkan.' : 'Akun diaktifkan kembali.' };
	}
};
