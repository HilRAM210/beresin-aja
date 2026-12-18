# Plan Role: Admin

Patokan UI: `docs/prototype-admin.html` (sidebar, panel, tabel, stat card, Chart.js tren & komposisi status).
Sumber aturan: `docs/PRD.md` §2.1–§2.4 (bagian petugas & admin), §4.4, §5.

Akses: `role = admin` untuk seluruh panel. **Role `admin` dan `superadmin` PRD dilebur jadi satu role `admin`** dengan seluruh hak: kelola petugas & akun admin lain, statistik, blokir user, voucher, audit log, sampling audit, seluruh `app_config` (termasuk `auto_verify_enabled` dan konfigurasi sensitif), serta penyesuaian manual reputasi. Semua aksi admin dicek role di server (bukan hanya menyembunyikan menu).

---

## 1. Route & Layar

| Route | Layar (prototype) | Isi |
| --- | --- | --- |
| `/admin` | Dashboard (`page-dashboard`) | KPI pilot, tren, komposisi status, perlu perhatian |
| `/admin/laporan` | Laporan (`page-laporan`) | manajemen laporan + ubah status + relasi |
| `/admin/pengguna` | Pengguna (`page-pengguna`) | reputasi, poin, blokir |
| `/admin/petugas` | Petugas (`page-petugas`) | CRUD petugas + akun admin + beban kerja |
| `/admin/voucher` | Voucher (`page-voucher`) | katalog + stok kode |
| `/admin/konfigurasi` | Konfigurasi (`page-konfigurasi`) | `app_config` |
| `/admin/audit` | Audit Log (`page-audit`) | jejak aksi |
| `/admin/sampling` | *(baru)* | sampling audit auto-verify |
| `/admin/hotspot` | *(baru)* | titik recurrence (info Dinas) |

---

## 2. Dashboard (`/admin`)

Mengikuti layout prototype ("Wilayah Operasional", "Tren Laporan", "Laporan Terbaru", "Komposisi Status", "Perlu Perhatian") + KPI pilot PRD §1:

- **KPI pilot Banten** (kartu):
  - % laporan valid terverifikasi bersih ≤48 jam sejak `VALID` (target ≥70%).
  - % laporan buruh (invalid yang lolos triage) (target <5%).
  - Akurasi bracket AI vs final (golden set) — tampil bila data evaluasi ada.
  - % voucher double-redeem (target 0).
  - Poin cair tanpa `VERIFIED_CLEAN` (target 0) + **proporsi `auto_verified`** (dipantau; ambang ditetapkan admin).
  - Jumlah laporan `CLEANED` menggantung > `verification_overdue_hours + auto_verify_hours` (target 0).
- "Tren Laporan": chart per hari/minggu (Chart.js, gaya prototype).
- "Komposisi Status": donut per status (termasuk `OVERDUE_VERIFICATION`, `EXPIRED`).
- "Perlu Perhatian": laporan lewat SLA triage, `OVERDUE_VERIFICATION`, laporan `auto_verified` belum disampling, laporan `needs_manual_bracket` lama.
- Peta Banten (sama dengan petugas) untuk konteks wilayah.

---

## 3. Manajemen Laporan (`/admin/laporan`)

- Tabel + pencarian + filter status **lengkap** (9 status PRD, termasuk `OVERDUE_VERIFICATION` & `EXPIRED`) + filter flag `auto_verified` & `needs_manual_bracket`.
- Detail laporan (modal/panel): foto semua stage, timeline, ledger poin terkait, verifikasi (termasuk auto), relasi duplicate/recurrence.
- **Ubah status manual** (override, dengan alasan wajib + audit log): mis. membatalkan claim macet, menutup laporan, mengubah status hasil triage. Semua lewat service `state.ts` (guard dasar tetap berlaku).
- **Relasi duplicate/recurrence**:
  - Lihat relasi yang otomatis terdeteksi (radius + jendela waktu).
  - Override admin: set/ubah `duplicate_of_id`, `related_report_id`, `relation_type`; konsekuensi poin pelapor duplikat (poin `revoked` untuk pelapor non-utama) ditampilkan sebelum konfirmasi.
- **Takedown foto** (privasi PRD §5.2): foto wajah/plat → foto disembunyikan (status `disabled` di `report_photos` atau flag), alasan + audit log.

---

## 4. Pengguna (`/admin/pengguna`)

