# Plan Role: User / Warga (Pelapor, Pembersih, Verifikator)

Patokan UI: `docs/prototype-user.html` (mobile-first, max 430px, bottom nav, font Plus Jakarta Sans).
Sumber aturan: `docs/PRD.md` §2.1–§2.4. Satu akun bisa jadi pelapor di laporan A, pembersih di laporan B, verifikator di laporan C — tapi tidak pernah dua peran dalam laporan yang sama (kecuali petugas, lihat `02-role-petugas.md`).

> Catatan: layar Notifikasi di prototype tidak masuk MVP (PRD menaruh notifikasi di v1.1). Tombolnya bisa disembunyikan atau menampilkan feed read-only sederhana tanpa push.

---

## 1. Route & Layar

| Route | Layar (prototype) | Akses |
| --- | --- | --- |
| `/login`, `/register`, `/auth/google/callback` | *(baru, gaya prototype)* | publik |
| `/` | Beranda (`screen-beranda`) | login |
| `/laporan` | Peta Laporan (`screen-laporan`) | login |
| `/laporan/buat` | Buat Laporan (`screen-buat`) | login |
| `/laporan/[id]` | Detail Laporan (`screen-detail`) | login |
| `/profil` | Profil (`screen-profil`) | login |
| `/voucher` | Tukar Voucher (`screen-voucher`) | login |

Bottom nav mengikuti prototype: Beranda · Laporan · (+ Buat Laporan) · Voucher · Profil. "Mode demo" role-switcher di prototype **tidak dibuat**; UI menampilkan aksi sesuai peran user pada laporan tersebut dari data server.

---

## 2. Auth & Profil

### 2.1 Login / Register (layar baru)

- Register: nama, email, password (min 8, validasi valibot) → hash Argon2id → akun `role = user`, `reputation = 50` (`reputation_initial`).
- Login email+password; rate-limit percobaan (mis. 5 gagal / 15 menit / akun).
- Tombol **Lanjutkan dengan Google** → OAuth2 authorization code → userinfo → linking aturan PRD:
  - email Google terverifikasi + belum ada akun → buat akun (`google_sub` terisi, tanpa password).
  - sudah ada akun manual dengan email sama → link `google_sub` ke akun itu (1 email = 1 akun).
  - akun `is_blocked` → tolak login dengan pesan jelas (AC blokir user).
- Session: cookie `sid` httpOnly+Secure+SameSite=Lax, tabel `sessions`; logout hapus cookie + sesi.

### 2.2 Profil (`/profil`)

- Header profil: nama, email, role badge, reputasi (bar 0–100 sesuai prototype).
- Kartu poin: **Tersedia** (agregasi ledger `available`) dan **Pending** (agregasi `pending`), dengan rincian per peran (pelapor/pembersih/verifikator).
- Riwayat kontribusi: list dari `point_ledger` + laporan terkait (status, peran, +poin, state). Halaman "Lihat semua" → `/profil/riwayat`.
- Pengaturan: akun & keamanan (ganti password, link/unlink Google — minimal ganti password), bantuan, keluar.

---

## 3. Melaporkan Sampah (`/laporan/buat`)

### 3.1 Alur (urutan di prototype dipertahankan: Foto → Lokasi → Detail → Estimasi AI)

1. **Foto**: 1–N foto (≤ `max_photos_per_report` per stage, ≤ `max_photo_size_mb`, jpeg/png/webp). Input dari kamera (`capture="environment"`) atau galeri **diperbolehkan untuk foto laporan awal**; EXIF GPS dibaca sebagai cross-check bila ada (bukan sumber utama — PRD §2.2).
2. **Lokasi**: GPS perangkat saat lapor = sumber utama. Pin bisa digeser di map ≤ `pin_drag_max_m` (100 m) dari GPS. Bila di luar polygon Banten → **ditolak** dengan pesan jelas (bukan error mentah).
3. **Detail**: judul, deskripsi, kategori sampah opsional.
4. **Estimasi AI**: tampil `Estimasi AI` (`bracket_ai` + confidence). Bila AI gagal → tampilkan state `needs_manual_bracket` ("Estimasi belum tersedia — petugas akan menentukan saat triase"), laporan tetap terkirim (AC: AI tidak memblokir alur).

