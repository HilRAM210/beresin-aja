/**
 * Kamus label kanonik (satu sumber untuk semua teks UI).
 * Referensi: docs/my-plans/02-plan-ui-ux-overhaul.md §3.2.
 *
 * Aturan: tidak ada label status/peran/aksi yang ditulis manual di halaman —
 * semua lewat helper di file ini (dipakai .svelte maupun string server).
 */

// ---------------------------------------------------------------------------
// Status laporan (reports.status)
// ---------------------------------------------------------------------------

export interface StatusEntry {
	/** Label lengkap (detail, judul, penjelasan). */
	label: string;
	/** Label pendek (badge, legenda peta, chip). */
	short: string;
	/** Satu kalimat penjelas untuk user awam. */
	description: string;
}

export const REPORT_STATUS: Record<string, StatusEntry> = {
	reported: {
		label: 'Dilaporkan',
		short: 'Dilaporkan',
		description: 'Menunggu pemeriksaan petugas.'
	},
	valid: {
		label: 'Laporan Sah',
		short: 'Sah',
		description: 'Sah dan siap dibersihkan.'
	},
	claimed: {
		label: 'Sedang Dibersihkan',
		short: 'Diklaim',
		description: 'Sudah diklaim pembersih.'
	},
	cleaned: {
		label: 'Menunggu Verifikasi',
		short: 'Menunggu Verifikasi',
		description: 'Pembersih sudah mengunggah bukti.'
	},
	verified_clean: {
		label: 'Terverifikasi Bersih',
		short: 'Selesai',
		description: 'Bukti dinyatakan bersih.'
	},
	invalid: {
		label: 'Tidak Sah',
		short: 'Tidak Sah',
		description: 'Ditolak saat pemeriksaan.'
	},
	rejected_after: {
		label: 'Bukti Ditolak',
		short: 'Bukti Ditolak',
		description: 'Bukti bersih tidak disetujui; laporan kembali dikerjakan.'
	},
	overdue_verification: {
		label: 'Lewat Tenggat Verifikasi',
		short: 'Lewat Tenggat',
		description: 'Melewati batas waktu verifikasi.'
	},
	expired: {
		label: 'Kedaluwarsa',
		short: 'Kedaluwarsa',
		description: 'Tidak dikerjakan sebelum batas waktu.'
	}
};

/** Label lengkap; status tak dikenal dikembalikan apa adanya (fallback jujur). */
export function statusLabel(status: string | null | undefined): string {
	if (!status) return '-';
	return REPORT_STATUS[status]?.label ?? status;
}

/** Label pendek untuk badge/legenda; fallback jujur. */
export function statusShort(status: string | null | undefined): string {
	if (!status) return '-';
	return REPORT_STATUS[status]?.short ?? status;
}

/** Satu kalimat penjelas; fallback jujur. */
export function statusDescription(status: string | null | undefined): string {
	if (!status) return '-';
	return REPORT_STATUS[status]?.description ?? status;
}

// ---------------------------------------------------------------------------
// State poin (point_ledger.state)
// ---------------------------------------------------------------------------

export const POINT_STATES: Record<string, string> = {
	pending: 'Menunggu',
	available: 'Tersedia',
	revoked: 'Dibatalkan'
};

export function pointStateLabel(state: string | null | undefined): string {
	if (!state) return '-';
	return POINT_STATES[state] ?? state;
}

// ---------------------------------------------------------------------------
// Peran akun & peran pada ledger poin
// ---------------------------------------------------------------------------

export const ROLES: Record<string, string> = {
	user: 'Warga',
	petugas: 'Petugas',
	admin: 'Admin'
};

export function roleLabel(role: string | null | undefined): string {
	if (!role) return '-';
	return ROLES[role] ?? role;
}

export const LEDGER_ROLES: Record<string, string> = {
	reporter: 'Pelapor',
	cleaner: 'Pembersih',
	verifier: 'Verifikator',
	redemption: 'Tukar voucher'
};

export function ledgerRoleLabel(role: string | null | undefined): string {
	if (!role) return '-';
	return LEDGER_ROLES[role] ?? role;
}

// ---------------------------------------------------------------------------
// Tingkat volume sampah (bracket)
// ---------------------------------------------------------------------------

export const VOLUME_LEVELS: Record<string, string> = {
	ringan: 'Ringan',
	sedang: 'Sedang',
	berat: 'Berat'
};

export const VOLUME_LEVEL_CONCEPT = 'Tingkat volume sampah';

/** Label untuk kasus estimasi AI gagal (needs_manual_bracket). */
export const VOLUME_LEVEL_PENDING = 'Butuh penentuan tingkat';

export function volumeLevelLabel(bracket: string | null | undefined): string {
	if (!bracket) return '-';
	return VOLUME_LEVELS[bracket] ?? bracket;
}

// ---------------------------------------------------------------------------
// Relasi laporan (duplicate / recurrence)
// ---------------------------------------------------------------------------

export const RELATIONS: Record<string, string> = {
	duplicate: 'Duplikat',
	recurrence: 'Laporan Berulang'
};

export function relationLabel(type: string | null | undefined): string {
	if (!type) return '-';
	return RELATIONS[type] ?? type;
}

// ---------------------------------------------------------------------------
// Stage foto bukti
// ---------------------------------------------------------------------------

export const PHOTO_STAGES: Record<string, { label: string; short: string }> = {
	before_reporter: { label: 'Foto Awal', short: 'Awal' },
	before_cleaner: { label: 'Foto Sebelum Dibersihkan', short: 'Sebelum' },
	after: { label: 'Foto Sesudah Dibersihkan', short: 'Sesudah' }
};