- Tabel (sesuai prototype): pengguna, email, reputasi, jumlah laporan, poin (available/pending), status.
- Detail user: riwayat laporan, ledger poin, verifikasi yang dilakukan, redemptions.
- **Blokir / buka blokir** (alasan wajib + audit log `BLOCK_USER`): user terblokir tidak bisa login, melapor, claim, verifikasi, redeem (guard server).
- Reputasi: tampil riwayat delta; **penyesuaian manual reputasi** diperbolehkan untuk admin (audit log).

---

## 5. Manajemen Petugas & Akun Admin (`/admin/petugas`)

- Tabel: petugas, email, area, tugas aktif, jumlah verifikasi, status (mengikuti prototype).
- **CRUD petugas**: tambah (nama, email, area, status — modal prototype) → akun `role = petugas` (password sementara via email / set saat first login), edit, nonaktifkan (soft-delete → tidak bisa login, riwayat tetap ada).
- **Akun admin**: admin bisa menambah/menonaktifkan akun admin lain dari halaman yang sama (semua hak setara); akun admin pertama berasal dari seed CLI. Tidak ada role di atas admin.
- Beban kerja: antrean per petugas untuk distribusi tugas.

---

## 6. Voucher (`/admin/voucher`)

- **Katalog**: tambah/edit/nonaktifkan voucher (nama, jenis `makanan|gojek|...`, harga poin, aktif).
- **Stok kode** (panel "Tambah Stok Kode" prototype): pilih voucher, tempel kode per baris → insert `voucher_codes` (`tersedia`); validasi duplikat kode; audit log `ADD_VOUCHER_STOCK`.
- Tabel stok: total kode, `tersedia`, `tertukar`, `expired`, `disabled` + ekspor CSV (opsional).
- Aturan: kode unik global; 1 kode = 1 `redemptions` (unique constraint); expiry kode (config, opsional) → job cron menandai `expired`.

---

## 7. Konfigurasi (`/admin/konfigurasi`)

Mengikuti 4 panel prototype, ditambah panel **Auto-Verify & Hotspot** (revisi PRD §4.4):

| Panel | Key `app_config` | Default |
| --- | --- | --- |
| Poin & Reputasi | `point_reporter`, `point_cleaner_{ringan,sedang,berat}`, `point_verifier`, `reputation_initial`, `reputation_delta_{clean,invalid,rejected_after}` | 10 / 20-35-50 / 5 / 50 / +2 −10 −5 |
| Radius & Geofence | `photo_radius_m`, `verifier_checkin_radius_m`, `verifier_max_distance_m`, `pin_drag_max_m`, `duplicate_radius_m`, `duplicate_window_hours` | 100 / 500 / 5000 / 100 / 30 / 24 |
| SLA & Timeout | `sla_triage_hours`, `claim_timeout_hours`, `verification_deadline_hours`, `verification_overdue_hours`, `report_expiry_days` | 12 / 24 / 24 / 72 / 14 |
| Anti-Fraud | `verifier_min_reputation`, `max_photos_per_report`, `max_photo_size_mb`, `bracket_cap_step`, `auto_verify_max_span_hours` | 60 / 5 / 5 MB / 1 / 24 |
| **Auto-Verify & Hotspot** (baru) | `auto_verify_enabled`, `auto_verify_hours`, `auto_verify_point_ratio`, `auto_verify_min_reputation`, `hotspot_threshold` | false / 48 / 0.7 / 60 / 3-recurrence-30-hari |

- Simpan config: validasi tipe/rentang nilai → tulis `app_config` + `audit_log` (`UPDATE_CONFIG` dengan before/after) — sesuai catatan prototype "Audit log dicatat".
- Termasuk menyalakan/mematikan `auto_verify_enabled` (khusus admin).
- Semua perubahan berlaku untuk laporan berikutnya (evaluasi cron membaca config terkini per eksekusi).

---

## 8. Sampling Audit Auto-Verify (`/admin/sampling`) — baru, PRD §2.4 poin 12

- Penyimpanan: tabel `auto_verify_audits` (`report_id` unique, `decision` `approved|manipulated`, `admin_id`, `note`, `created_at`).
- Antrian: semua laporan `auto_verified` yang **belum punya baris** di `auto_verify_audits` (urut terlama).
- Per item: foto before/after, `bracket_final`, `auto_verify_point_ratio` yang cair, syarat auto-verify saat keputusan (snapshot), timeline.
- Keputusan sampling:
  - **Sah** → sisa 30% poin pembersih cair `available`.
  - **Manipulasi** → sisa poin `revoked`, flag manipulasi pada pembersih (reputasi −`reputation_delta_rejected_after`), laporan ditandai untuk ditinjau; audit log.
