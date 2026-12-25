<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Card from '#lib/components/ui/Card.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import {
		ACCOUNT_BLOCK_ACTIONS,
		ACCOUNT_BLOCK_STATE,
		ledgerRoleLabel,
		pointStateLabel,
		roleLabel,
		statusLabel,
		verifyResultLabel
	} from '#lib/labels';
	import { formatDateTime, formatNumber, formatSignedPoints } from '#lib/utils/format';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const u = $derived(data.detail.user);

	// Sukses lewat toast; error tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	// --- Blokir / buka blokir akun ---
	let blockReason = $state('');
	let blockConfirmOpen = $state(false);
	let blockConfirmed = $state(false);
	let blockFormEl = $state<HTMLFormElement | null>(null);
	let blockError = $state('');

	const blockDialog = $derived(
		u.isBlocked
			? {
					title: 'Buka blokir akun?',
					consequence: 'Akun bisa kembali masuk dan menggunakan semua fitur.',
					confirmLabel: ACCOUNT_BLOCK_ACTIONS.unblock,
					tone: 'primary' as const
				}
			: {
					title: 'Blokir akun ini?',
					consequence:
						'Akun tidak bisa masuk, melapor, mengklaim, atau menukar poin. Reputasi tetap tersimpan.',
					confirmLabel: ACCOUNT_BLOCK_ACTIONS.block,
					tone: 'danger' as const
				}
	);

	const enhanceBlock: SubmitFunction = ({ cancel, formData, formElement }) => {
		const reason = String(formData.get('reason') ?? '').trim();
		if (!reason) {
			cancel();
			blockError = 'Alasan wajib diisi sebelum perubahan disimpan.';
			return;
		}
		blockError = '';
		if (!blockConfirmed) {
			cancel();
			blockFormEl = formElement;
			blockConfirmOpen = true;
			return;
		}
		blockConfirmed = false;
		return async ({ update }) => {
			await update({ reset: false });
		};
	};

	function confirmBlock() {
		blockConfirmOpen = false;
		blockConfirmed = true;
		blockFormEl?.requestSubmit();
	}

	// --- Penyesuaian reputasi manual ---
	let deltaValue = $state<number | undefined>(undefined);
	let repReason = $state('');

	const reputationPreview = $derived.by(() => {
		const d = deltaValue;
		if (d == null || !Number.isFinite(d)) return null;
		return Math.max(0, Math.min(100, u.reputation + d));
	});

	const enhanceReputation: SubmitFunction = () => {
		return async ({ update }) => {
			await update({ reset: false });
		};
	};
</script>

