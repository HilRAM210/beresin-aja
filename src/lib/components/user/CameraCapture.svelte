<script lang="ts">
	import Modal from '#lib/components/ui/Modal.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import { onDestroy, tick, untrack } from 'svelte';
	import { Camera, RefreshCw, RotateCcw } from '@lucide/svelte';

	/**
	 * Kamera in-app (getUserMedia). Tidak ada fallback galeri / kamera bawaan:
	 * foto bukti harus diambil lewat viewfinder in-app agar GPS & waktu tercatat server.
	 */
	let {
		open = false,
		title = 'Ambil Foto',
		hint = '',
		oncapture,
		onclose
	}: {
		open?: boolean;
		title?: string;
		hint?: string;
		/** Dipanggil dengan blob JPEG hasil jepretan kamera. */
		oncapture?: (blob: Blob) => void;
		onclose?: () => void;
	} = $props();

	let videoEl = $state<HTMLVideoElement | undefined>(undefined);
	let stream: MediaStream | null = null;
	let mode = $state<'loading' | 'live' | 'preview' | 'error'>('loading');
	let previewUrl = $state<string | null>(null);
	let blob = $state<Blob | null>(null);
	let errorMsg = $state('');
	let busy = $state(false);
	let frameReady = $state(false);

	function stopStream() {
		if (stream) {
			for (const track of stream.getTracks()) track.stop();
			stream = null;
		}
		if (videoEl) videoEl.srcObject = null;
	}

	/**
	 * Revoke URL preview SETELAH render flush — kalau sebelum tick, <img> masih menunjuk
	 * blob yang sudah dicabut dan browser mencatat ERR_FILE_NOT_FOUND.
	 */
	async function dropPreview() {
		const url = previewUrl;
		previewUrl = null;
		if (url) {
			await tick();
			URL.revokeObjectURL(url);
		}
	}

	function describeError(err: unknown): string {
		const name = (err as { name?: string })?.name ?? '';
		if (name === 'NotAllowedError' || name === 'SecurityError') {
			return 'Izin kamera ditolak. Buka pengaturan situs di address bar → Camera → Allow, lalu coba lagi.';
		}
		if (name === 'NotFoundError' || name === 'OverconstrainedError') {
			return 'Kamera tidak ditemukan di perangkat ini.';
		}
		if (name === 'NotReadableError') {
			return 'Kamera sedang dipakai aplikasi lain. Tutup aplikasi kamera lalu coba lagi.';
		}
		if (err instanceof Error && err.message) return err.message;
		return 'Kamera in-app tidak bisa diakses. Coba lagi atau periksa izin kamera browser.';
	}

	/** Tunggu frame pertama kamera benar-benar siap (metadata + videoWidth). */
	function waitForFrame(video: HTMLVideoElement): Promise<void> {
		if (video.readyState >= 2 && video.videoWidth > 0) return Promise.resolve();
		return new Promise((resolve, reject) => {
			const timer = setTimeout(
				() => reject(new Error('Kamera tidak mengirim gambar. Coba lagi.')),
				10_000
			);
			const done = () => {
				if (video.videoWidth > 0) {
					clearTimeout(timer);
					resolve();
				}
			};
			video.addEventListener('loadedmetadata', done, { once: true });
			video.addEventListener('playing', done, { once: true });
			video.addEventListener('resize', done, { once: true });
			done();
		});
	}

	async function start() {
		stopStream();
		blob = null;
		errorMsg = '';
		frameReady = false;
		mode = 'loading';
		await dropPreview();
		try {
			if (!navigator.mediaDevices?.getUserMedia) {
				throw new Error(
					'Browser ini tidak mendukung kamera in-app. Buka lewat Chrome/Edge HTTPS atau localhost.'
				);
			}
			const media = await navigator.mediaDevices.getUserMedia({
				video: {
					facingMode: { ideal: 'environment' },
					width: { ideal: 1280 },
					height: { ideal: 720 }
				},
				audio: false
			});
			stream = media;
			await tick();
			if (!videoEl) throw new Error('Elemen video tidak tersedia.');
			videoEl.srcObject = media;
			videoEl.muted = true;
			// Tampilkan viewfinder langsung; jangan anggap play() rejection sebagai gagal total —
			// di Android Chrome play() kadang reject saat stream baru mulai (AbortError).
			mode = 'live';
			try {
				await videoEl.play();
			} catch {
				// lanjut; waitForFrame di bawah memastikan gambar benar-benar mengalir
			}
			await waitForFrame(videoEl);
			frameReady = true;
		} catch (err) {
			stopStream();
			mode = 'error';
			errorMsg = describeError(err);
		}
	}

	/**
	 * Hanya `open` yang boleh jadi dependency effect. State lain (videoEl, previewUrl) dibaca
	 * di dalam start()/dropPreview() — kalau ikut ter-track, mengisi previewUrl saat Jepret
	 * memicu start() ulang dan menghapus preview (kamera restart, seolah tidak ter-jepret).
	 */
	$effect(() => {
		const isOpen = open;
		untrack(() => {
			if (isOpen) {
				void start();
			} else {
				stopStream();
				mode = 'loading';
				blob = null;
				busy = false;
				frameReady = false;
				void dropPreview();
			}
		});
	});

	onDestroy(() => {
		stopStream();
		void dropPreview();
	});

	function snap() {
		if (!videoEl || !videoEl.videoWidth || busy) return;
		busy = true;
		const canvas = document.createElement('canvas');
		canvas.width = videoEl.videoWidth;
		canvas.height = videoEl.videoHeight;
		const ctx = canvas.getContext('2d');
		if (!ctx) {
			busy = false;
			return;
		}
		ctx.drawImage(videoEl, 0, 0, canvas.width, canvas.height);
		canvas.toBlob(
			(b) => {
				busy = false;
				if (!b) {
					errorMsg = 'Gagal memproses foto. Coba jepret lagi.';
					return;
				}
				blob = b;
				// preview lama sudah tidak dirender di mode live; aman dicabut di sini
				const oldPreview = previewUrl;
				previewUrl = URL.createObjectURL(b);
				if (oldPreview) URL.revokeObjectURL(oldPreview);
				mode = 'preview';
			},
			'image/jpeg',
			0.85
		);
	}

	function confirm() {
		if (!blob || busy) return;
		const photo = blob;
		stopStream();
		mode = 'loading';
		blob = null;
		oncapture?.(photo);
		void dropPreview();
	}

	function retake() {
		stopStream();
		void start();
	}

	function close() {
		stopStream();
		onclose?.();
		void dropPreview();
	}
