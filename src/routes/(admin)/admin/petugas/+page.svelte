<script lang="ts">
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import Button from '#lib/components/ui/Button.svelte';
	import Field from '#lib/components/ui/Field.svelte';
	import SectionCard from '#lib/components/ui/SectionCard.svelte';
	import TableShell from '#lib/components/ui/TableShell.svelte';
	import Chip from '#lib/components/ui/Chip.svelte';
	import { UserPlus, Users } from '@lucide/svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const selected = $derived(
		data.selectedId ? (data.staff.find((p) => p.id === data.selectedId) ?? null) : null
	);
</script>

<svelte:head>
	<title>Petugas & Admin - Beresin Aja</title>
</svelte:head>

<div class="space-y-5">
	<PageHeader
		eyebrow="Manajemen"
		title="Petugas & Akun Admin"
		subtitle="Kelola akun petugas/admin, area, dan status aktif. Minimal satu admin aktif wajib ada."
	/>

	{#if form?.message}
		<div class="rounded-2xl border px-4 py-3 text-sm font-semibold {form?.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'}">
			{form.message}
		</div>
	{/if}

	<SectionCard
		title="Tambah Akun"
		description="Buat akun petugas atau admin. Password awal minimal 8 karakter."
		icon={UserPlus}
		tone="brand"
		bodyClass="p-5 pt-3"
	>
		<form method="POST" action="?/create" class="grid gap-4 md:grid-cols-2">
			<Field label="Nama"><input name="name" required placeholder="Nama lengkap" /></Field>
			<Field label="Email"><input name="email" type="email" required placeholder="nama@email.com" /></Field>
			<Field label="Area tugas (opsional)"><input name="area" placeholder="Mis. Serang Kota" /></Field>
			<Field label="Peran">
				<select name="role">
					<option value="petugas">Petugas</option>
					<option value="admin">Admin</option>
				</select>
			</Field>
			<Field label="Password awal"><input name="password" type="password" minlength="8" required placeholder="Min 8 karakter" /></Field>
			<div class="flex items-end">
				<Button type="submit">Buat akun</Button>
			</div>
		</form>
	</SectionCard>

	<div class="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_400px]">
		<TableShell stickyFirst class="min-w-0">
			<table>
				<thead>
					<tr>
						<th>Nama</th>
						<th>Role</th>
						<th>Area</th>
						<th>Beban kerja</th>
						<th>Status</th>
						<th>Aksi</th>
					</tr>
				</thead>
				<tbody>
					{#each data.staff as person (person.id)}
						<tr class={selected?.id === person.id ? 'bg-brand-50/40' : ''}>
							<td>
								<div class="font-semibold text-ink">{person.name} {person.id === data.me.id ? '(Anda)' : ''}</div>
								<div class="text-xs text-muted">{person.email}</div>
							</td>
							<td>
								<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{person.role}</Chip>
							</td>
							<td class="text-xs text-muted">{person.area ?? '-'}</td>
							<td class="text-xs text-muted tabular-nums">
								<div>Claim aktif: <span class="font-semibold text-ink">{person.activeClaims}</span></div>
								<div>Verifikasi: <span class="font-semibold text-ink">{person.verificationCount}</span></div>
							</td>
							<td>
								<span class="rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap {person.isBlocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
									{person.isBlocked ? 'Nonaktif' : 'Aktif'}
								</span>
							</td>
							<td>
								<Button href={`/admin/petugas?id=${person.id}`} variant="secondary" size="sm">Kelola</Button>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>

		{#if selected}
			{@const person = selected}
			<SectionCard
				title={person.name}
				description={person.email}
				icon={Users}
				tone="brand"
				bodyClass="p-5 pt-3"
				class="order-first min-w-0 2xl:order-none"
			>
				{#snippet action()}
					<Button href="/admin/petugas" variant="secondary" size="sm">Tutup</Button>
				{/snippet}

				<div class="flex flex-wrap items-center gap-2">
					<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{person.role}</Chip>
					<span class="rounded-full px-2.5 py-1 text-[11px] font-bold whitespace-nowrap {person.isBlocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
						{person.isBlocked ? 'Nonaktif' : 'Aktif'}
					</span>
					<Chip tone="neutral">Claim aktif: {person.activeClaims}</Chip>
					<Chip tone="neutral">Verifikasi: {person.verificationCount}</Chip>
				</div>

				<form method="POST" action="?/update" class="mt-4 space-y-3">
					<input type="hidden" name="id" value={person.id} />
					<div class="text-sm font-bold text-ink">Ubah data akun</div>
					<Field label="Nama"><input name="name" value={person.name} required /></Field>
					<Field label="Area tugas (opsional)"><input name="area" value={person.area ?? ''} placeholder="Mis. Serang Kota" /></Field>
					<Button type="submit" size="sm">Simpan perubahan</Button>
				</form>

				<form method="POST" action="?/toggleBlock" class="mt-4 space-y-3 rounded-2xl border border-line p-4">
					<input type="hidden" name="id" value={person.id} />
					<div class="text-sm font-bold text-ink">{person.isBlocked ? 'Aktifkan kembali akun' : 'Nonaktifkan akun'}</div>
					<Field label="Alasan (wajib)"><input name="reason" required placeholder="Alasan audit" /></Field>
					<Button type="submit" size="sm" variant={person.isBlocked ? 'secondary' : 'danger'}>
						{person.isBlocked ? 'Aktifkan kembali' : 'Nonaktifkan'}
					</Button>
				</form>
			</SectionCard>
		{:else}
			<SectionCard
				title="Kelola Akun"
				description="Pilih akun di tabel untuk mengubah data atau menonaktifkan."
				icon={Users}
				tone="sky"
				bodyClass="p-5 pt-3"
				class="hidden min-w-0 2xl:block"
			>
				<p class="py-4 text-sm text-muted">Klik <span class="font-semibold text-ink">Kelola</span> pada salah satu akun.</p>
			</SectionCard>
		{/if}
	</div>
</div>
