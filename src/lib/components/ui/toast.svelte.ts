/**
 * Toast store sederhana (runes). Dipanggil dari mana saja:
 *   import { toast } from '#lib/components/ui/toast.svelte';
 *   toast.show('Tersimpan');
 */
class ToastStore {
	message = $state<string | null>(null);
	private timer: ReturnType<typeof setTimeout> | null = null;

	show(msg: string, durationMs = 2600): void {
		this.message = msg;
		if (this.timer) clearTimeout(this.timer);
		this.timer = setTimeout(() => {
			this.message = null;
		}, durationMs);
	}
}

export const toast = new ToastStore();
