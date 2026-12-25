/**
 * Toast store sederhana (runes). Dipanggil dari mana saja:
 *   import { toast } from '#lib/components/ui/toast.svelte';
 *   toast.show('Tersimpan');
 */
class ToastStore {
	message = $state<string | null>(null);
	private timer: ReturnType<typeof setTimeout> | null = null;

	/**
	 * Tampilkan toast. Durasi default mengikuti panjang pesan
	 * (error panjang tidak hilang sebelum sempat dibaca).
	 */
	show(msg: string, durationMs?: number): void {
		const duration = durationMs ?? Math.min(8000, Math.max(2600, msg.length * 70));
		this.message = msg;
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.message = null;
		}, duration);
	}
}

export const toast = new ToastStore();