export function photoStageLabel(stage: string | null | undefined): string {
	if (!stage) return '-';
	return PHOTO_STAGES[stage]?.label ?? stage;
}

export function photoStageShort(stage: string | null | undefined): string {
	if (!stage) return '-';
	return PHOTO_STAGES[stage]?.short ?? stage;
}

// ---------------------------------------------------------------------------
// Aksi audit (audit_log.action) — dipakai Riwayat Aksi petugas & admin
// ---------------------------------------------------------------------------

export const AUDIT_ACTIONS: Record<string, string> = {
	INVALID_REPORT: 'Menandai laporan tidak sah',
	UPDATE_STATUS: 'Mengubah status laporan',
	AUTO_TRIAGE_SLA: 'Menyetujui otomatis setelah batas pemeriksaan',
	REPAIR_REJECTED_PHOTOS: 'Perbaikan arsip bukti ditolak',
	SET_MANUAL_BRACKET: 'Menetapkan tingkat volume',
	CLAIM_REPORT: 'Mengklaim laporan',
	VERIFY_REPORT: 'Memverifikasi kebersihan',
	BLOCK_USER: 'Memblokir akun',
	UNBLOCK_USER: 'Membuka blokir akun',
	UPDATE_REPUTATION: 'Mengubah reputasi',
	UPDATE_CONFIG: 'Mengubah konfigurasi',
	ADD_VOUCHER_STOCK: 'Menambah stok voucher',
	VOUCHER_DISABLE: 'Menonaktifkan voucher',
	CREATE_VOUCHER: 'Membuat voucher',
	UPDATE_VOUCHER: 'Mengubah voucher',
	DELETE_VOUCHER: 'Menghapus voucher',
	OVERRIDE_RELATION: 'Mengubah relasi laporan',
	TAKEDOWN_PHOTO: 'Menurunkan foto',
	AUTO_VERIFY_DECISION: 'Keputusan verifikasi otomatis',
	SAMPLING_DECISION: 'Keputusan pemeriksaan sampel',
	CREATE_PETUGAS: 'Membuat akun petugas',
	UPDATE_PETUGAS: 'Mengubah akun petugas',
	CREATE_ADMIN: 'Membuat akun admin'
};

export function auditActionLabel(action: string | null | undefined): string {
	if (!action) return '-';
	return AUDIT_ACTIONS[action] ?? action;
}

// ---------------------------------------------------------------------------
// Hasil verifikasi (verifications.result)
// ---------------------------------------------------------------------------

export const VERIFY_RESULTS: Record<string, string> = {
	clean: 'Dinyatakan bersih',
	rejected_after: 'Bukti ditolak',
	auto_verified: 'Diverifikasi otomatis'
};

export function verifyResultLabel(result: string | null | undefined): string {
	if (!result) return '-';
	return VERIFY_RESULTS[result] ?? result;
}

// ---------------------------------------------------------------------------
// Entitas audit (audit_log.entity) — dipakai filter & kolom Riwayat Aktivitas
// ---------------------------------------------------------------------------

export const AUDIT_ENTITIES: Record<string, string> = {
	report: 'Laporan',
	user: 'Pengguna',
	app_config: 'Konfigurasi',
	voucher: 'Voucher',
	voucher_code: 'Kode voucher',
	report_photo: 'Foto laporan',
	auto_verify_audit: 'Pemeriksaan otomatis',
	point_ledger: 'Poin'
};

export function auditEntityLabel(entity: string | null | undefined): string {
	if (!entity) return '-';
	return AUDIT_ENTITIES[entity] ?? entity;
}

// ---------------------------------------------------------------------------
// Status pemblokiran akun (users.is_blocked) — SATU kosakata untuk semua role
// ---------------------------------------------------------------------------

export const ACCOUNT_BLOCK_STATE: Record<string, string> = {
	blocked: 'Diblokir',
	active: 'Aktif'
};

export const ACCOUNT_BLOCK_ACTIONS = {
	block: 'Blokir Akun',
	unblock: 'Buka Blokir'
} as const;

// ---------------------------------------------------------------------------
// Jenis voucher — satu sumber untuk label (form admin) & ikon (tampilan user).
// ---------------------------------------------------------------------------

export const VOUCHER_KINDS: Record<string, string> = {
	makanan: 'Makanan',
	transportasi: 'Transportasi',
	pulsa: 'Pulsa',
	belanja: 'Belanja',
	lainnya: 'Lainnya'
};

/** Alias data lama → jenis kanonik. */
const VOUCHER_KIND_ALIASES: Record<string, string> = {
	gojek: 'transportasi'
};

/** Jenis kanonik dari nilai tersimpan (mendukung alias data lama). */
export function canonicalVoucherKind(kind: string | null | undefined): string {
	if (!kind) return 'lainnya';
	return VOUCHER_KIND_ALIASES[kind] ?? kind;
}

export function voucherKindLabel(kind: string | null | undefined): string {
	if (!kind) return '-';
	const canonical = canonicalVoucherKind(kind);
	return VOUCHER_KINDS[canonical] ?? kind.charAt(0).toUpperCase() + kind.slice(1);
}

// ---------------------------------------------------------------------------
// Label tenggat (dipakai DeadlineChip & teks sisa waktu)
// ---------------------------------------------------------------------------

export const DEADLINE_LABELS: Record<string, string> = {
	triage: 'Batas triase',
	claim: 'Batas klaim',
	verification: 'Batas verifikasi',
	autoVerify: 'Verifikasi otomatis',
	expiry: 'Batas kedaluwarsa'
};
