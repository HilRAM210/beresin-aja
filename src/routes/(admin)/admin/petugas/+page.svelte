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

	<SectionCard
		title="Daftar Akun"
		description="Akun petugas dan admin beserta beban kerjanya."
		icon={Users}
		tone="sky"
		bodyClass="px-0 pt-2 pb-0"
	>
		{#snippet action()}
			<Chip tone="neutral">{data.staff.length} akun</Chip>
		{/snippet}
		<TableShell bare>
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
						<tr>
							<td>
								<div class="font-semibold text-ink">{person.name} {person.id === data.me.id ? '(Anda)' : ''}</div>
								<div class="text-xs text-muted">{person.email}</div>
							</td>
							<td>
								<Chip tone={person.role === 'admin' ? 'violet' : 'sky'}>{person.role}</Chip>
							</td>
							<td>
								<form method="POST" action="?/update" class="flex gap-2">
									<input type="hidden" name="id" value={person.id} />
									<input name="name" value={person.name} class="w-36 rounded-xl border border-line px-2 py-2 text-xs" required />
									<input name="area" value={person.area ?? ''} placeholder="Area" class="w-32 rounded-xl border border-line px-2 py-2 text-xs" />
									<button class="rounded-xl border border-line px-3 py-2 text-xs font-bold hover:bg-surface" type="submit">Simpan</button>
								</form>
							</td>
							<td class="text-xs text-muted tabular-nums">
								<div>Claim aktif: <span class="font-semibold text-ink">{person.activeClaims}</span></div>
								<div>Verifikasi: <span class="font-semibold text-ink">{person.verificationCount}</span></div>
							</td>
							<td>
								<span class="rounded-full px-2.5 py-1 text-[11px] font-bold {person.isBlocked ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800'}">
									{person.isBlocked ? 'Nonaktif' : 'Aktif'}
								</span>
							</td>
							<td>
								<form method="POST" action="?/toggleBlock" class="space-y-2">
									<input type="hidden" name="id" value={person.id} />
									<input name="reason" placeholder="Alasan (wajib)" class="w-44 rounded-xl border border-line px-2 py-2 text-xs" required />
									<button
										type="submit"
										class="rounded-xl border px-3 py-2 text-xs font-bold {person.isBlocked ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-rose-200 text-rose-700 hover:bg-rose-50'}"
									>
										{person.isBlocked ? 'Aktifkan kembali' : 'Nonaktifkan'}
									</button>
								</form>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</TableShell>
	</SectionCard>
</div>