<svelte:head>
	<title>Detail Pengguna - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title={u.name}
		subtitle={u.email}
	>
		{#snippet actions()}
			<Chip tone={u.isBlocked ? 'rose' : 'emerald'}>
				{u.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
			</Chip>
			<Button href="/admin/pengguna" variant="secondary" size="sm">Kembali ke daftar</Button>
		{/snippet}
	</PageHeader>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_400px]">
		<!-- Info & riwayat -->
		<div class="min-w-0 space-y-4">
			<Card class="p-5">
				<div class="font-bold break-words text-ink">{u.name}</div>
				<div class="text-sm break-words text-muted">{u.email}</div>
				<div class="mt-2 flex flex-wrap gap-2">
					<Chip tone="sky">Peran: {roleLabel(u.role)}</Chip>
					<Chip tone="amber">Reputasi: {u.reputation}</Chip>
					<Chip tone={u.isBlocked ? 'rose' : 'emerald'}>
						{u.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
					</Chip>
				</div>
			</Card>

			<Card class="p-5">
				<div class="mb-2 text-sm font-bold text-ink">Riwayat laporan</div>
				<div class="space-y-2">
					{#each data.detail.reports as r (r.id)}
						<div class="rounded-xl border border-line px-3 py-2 text-xs">
							<div class="font-semibold break-words text-ink">
								<span class="tabular-nums">#{r.id}</span>
								{r.title}
							</div>
							<div class="mt-1 text-muted">{statusLabel(r.status)}</div>
							<div class="text-muted tabular-nums">{formatDateTime(r.createdAt)}</div>
						</div>
					{:else}
						<p class="text-xs text-muted">Belum ada laporan.</p>
					{/each}
				</div>
			</Card>

			<Card class="p-5">
				<div class="mb-2 text-sm font-bold text-ink">Riwayat poin</div>
				<div class="space-y-2">
					{#each data.detail.ledger as l (l.id)}
						<div class="rounded-xl border border-line px-3 py-2 text-xs">
							<div class="flex flex-wrap items-center gap-2">
								<span class="font-semibold text-ink">{ledgerRoleLabel(l.role)}</span>
								<Chip tone="neutral">{pointStateLabel(l.state)}</Chip>
							</div>
							<div class="mt-1 font-bold text-ink tabular-nums">{formatSignedPoints(l.points)} poin</div>
							<div class="text-muted">{l.reason ?? '-'}</div>
							{#if l.reportId}
								<div class="text-muted tabular-nums">Laporan #{l.reportId}</div>
							{/if}
							<div class="text-muted tabular-nums">{formatDateTime(l.createdAt)}</div>
						</div>
					{:else}
						<p class="text-xs text-muted">Belum ada riwayat poin.</p>
					{/each}
				</div>
			</Card>

			<div class="grid gap-4 sm:grid-cols-2">
				<Card class="p-5">
					<div class="mb-2 text-sm font-bold text-ink">Verifikasi yang dilakukan</div>
					<div class="space-y-2">
						{#each data.detail.verifications as v (v.id)}
							<div class="rounded-xl border border-line px-3 py-2 text-xs">
								<div class="flex flex-wrap items-center gap-2">
									<span class="font-semibold text-ink tabular-nums">Laporan #{v.reportId}</span>
									{#if v.autoVerified}<Chip tone="sky">Otomatis</Chip>{/if}
								</div>
								<div class="mt-1 text-muted">{verifyResultLabel(v.result)}</div>
								<div class="text-muted tabular-nums">{formatDateTime(v.createdAt)}</div>
							</div>
						{:else}
							<p class="text-xs text-muted">Belum ada verifikasi.</p>
						{/each}
					</div>
				</Card>

				<Card class="p-5">
					<div class="mb-2 text-sm font-bold text-ink">Penukaran voucher</div>
					<div class="space-y-2">
						{#each data.detail.redemptions as rd (rd.id)}
							<div class="rounded-xl border border-line px-3 py-2 text-xs">
								<div class="font-semibold break-words text-ink">{rd.voucherName}</div>
								<div class="mt-1 text-muted tabular-nums">{formatNumber(rd.pointsSpent)} poin terpakai</div>
								<div class="text-muted tabular-nums">{formatDateTime(rd.createdAt)}</div>
							</div>
						{:else}
							<p class="text-xs text-muted">Belum ada penukaran voucher.</p>
						{/each}
					</div>
				</Card>
			</div>
		</div>

		<!-- Panel aksi -->
		<div class="space-y-4 lg:sticky lg:top-24">
			<form
				method="POST"
				action="?/toggleBlock"
				use:enhance={enhanceBlock}
				class="space-y-2 rounded-2xl border border-line bg-white p-4"
			>
				<input type="hidden" name="id" value={u.id} />
				<input type="hidden" name="intent" value={u.isBlocked ? 'unblock' : 'block'} />
				<div class="text-sm font-bold text-ink">Status akun</div>
				<label class="block text-xs font-semibold text-muted">
					Alasan
					<input
						name="reason"
						required
						bind:value={blockReason}
						placeholder="Alasan perubahan"
						class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
					/>
				</label>
				{#if blockError}
					<p class="text-xs font-semibold text-rose-700">{blockError}</p>
				{/if}
				<Button type="submit" size="sm" full variant={u.isBlocked ? 'secondary' : 'danger'}>
					{u.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
				</Button>
			</form>

			<form
				method="POST"
				action="?/adjustReputation"
				use:enhance={enhanceReputation}
				class="space-y-3 rounded-2xl border border-line bg-white p-4"
			>
				<input type="hidden" name="id" value={u.id} />
				<div class="text-sm font-bold text-ink">Penyesuaian reputasi manual</div>
				<label class="block">
					<span class="text-xs font-semibold text-muted">Perubahan reputasi</span>
					<div class="mt-1 flex flex-wrap items-center gap-2">
						<input
							name="delta"
							type="number"
							required
							bind:value={deltaValue}
							class="w-32 rounded-xl border border-line px-3 py-2 text-sm"
						/>
						{#if reputationPreview != null}
							<span
								class="rounded-full border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 tabular-nums"
							>
								Reputasi: {u.reputation} → {reputationPreview}
							</span>
						{/if}
					</div>
					<span class="mt-1 block text-[11px] font-normal text-muted">
						Nilai antara -100 dan 100. Reputasi akhir selalu di antara 0 dan 100.
					</span>
				</label>
				<label class="block">
					<span class="text-xs font-semibold text-muted">Alasan</span>
					<input
						name="reason"
						required
						bind:value={repReason}
						placeholder="Alasan perubahan"
						class="mt-1 w-full rounded-xl border border-line px-3 py-2 text-sm"
					/>
				</label>
				<Button type="submit" size="sm" variant="warn">Simpan Perubahan</Button>
			</form>
		</div>
	</div>
</div>

<ConfirmDialog
	open={blockConfirmOpen}
	title={blockDialog.title}
	consequence={blockDialog.consequence}
	confirmLabel={blockDialog.confirmLabel}
	tone={blockDialog.tone}
	onconfirm={confirmBlock}
	onclose={() => (blockConfirmOpen = false)}
/>
