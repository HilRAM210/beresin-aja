import { fail } from '@sveltejs/kit';
import { requireRole } from '#lib/server/auth/guards';
import { isDomainError } from '#lib/server/errors';
import { changePassword, hasPassword, updateProfileName } from '#lib/server/services/profile';
import type { Actions, PageServerLoad } from './$types';

function clean(v: FormDataEntryValue | null): string {
	return String(v ?? '').trim();
}

export const load: PageServerLoad = async () => {
	const user = requireRole('petugas');
	return { user, hasPassword: await hasPassword(user.id) };
};

export const actions: Actions = {
	name: async ({ request }) => {
		const user = requireRole('petugas');
		const form = await request.formData();
		try {
			const name = await updateProfileName(user.id, clean(form.get('name')));
			return { ok: true, message: 'Nama tampilan diperbarui.', name };
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	},
	password: async ({ request }) => {
		const user = requireRole('petugas');
		const form = await request.formData();
		const next = clean(form.get('newPassword'));
		if (next !== clean(form.get('confirmPassword'))) {
			return fail(400, { message: 'Konfirmasi kata sandi tidak sama.' });
		}
		try {
			await changePassword(user.id, clean(form.get('currentPassword')), next);
			return { ok: true, message: 'Kata sandi berhasil diganti.' };
		} catch (err) {
			if (isDomainError(err)) return fail(err.status, { message: err.message });
			throw err;
		}
	}
};