### 3.2 Validasi Server (semua wajib di server, bukan hanya client)

- Semua foto berada dalam `photo_radius_m` dari titik laporan (jarak titik ke titik, bukan klaim EXIF).
- Koordinat dalam polygon Banten (point-in-polygon GeoJSON).
- Rate-limit pembuatan laporan (mis. 10 / jam / user).

### 3.3 Hasil & Poin

- Status awal `REPORTED`; masuk list & map. Poin pelapor `point_reporter` masuk `point_ledger` **`pending`** saat laporan dibuat.
- Deteksi duplicate otomatis: laporan lain dalam `duplicate_radius_m` + `duplicate_window_hours` → `relation_type = duplicate`, `duplicate_of_id` ke laporan utama; poin pelapor duplikat langsung `revoked` (hanya pelapor utama berhak). Tampilkan info "Laporan serupa sudah ada" dengan tautan ke laporan utama.
- Recurrence: bila ada laporan terdahulu di titik yang sama yang sudah `CLEANED`/`VERIFIED_CLEAN` → `relation_type = recurrence` (sinyal, bukan sanksi).
- Modal konfirmasi seperti prototype: "Laporan terkirim — masuk sebagai REPORTED, menunggu triage petugas. Poin +10 (pending) cair setelah verified clean."

---

## 4. Jelajah Laporan (`/laporan` + Beranda)

- **Map + list** (dua tab/segmented sesuai prototype): pin warna per status (claimed dibedakan jelas).
- Default urutan: terdekat dari posisi user (GPS browser); filter radius (opsional) + filter status.
- **Laporan ter-claim**: badge jelas "Sudah di-claim, cari yang lain"; tombol claim disembunyikan/nonaktif (AC: default tidak bisa diklik untuk claim).
- Kartu list: foto, judul, jarak, status chip, bracket AI (mis. "Sedang · 79%"), waktu.
- Beranda: sapaan, ringkasan poin (available + pending), quick stats (laporan dibuat, lokasi dibersihkan, skor reputasi), map preview "Laporan di sekitarmu", CTA "Foto, lapor, dapat poin."

---

## 5. Detail Laporan & Aksi per Status (`/laporan/[id]`)

Layout prototype dipertahankan: status chip, foto, judul, meta, deskripsi, "Lokasi & radius", "Status & timeline", "Before / After", blok "Aksi tersedia".

Aturan aksi (dihitung server berdasarkan `locals.user` + status + relasi peran):

| Status | Aksi untuk user biasa |
| --- | --- |
| `REPORTED` | "Lihat & pantau" (menunggu triage; tampilkan sisa waktu SLA triage) |
| `VALID` | **Klaim & Bersihkan** (kecuali laporan milik sendiri — AC: tidak bisa klaim laporan sendiri; kecuali duplikat yang bukan laporan utama) |
| `CLAIMED` | Tidak ada aksi (badge "Sudah di-claim"); pemegang claim melihat tombol lanjutan (lihat §6) |
| `CLEANED` | **Verifikasi Kebersihan** untuk user yang eligible (lihat §7); selain itu "Menunggu verifikasi" |
| `OVERDUE_VERIFICATION` | Sama seperti `CLEANED` (verifikator user tetap boleh memutuskan — PRD §2.3) + info "Masuk antrian petugas" |
| `VERIFIED_CLEAN` | Ringkasan poin & konfirmasi bracket final; badge `auto_verified` bila ada |
| `INVALID` / `EXPIRED` | Penjelasan hasil triage/expiry |
| (kembali `VALID` setelah `REJECTED_AFTER`) | Timeline menampilkan penolakan sebelumnya + tombol claim tersedia lagi |

