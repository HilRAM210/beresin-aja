import { enhance, type SubmitFunction } from '$app/forms';
import { toast } from '#lib/components/ui/toast.svelte';

/**
 * Ubah hasil `type: 'error'` dari `enhance` jadi pesan yang bisa ditindaklanjuti.
 * (403 biasanya CSRF/origin mismatch, 413 berarti body melebihi BODY_SIZE_LIMIT adapter-node.)
 */
export function describeActionResultError(
	result: { status?: number; error?: unknown },
	fallback = 'Terjadi kesalahan. Coba lagi.'
): string {
	const raw =
		typeof result.error === 'string'
			? result.error
			: ((result.error as { message?: string } | undefined)?.message ?? '');
	if (result.status === 403 || /cross-site|forbidden/i.test(raw)) {
		return 'Permintaan ditolak server (403). Pastikan ORIGIN di .env sama dengan domain yang sedang dibuka.';
	}
	if (result.status === 413 || /payload too large|body size|413/i.test(raw)) {
		return 'Ukuran unggahan terlalu besar untuk server. Kurangi jumlah/ukuran foto atau naikkan BODY_SIZE_LIMIT.';
	}
	if (raw && !/^internal error$/i.test(raw)) return raw;
	return fallback;
}

/**
 * Bungkus `use:enhance` agar pesan `{ message, ok }` dari form action tampil sebagai toast.
 * `use:enhance={toastSubmit({ onDone: (ok) => ... })}`
 */
export function toastSubmit(
	opts: { onDone?: (ok: boolean) => void } = {}
): SubmitFunction {
	return () => async ({ result, update }) => {
		if (result.type === 'success') {
			await update();
			const data = result.data as { message?: string } | undefined;
			if (data?.message) toast.show(data.message);
			opts.onDone?.(true);
		} else if (result.type === 'failure') {
			const data = result.data as { message?: string } | undefined;
			toast.show(data?.message ?? 'Terjadi kesalahan. Coba lagi.');
			await update({ reset: false });
			opts.onDone?.(false);
		} else if (result.type === 'redirect') {
			await update();
		} else {
			await update();
			toast.show(describeActionResultError(result));
			opts.onDone?.(false);
		}
	};
}

export { enhance };
