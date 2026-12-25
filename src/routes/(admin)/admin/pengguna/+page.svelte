<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import ConfirmDialog from '#lib/components/ui/ConfirmDialog.svelte';
	import DetailDrawer from '#lib/components/ui/DetailDrawer.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import FilterBar from '#lib/components/ui/FilterBar.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import { toast } from '#lib/components/ui/toast.svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto } from '$app/navigation';
	import { Users } from '@lucide/svelte';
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

	interface UserRow {
		id: number;
		name: string;
		email: string;
		role: string;
		reputation: number;
		isBlocked: boolean;
	}

	interface UserReportRow {
		id: number;
		title: string;
		status: string;
		createdAt: string | Date;
	}

	interface LedgerRow {
		id: number;
		role: string;
		points: number;
		state: string;
		reason: string | null;
		reportId: number | null;
		createdAt: string | Date;
	}

	interface VerificationRow {
		id: number;
		reportId: number;
		result: string;
		autoVerified: boolean;
		createdAt: string | Date;
	}

	interface RedemptionRow {
		id: number;
		voucherName: string;
		pointsSpent: number;
		createdAt: string | Date;
	}

	interface DetailRow {
		user: UserRow;
		reports: UserReportRow[];
		ledger: LedgerRow[];
		verifications: VerificationRow[];
		redemptions: RedemptionRow[];
	}

	let { data, form }: PageProps = $props();

	const detail = $derived((data.detail ?? null) as DetailRow | null);

	// Sukses lewat toast; error tampil sebagai banner yang persisten.
	$effect(() => {
		if (form?.ok && form?.message) toast.show(form.message);
	});

	// Tutup panel detail = kembali ke daftar dengan pencarian yang sama.
	const listHref = $derived(`/admin/pengguna${data.q ? `?q=${encodeURIComponent(data.q)}` : ''}`);

	function rowHref(id: number): string {
		const sep = data.q ? '&' : '?';
		return `${listHref}${sep}id=${id}`;
	}

	// Alamat aksi ikut membawa pencarian dan akun terpilih supaya tampilan tidak berubah setelah simpan.
	function actionHref(name: string, id: number): string {
		const params = new URLSearchParams();
		if (data.q) params.set('q', data.q);
		params.set('id', String(id));
		return `?${params.toString()}&/${name}`;
	}

	// --- Blokir / buka blokir akun ---
	let blockReason = $state('');
	let blockConfirmOpen = $state(false);
	let blockConfirmed = $state(false);
	let blockFormEl = $state<HTMLFormElement | null>(null);
	let blockError = $state('');

	const blockDialog = $derived(
		detail?.user.isBlocked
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
		const current = detail?.user.reputation ?? 0;
		return Math.max(0, Math.min(100, current + d));
	});

	const enhanceReputation: SubmitFunction = () => {
		return async ({ update }) => {
			await update({ reset: false });
		};
	};

	// Nilai form selalu mengikuti akun terpilih.
	$effect(() => {
		const user = detail?.user;
		if (!user) return;
		blockReason = '';
		blockError = '';
		blockConfirmOpen = false;
		deltaValue = undefined;
		repReason = '';
	});
</script>