Timeline: dibuat → triage → diklaim → before/after → verifikasi (termasuk hasil `rejected_after` dari tabel `verifications`, flag `auto_verified`) → selesai.

---

## 6. Membersihkan (Flow Pembersih — user login biasa)

1. **Klaim**: tombol "Klaim & Bersihkan" → modal konfirmasi (isi prototype) → status `CLAIMED`, `claimed_expires_at = now + claim_timeout_hours` (24 jam). Gagal bila sudah diklaim lain (race aman). Tampil hitung mundur + info "Claim kedaluwarsa → laporan kembali ke daftar".
2. **Saat tiba di lokasi — foto BEFORE versi pembersih** (wajib, PRD §2.2):
   - **In-app camera** (`getUserMedia` + capture, atau input `capture` yang diproses server): galeri **ditolak** untuk stage `before_cleaner` dan `after`.
   - GPS + `captured_at` dicatat **server** (waktu unggah), jarak ke titik laporan ≤ `photo_radius_m`. Multifoto diperbolehkan.
   - Foto ini sumber nilai fixed: `bracket_cleaner` = estimasi AI dari foto before pembersih (panggilan AI ke-2, bila gagal `needs_manual_bracket`).
3. **Foto AFTER** (wajib): in-app camera, GPS+timestamp server, radius ≤ `photo_radius_m`, multifoto semua dalam radius, galeri ditolak. Maks. sejak before → after wajar (`auto_verify_max_span_hours`, 24 jam) — selisih besar tetap boleh unggah tapi mematikan kelayakan auto-verify.
4. Setelah after terunggah → status `CLEANED`; poin pembersih masuk ledger `pending` (besaran = `bracket_cleaner` × pengali; final dikonfirmasi verifikator saat verifikasi).
5. UI "Tugas saya" ringan di profil/detail untuk laporan yang sedang `CLAIMED` oleh user.

---

## 7. Verifikasi Hybrid (Flow Verifikator User)

Modal "Verifikasi kebersihan" (sesuai prototype): lihat foto before/after + peta lokasi, lalu:

1. **Check-in GPS**: saat membuka aksi verifikasi, lokasi user dicatat server. Syarat eligibility (dicek server):
   - jarak ≤ `verifier_checkin_radius_m` (500 m) ke titik laporan;
   - jarak ≤ `verifier_max_distance_m` (5 km);
   - reputasi ≥ `verifier_min_reputation` (60);
   - bukan pelapor dan bukan pembersih laporan itu.
   - Tidak eligible → tombol nonaktif dengan penjelasan syaratnya.
2. **Konfirmasi bracket final**: dropdown `ringan|sedang|berat`, default = `bracket_cleaner`/`bracket_ai`. Kenaikan di atas `bracket_ai` pelapor wajib dikonfirmasi & dibatasi cap (`bracket_cap_step` = 1 bracket). Bila laporan `needs_manual_bracket`, verifikator **wajib** mengisi bracket final (AC §3: auto-verify tidak berjalan tanpa bracket final).
3. Keputusan:
   - **`VERIFIED_CLEAN`** (`result = clean`): semua poin pending laporan → `available` (pelapor, pembersih sesuai bracket final, verifikator `point_verifier`); reputasi pelapor +`reputation_delta_clean`.
   - **`REJECTED_AFTER`** (`result = rejected_after`): laporan kembali `VALID`, claim dibatalkan, poin pending pembersih `revoked`, reputasi pembersih −`reputation_delta_rejected_after`. Poin pelapor tetap `pending`.
4. Catatan untuk petugas (opsional, isi `verifyNote` seperti prototype).

---

## 8. Poin & Voucher

### 8.1 Mesin poin (terlihat di UI)

