import type { LayoutServerLoad } from './$types';

/**
 * Data root untuk semua halaman — termasuk `+error.svelte` yang tidak mewarisi
 * layout grup (user/petugas/admin), supaya tombol di halaman error bisa
 * mengarahkan pengguna ke beranda sesuai perannya.
 */
export const load: LayoutServerLoad = ({ locals }) => {
	return {
		user: locals.user
			? { id: locals.user.id, name: locals.user.name, role: locals.user.role }
			: null
	};
};