<svelte:head>
	<title>Pengguna - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Pengguna"
		subtitle="Periksa reputasi, poin, dan status akun pengguna."
	/>

	{#if form?.message && !form?.ok}
		<div class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
			{form.message}
		</div>
	{/if}

	<FilterBar>
		<form method="GET" class="flex flex-1 flex-wrap items-end gap-3">
			<label class="filter-field" style="max-width: 420px">
				<span>Cari</span>
				<input name="q" value={data.q} placeholder="Nama atau email" />
			</label>
			<div class="flex items-end gap-2">
				<Button type="submit" size="sm">Terapkan</Button>
				<Button href="/admin/pengguna" size="sm" variant="secondary">Hapus filter</Button>
			</div>
		</form>
	</FilterBar>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell cards>
			<table>
				<thead>
					<tr>
						<th>Pengguna</th>
						<th>Reputasi</th>
						<th>Laporan</th>
						<th>Poin</th>
						<th>Status</th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as u (u.id)}
						<tr class={detail?.user.id === u.id ? 'bg-brand-50/40' : ''}>
							<td data-label="Pengguna">
								<a class="font-semibold break-words text-ink hover:text-brand-700" href={rowHref(u.id)}>{u.name}</a>
								<div class="text-xs break-words text-muted">{u.email}</div>
								<div class="text-[11px] text-muted">Peran: {roleLabel(u.role)}</div>
							</td>
							<td data-label="Reputasi" class="font-semibold text-ink tabular-nums">{u.reputation}</td>
							<td data-label="Laporan" class="tabular-nums">{u.reportCount}</td>
							<td data-label="Poin" class="text-xs tabular-nums">
								<div>
									<span class="font-semibold text-ink">{pointStateLabel('available')}</span>: {u.points.available}
								</div>
								<div class="text-muted">
									<span class="font-semibold">{pointStateLabel('pending')}</span>: {u.points.pending}
								</div>
							</td>
							<td data-label="Status">
								<span
									class="rounded-full px-2.5 py-1 text-[11px] font-bold {u.isBlocked
										? 'bg-rose-100 text-rose-700'
										: 'bg-emerald-100 text-emerald-800'}"
								>
									{u.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
								</span>
							</td>
						</tr>
					{:else}
						<tr>
							<td colspan="5" class="p-4">
								<EmptyState title="Tidak ada pengguna" description="Coba ubah kata kunci pencarian." />
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		<DetailDrawer open={Boolean(detail)} onclose={() => goto(listHref)}>
			<SectionCard
				title="Detail Pengguna"
				description="Profil, reputasi, dan riwayat pengguna terpilih."
				icon={Users}
				tone="sky"
				bodyClass="p-5 pt-3"
			>
				{#snippet action()}
					{#if detail}
						<Button href={listHref} variant="secondary" size="sm">Tutup</Button>
					{/if}
				{/snippet}

				{#if detail}
					{@const u = detail.user}
					<div class="space-y-4">
						<div class="rounded-2xl bg-surface p-4">
							<div class="font-bold break-words text-ink">{u.name}</div>
							<div class="text-sm break-words text-muted">{u.email}</div>
							<div class="mt-2 flex flex-wrap gap-2">
								<Chip tone="sky">Peran: {roleLabel(u.role)}</Chip>
								<Chip tone="amber">Reputasi: {u.reputation}</Chip>
								<Chip tone={u.isBlocked ? 'rose' : 'emerald'}>
									{u.isBlocked ? ACCOUNT_BLOCK_STATE.blocked : ACCOUNT_BLOCK_STATE.active}
								</Chip>
							</div>
						</div>

						<form
							method="POST"
							action={actionHref('toggleBlock', u.id)}
							use:enhance={enhanceBlock}
							class="space-y-2 rounded-2xl border border-line p-4"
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
							<Button
								type="submit"
								size="sm"
								full
								variant={u.isBlocked ? 'secondary' : 'danger'}
							>
								{u.isBlocked ? ACCOUNT_BLOCK_ACTIONS.unblock : ACCOUNT_BLOCK_ACTIONS.block}
							</Button>
						</form>

						<form
							method="POST"
							action={actionHref('adjustReputation', u.id)}
							use:enhance={enhanceReputation}
							class="space-y-3 rounded-2xl border border-line p-4"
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

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Riwayat laporan</div>
							<div class="max-h-56 space-y-2 overflow-auto">
								{#each detail.reports as r (r.id)}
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
						</div>

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Riwayat poin</div>
							<div class="max-h-56 space-y-2 overflow-auto">
								{#each detail.ledger as l (l.id)}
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
						</div>

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Verifikasi yang dilakukan</div>
							<div class="max-h-56 space-y-2 overflow-auto">
								{#each detail.verifications as v (v.id)}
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
						</div>

						<div>
							<div class="mb-2 text-sm font-bold text-ink">Penukaran voucher</div>
							<div class="max-h-56 space-y-2 overflow-auto">
								{#each detail.redemptions as rd (rd.id)}
									<div class="rounded-xl border border-line px-3 py-2 text-xs">
										<div class="font-semibold break-words text-ink">{rd.voucherName}</div>
										<div class="mt-1 text-muted tabular-nums">{formatNumber(rd.pointsSpent)} poin terpakai</div>
										<div class="text-muted tabular-nums">{formatDateTime(rd.createdAt)}</div>
									</div>
								{:else}
									<p class="text-xs text-muted">Belum ada penukaran voucher.</p>
								{/each}
							</div>
						</div>
					</div>
				{:else}
					<p class="py-4 text-sm text-muted">Pilih salah satu baris untuk melihat detail.</p>
				{/if}
			</SectionCard>
		</DetailDrawer>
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