- Status poin per laporan: `pending` → `available` (saat `VERIFIED_CLEAN`) atau `revoked`.
- Pada laporan `auto_verified`: badge "Verifikasi otomatis" + poin pembersih cair 70% (`auto_verify_point_ratio`); sisanya "menunggu audit admin" (tetap `pending`).

### 8.2 Voucher (`/voucher`)

- Katalog: nama, jenis (`makanan|gojek|...`), harga poin, stok tersedia.
- **Tukar**: modal konfirmasi (prototype) → aksi server atomik:
  1. cek saldo `available` ≥ harga;
  2. kunci 1 `voucher_codes` berstatus `tersedia` (row lock) → set `tertukar` + `redeemed_by`;
  3. debit poin dicatat sebagai baris `point_ledger` `role = redemption` dengan `points` negatif (state `available`);
  4. insert `redemptions`.
  - Gagal: "Stok habis" / "Poin tidak cukup" tanpa perubahan apa pun. 1 kode = 1 redemption (unique).
- **Hasil**: tampilkan kode voucher + instruksi; riwayat penukaran (`/voucher/riwayat`) berisi kode, waktu, status (`tersedia` → `tertukar`).
- Hanya saldo `available` yang bisa ditukar; user `is_blocked` tidak bisa redeem (dan tidak bisa login).

---

## 9. Pemetaan ke Acceptance Criteria PRD

| AC PRD | Titik implementasi |
| --- | --- |
| 1 email = 1 akun, Argon2id, sesi httpOnly | §2.1 |
| User terblokir tidak bisa login/lapor/claim/verifikasi/redeem | guard `hooks.server` + cek `is_blocked` di tiap aksi |
| GPS utama, EXIF cross-check, geser pin ≤100 m, gate Banten, radius semua foto, AI bracket, list terdekat | §3 |
| Poin pelapor `pending` → cair saat `VERIFIED_CLEAN`; `INVALID` batal + reputasi turun | §3.3, §5 (00-overview §7) |
| Claim eksklusif + timeout 24 jam + tidak bisa klaim laporan sendiri + badge ter-claim | §4, §6 |
| Before pembersih wajib in-app + radius + multifoto; after in-app ditolak galeri; after → `CLEANED` | §6 |
| Verifikator: check-in radius 500 m, reputasi 60, bukan pelapor/pembersih; `VERIFIED_CLEAN`/`REJECTED_AFTER`; konfirmasi bracket final + cap | §7 |
| Overdue tidak menghukum pembersih; auto-verify parsial + flag; sampah baru = recurrence | §5, §8.1 (lihat `02` untuk sisi petugas) |
| Poin per peran 10/20-35-50/5; reputasi 0–100 awal 50 | `00-overview §1.1` |
| Voucher stok manual, redeem atomik 1 kode 1× | §8.2 |

## 10. Test Cases Prioritas (user)

1. Lapor dengan foto+GPS valid → `REPORTED`, poin 10 `pending`, muncul di list terdekat.
2. Lapor di luar Banten → ditolak dengan pesan jelas.
3. Semua foto dalam radius; 1 foto jauh → seluruh laporan ditolak validasinya.
4. Klaim laporan sendiri → ditolak. Klaim laporan yang sudah diklaim lain → gagal "sudah diklaim".
5. Claim lewat 24 jam → otomatis `VALID` lagi.
6. Unggah after dari galeri → ditolak; after in-app dalam radius → `CLEANED`, poin pembersih `pending`.
7. Verifikasi oleh pelapor/pembersih → ditolak; oleh user reputasi 55 → ditolak dengan penjelasan.
8. `VERIFIED_CLEAN` → semua poin cair ke `available`; `REJECTED_AFTER` → laporan `VALID`, poin pembersih `revoked`.
9. Redeem: saldo kurang → gagal; 2 user rebutan kode terakhir → hanya 1 sukses.
10. User diblokir → tidak bisa login; sesi aktif langsung ditolak.