- Statistik ringan: % auto-verify vs total, % temuan manipulasi. Bila temuan melewati ambang → tampilkan peringatan untuk mematikan `auto_verify_enabled`.

---

## 9. Hotspot (`/admin/hotspot`) — baru, PRD §2.4 poin 11

- Sumber: laporan ber-`relation_type = recurrence` dalam 30 hari ≥ `hotspot_threshold` (3) di radius `duplicate_radius_m`.
- Tampilan: peta Banten dengan overlay titik hotspot + tabel (titik, jumlah recurrence, periode, laporan terkait) + ekspor untuk Dinas.
- Bersifat **informatif**: tidak ada sanksi otomatis ke siapa pun.

---

## 10. Audit Log (`/admin/audit`)

- Tabel (sesuai prototype): waktu, aktor, aksi, entitas, detail (before/after ringkas).
- Aksi yang wajib tercatat (PRD §4.6): `INVALID_REPORT`, `UPDATE_STATUS`, `BLOCK_USER`, `UNBLOCK_USER`, `UPDATE_CONFIG`, `ADD_VOUCHER_STOCK`, `VOUCHER_DISABLE`, `OVERRIDE_RELATION`, `TAKEDOWN_PHOTO`, `AUTO_VERIFY_DECISION`, `SAMPLING_DECISION`, `CREATE_PETUGAS`, `UPDATE_PETUGAS`, `CREATE_ADMIN`, `UPDATE_REPUTATION`.
- Filter: aktor, aksi, entitas, rentang waktu; ekspor CSV (opsional).
- Detail JSON before/after untuk perubahan sensitif.

---

## 11. Aturan Server (guard admin)

- Semua aksi admin dicek role di server.
- Aksi sensitif selalu: validasi input (valibot) → aksi → `audit_log` dalam satu transaksi.
- Admin tidak bisa menghapus baris ledger/verifikasi (append-only untuk jejak audit); koreksi dilakukan lewat aksi baru (mis. `revoked`).
- Blokir user berlaku seketika (guard `is_blocked` di `hooks.server` + semua aksi).
- Akun admin dinonaktifkan tidak bisa login; minimal satu akun admin aktif wajib ada (tidak bisa menonaktifkan diri sendiri terakhir).

---

## 12. Pemetaan ke Acceptance Criteria PRD

| AC PRD | Titik implementasi |
| --- | --- |
| Admin CRUD petugas, statistik, config, blokir user, sampling audit auto-verify | §2, §5, §7, §8 |
| Semua perubahan config sensitif tercatat audit log | §7, §10 |
| User terblokir tidak bisa login/lapor/claim/verifikasi/redeem | §4, §11 |
| Voucher stok manual; 1 kode = 1 redemption | §6 |
| Auto-verify diawasi; setiap `auto_verified` masuk sampling; saklar admin | §8, §7 |
| Recurrence = sinyal; hotspot sebagai informasi | §9 |
| Hanya petugas menyatakan `INVALID` (admin via override status dengan alasan + audit) | §3 |
| KPI pilot Banten (§1) | §2 |

---

## 13. Test Cases Prioritas (admin)

1. Tambah petugas → akun `petugas` bisa login ke panel petugas; nonaktifkan → tidak bisa login.
2. Blokir user → login/user action ditolak; buka blokir → normal; dua-duanya di audit log.
3. Simpan config → nilai baru terpakai (mis. `claim_timeout_hours` 24→48 berlaku untuk claim berikutnya) + audit log before/after.
4. Menyalakan `auto_verify_enabled` → berhasil + audit log; cron berikutnya menghormati nilai baru.
5. Upload stok kode duplikat → ditolak; unik → stok bertambah + audit log.
6. Laporan `auto_verified` masuk antrian sampling; keputusan "sah" → sisa 30% cair; "manipulasi" → sisa `revoked` + flag.
7. Override relasi duplicate → poin pelapor non-utama `revoked`, relasi tampil konsisten di sisi user.
8. Hotspot: 3 recurrence dalam 30 hari di titik sama → muncul di `/admin/hotspot`.
9. Semua aksi sensitif muncul di `/admin/audit` dengan before/after benar.
10. Menonaktifkan akun admin terakhir / diri sendiri → ditolak.
