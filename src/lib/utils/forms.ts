import { enhance, type SubmitFunction } from '$app/forms';
import { toast } from '#lib/components/ui/toast.svelte';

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
			toast.show('Terjadi kesalahan. Coba lagi.');
			opts.onDone?.(false);
		}
	};
}

export { enhance };