</script>

<Modal {open} {title} onclose={close}>
	{#if hint}
		<p class="text-xs leading-relaxed text-muted">{hint}</p>
	{/if}

	<div class="mt-3 overflow-hidden rounded-2xl border border-line bg-ink">
		<!-- video selalu ter-mount agar bind:this siap sebelum getUserMedia resolve -->
		<div class="relative aspect-[4/3] w-full">
			<video
				bind:this={videoEl}
				class="h-full w-full object-cover {mode === 'live' ? '' : 'invisible'}"
				playsinline
				autoplay
				muted
			></video>
			{#if mode === 'preview' && previewUrl}
				<img src={previewUrl} alt="Pratinjau foto" class="absolute inset-0 h-full w-full object-cover" />
			{:else if mode === 'live'}
				<!-- video terlihat -->
			{:else if mode === 'error'}
				<div class="absolute inset-0 flex flex-col items-center justify-center gap-2 p-5 text-center text-xs font-semibold text-white/80">
					<Camera size={26} />
					<p>{errorMsg}</p>
				</div>
			{:else}
				<div class="absolute inset-0 flex items-center justify-center text-xs font-semibold text-white/70">
					Menyiapkan kamera…
				</div>
			{/if}
		</div>
	</div>

	<div class="mt-4 space-y-3">
		{#if mode === 'live'}
			{#if errorMsg}
				<p class="rounded-xl bg-amber-50 px-3 py-2 text-center text-xs font-semibold text-amber-800">{errorMsg}</p>
			{/if}
			<Button full disabled={busy || !frameReady} onclick={snap}>
				<Camera size={18} />
				{busy ? 'Memproses…' : frameReady ? 'Jepret' : 'Menyiapkan kamera…'}
			</Button>
		{:else if mode === 'preview'}
			<Button full onclick={confirm}>Gunakan Foto</Button>
			<Button full variant="secondary" onclick={retake}>
				<RotateCcw size={16} /> Ulangi
			</Button>
		{:else if mode === 'error'}
			<Button full onclick={retake}>
				<RefreshCw size={16} /> Coba Lagi
			</Button>
		{/if}
		<Button full variant="secondary" onclick={close}>Batal</Button>
	</div>
</Modal>
