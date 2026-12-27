# Plan Implementasi Beresin Aja — Overview & Fondasi Teknis

> Sumber kebenaran: `docs/PRD.md` (100% untuk logika, aturan, angka, teknis).
> `docs/prototype-*.html` hanya patokan UI (layout, warna, tipografi, bentuk komponen). Bila bertabrakan dengan PRD → **PRD menang**.

Dokumen terkait:

- `01-role-user.md` — flow Warga (pelapor, pembersih, verifikator user)
- `02-role-petugas.md` — flow Petugas (triage, pembersihan, verifikasi, antrian overdue)
- `03-role-admin.md` — flow Admin (CRUD, config, voucher, sampling audit)
- `04-phase-implementation.md` — **urutan eksekusi & tracking** (checklist per fase, dipecah per role)

---

## 1. Keputusan yang Sudah Dikunci

Semua angka di bawah adalah default yang masuk `app_config` (bisa diubah admin, perubahan sensitif masuk audit log).

### 1.1 Poin & Reputasi (PRD §2.2, §5.3)

| Key | Nilai default |
| --- | --- |
| `point_reporter` | 10 |
| `point_cleaner_ringan` | 20 |
| `point_cleaner_sedang` | 35 |
| `point_cleaner_berat` | 50 |
| `point_verifier` | 5 |
| `reputation_initial` | 50 |
| `reputation_delta_clean` | +2 (laporan yang dilapor mencapai `VERIFIED_CLEAN`) |
| `reputation_delta_invalid` | −10 (laporan `INVALID`) |
| `reputation_delta_rejected_after` | −5 (pembersih kena `REJECTED_AFTER`) |

### 1.2 Radius & Geofence (PRD §2.2, §2.4, §5.3)

| Key | Nilai default |
| --- | --- |
| `photo_radius_m` | 100 (validasi foto before/after & foto before pembersih) |
| `pin_drag_max_m` | 100 (geser titik laporan dari GPS perangkat) |
| `verifier_checkin_radius_m` | 500 (check-in verifikator user) |
| `verifier_max_distance_m` | 5000 (verifikator user maks. 5 km dari laporan) |
| `verifier_min_reputation` | 60 |
| `duplicate_radius_m` | 30 |
| `duplicate_window_hours` | 24 |
| `hotspot_threshold` | 3 laporan `recurrence` |
| `hotspot_period_days` | 30 |
| `hotspot_radius_m` | 30 |
| Wilayah operasi | Polygon Provinsi Banten (asset GeoJSON, point-in-polygon check) |

Total 34 key `app_config`, dipusatkan di satu file `config-schema.ts` (default + validasi valibot) yang menjadi sumber seed dan validasi admin.

### 1.3 SLA & Timeout (PRD §2.2, §4.4, §5.3)

Timeline satu laporan `CLEANED`:

```
CLEANED ──24 jam── eskalasi ke antrian verifikasi petugas (deadline verifikasi)
        ──72 jam── status OVERDUE_VERIFICATION (antrian prioritas semua petugas)
        ──+48 jam─ evaluasi auto-verify (total 120 jam sejak CLEANED)
```

| Key | Nilai default | Fungsi |
| --- | --- | --- |
| `sla_triage_hours` | 12 | Laporan `REPORTED` belum ditriage → antrian prioritas/eskalasi petugas |
| `auto_approve_after_sla_enabled` | `false` | Bila aktif: laporan `REPORTED` lewat SLA (dan AI sukses, bukan `needs_manual_bracket`) otomatis `VALID`; AI gagal tetap menunggu petugas |
| `claim_timeout_hours` | 24 | `claimed_expires_at`; lewat → kembali `VALID` |
| `verification_deadline_hours` | 24 | Eskalasi laporan `CLEANED` ke antrian verifikasi petugas |
| `verification_overdue_hours` | 72 | `CLEANED` → `OVERDUE_VERIFICATION` |
| `auto_verify_hours` | 48 | Tambahan waktu setelah overdue sebelum auto-verify dievaluasi |
| `report_expiry_days` | 14 | Laporan `REPORTED`/`VALID` tanpa aktivitas → `EXPIRED`, poin pending dibatalkan |

### 1.4 Auto-Verify (PRD §2.2, §2.4 poin 12, §4.4)

| Key | Nilai default |
| --- | --- |
| `auto_verify_enabled` | `false` (pilot awal; hanya admin yang boleh mengubah) |
| `auto_verify_hours` | 48 |
| `auto_verify_point_ratio` | 0.7 |
| `auto_verify_min_reputation` | 60 (ikut ambang verifikator) |

Interpretasi yang dikunci (bagian ambigu di PRD):

1. **`REJECTED_AFTER`**: hasil verifikasi dicatat di tabel `verifications` (`result = rejected_after`), status laporan kembali `VALID`, claim dibatalkan, poin pending pembersih dibatalkan (`revoked`), poin pending pelapor tetap `pending`. Riwayat penolakan tetap tampil di timeline dari data verifikasi.
2. **Sisa 30% poin auto-verify**: tetap `pending` sampai admin melakukan sampling audit. Hasil sampling → cair (`available`) atau `revoked`.
3. **Syarat auto-verify** (semua harus terpenuhi): `auto_verify_enabled`; laporan `OVERDUE_VERIFICATION` melewati `auto_verify_hours`; foto before pembersih & after in-app dalam radius; selisih waktu before→after ≤ `auto_verify_max_span_hours` (24 jam); reputasi pembersih ≥ `auto_verify_min_reputation`; tidak ada `REJECTED_AFTER`/flag manipulasi; laporan punya `bracket_final` (bukan `needs_manual_bracket`); bukan duplikat.
4. **Duplicate**: sistem otomatis menautkan saat laporan baru dibuat (radius + jendela waktu) sebagai `duplicate` dari laporan utama; hanya pelapor utama yang dapat poin pelapor (poin pelapor duplikat langsung `revoked`); admin boleh override relasi.
5. **Recurrence**: laporan baru di titik yang sama setelah laporan lama `CLEANED`/`VERIFIED_CLEAN` ditautkan `relation_type = recurrence`; status & reputasi laporan lama/pembersih lama tidak berubah (sinyal untuk hotspot, bukan sanksi).

### 1.5 Batas Upload

| Key | Nilai default |
| --- | --- |
| `max_photos_per_report` | 5 per stage (`before_reporter`, `before_cleaner`, `after`) |
| `max_photo_size_mb` | 5 |
| Format | jpeg, png, webp (divalidasi tipe & ukulan di server) |

---

## 2. Stack & Dependensi

Sudah ada: SvelteKit 3.2 + Svelte 5 (runes) + Tailwind v4 + Drizzle ORM + `postgres` driver.

Ditambahkan:

| Dependensi | Fungsi |
| --- | --- |
| `@node-rs/argon2` | Hash password Argon2id |
| `aws4fetch` | Upload R2 via S3 API (ringan, tanpa AWS SDK penuh) |
| `node-cron` | Job terjadwal di dalam proses server |
| `@sveltejs/adapter-node` | Deploy long-running supaya cron jalan (ganti `adapter-auto`) |
| `exifr` | Baca EXIF GPS foto (cross-check, bukan sumber utama) |
| `valibot` | Validasi env (`defineEnvVars` schema) & input form |
| `vitest` (+ `@vitest/coverage-v8`) | Unit test service layer |
| `@fontsource-variable/plus-jakarta-sans` | Font self-host (PWA offline-friendly) |
| `tsx`, `@types/node` *(dev)* | Menjalankan script CLI (`db:seed`) di luar runtime SvelteKit |

Catatan teknis (SvelteKit 3 — sudah diverifikasi via docs):

- Session: cookie `sid` httpOnly + tabel `sessions`; `event.locals.user` diisi di `src/hooks.server.ts` (`handle`); guard pakai helper `requireUser()`/`requireRole()` berbasis `getRequestEvent()` dari `$app/server`.
- Env: tambah variabel baru ke `src/env.ts` (`defineEnvVars`) — `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `CRON_SECRET` (optional di fase awal, wajib saat Fase 7). `SESSION_SECRET` tidak diperlukan karena session token opaque random disimpan di tabel `sessions`.
- Alias: SvelteKit 3 **menghapus modul `$lib`** — pakai subpath imports `#lib` (mapping `#lib` → `./src/lib/index.ts`, `#lib/*` → `./src/lib/*` di `package.json`). `$app/*` tetap ada.
- Migrasi: versioned via `drizzle-kit generate` + `migrate` (folder `drizzle/`), bukan hanya `push`.
- Script CLI (`scripts/seed.ts`) tidak boleh mengimpor `$app/env/private` — pakai `process.env.DATABASE_URL` sendiri dengan `node --import tsx --env-file=.env`.
- Form actions + `+page.server.ts` untuk semua aksi mutasi; endpoint `+server.ts` untuk API kamera/upload/peta yang butuh JSON.

## 3. Design System (port prototype → Tailwind v4)

Port token dari `tailwind.config` prototype ke `@theme` di `src/app.css`:

```css
@import 'tailwindcss';

@theme {
  --font-sans: 'Plus Jakarta Sans', ui-sans-serif, system-ui, sans-serif;
  --color-brand-50: #f0fdf6;
  --color-brand-100: #dcfce9;
  --color-brand-200: #bbf7d4;
  --color-brand-300: #86efb0;
  --color-brand-400: #4ade80;
  --color-brand-500: #22a861;
  --color-brand-600: #168a4d;
  --color-brand-700: #157041;
  --color-brand-800: #165c37;
  --color-brand-900: #134c2f;
  --color-ink: #14231b;
  --color-muted: #6b7c74;
  --color-surface: #f6faf8;
  --color-line: #e6eeea;
  --shadow-soft: 0 8px 24px rgba(20, 35, 27, 0.08);
  --shadow-card: 0 2px 10px rgba(20, 35, 27, 0.05);
}
```

- Font Plus Jakarta Sans via `@fontsource` atau Google Fonts link di `app.html`.
- Komponen dasar (dibuat sekali di `src/lib/components/ui/`): `Button`, `Card` (`.sheet`/`.panel`), `Chip`, `BadgeStatus`, `Field`, `Modal`, `Toast`, `Timeline`, `PhotoSlot`, `Segmented`, `EmptyState`, `SkeletonTable`.
- Badge status mengikuti warna prototype + tambahan untuk status baru: `reported` amber, `valid` blue, `claimed` violet, `cleaned` orange, `overdue_verification` orange-tua/merah muda, `verified_clean` green, `invalid` red, `expired` abu, `rejected_after` rose.
- Peta: Google Maps JS API (key dari `GOOGLE_MAPS_API_KEY` public env), viewport dibatasi Banten; pin berwarna mengikuti kategori status.

## 4. Struktur Route

```
src/routes/
  (auth)/login, /register, /auth/google/callback, /logout
  (user)/                    → Beranda (mobile-first)
    laporan/                 → map + list (filter radius, urutan terdekat)
    laporan/buat             → form lapor multifoto
    laporan/[id]             → detail + aksi per peran/status
    profil/                  → poin, reputasi, riwayat, pengaturan
    voucher/                 → katalog, tukar, riwayat penukaran
  (petugas)/petugas/
    (dashboard)              → ringkasan antrian
    triage/                  → VALID/INVALID
    verifikasi/              → antrian CLEANED + OVERDUE (prioritas)
    tugas/                   → claim saya: before/after, selesaikan
    peta/                    → peta operasional
    riwayat/                 → aksi saya
  (admin)/admin/
    (dashboard)              → KPI, tren, status, perlu perhatian
    laporan/                 → manajemen + ubah status + relasi duplicate/recurrence
    pengguna/                → daftar, reputasi, blokir
    petugas/                 → CRUD petugas
    voucher/                 → katalog + stok kode
    konfigurasi/             → app_config (audit log)
    audit/                   → audit log
    sampling/                → sampling audit auto-verify (admin+)
    hotspot/                 → titik recurrence (info Dinas)
  api/
    ai/estimate              → internal (dipanggil server)
    photos/upload            → presigned R2 / direct upload
    jobs/[job]               → endpoint cron terproteksi (fallback eksternal)
```

Guard per grup route: `(user)` = login; `(petugas)` = role `petugas|admin`; `(admin)` = role `admin` (dicek di server, bukan hanya menyembunyikan menu).

## 5. Model Data (Drizzle, `src/lib/server/db/schema.ts`)

Mengikuti PRD §4.3; enum dibuat sebagai `pgEnum`:

| Tabel | Kolom inti (tebal = tambahan teknis di luar PRD) |
| --- | --- |
| `users` | id, email (unique), name, password_hash?, google_sub?, role (`user\|petugas\|admin`) — admin & superadmin PRD dilebur jadi satu role `admin`, reputation (default 50), **area** (petugas), is_blocked, created_at, **updated_at** |
| `sessions` | id (hash token), user_id, expires_at, created_at *(tabel teknis untuk cookie httpOnly)* |
| `reports` | id, reporter_id, title, description, status (`reported\|valid\|claimed\|cleaned\|overdue_verification\|verified_clean\|rejected_after\|invalid\|expired`), lat, lng, place_label, bracket_ai, bracket_cleaner, bracket_final, confidence, needs_manual_bracket, claimed_by, claimed_at, claimed_expires_at, cleaned_at, **overdue_at**, **verification_due_at**, verified_by, verified_at, **auto_verified**, triaged_by, triaged_at, sla_deadline, duplicate_of_id, **related_report_id**, **relation_type** (`duplicate\|recurrence`), created_at, updated_at |
| `report_photos` | id, report_id, stage (`before_reporter\|before_cleaner\|after`), r2_key, **mime_type**, **size_bytes**, lat, lng, captured_at, exif_lat?, exif_lng?, **is_hidden** (takedown foto), created_at |
| `verifications` | id, report_id, verifier_id, result (`clean\|rejected_after`), bracket_final, verifier_lat/lng? (nullable untuk petugas self-verify), auto_verified (bool), **note**, created_at |
| `auto_verify_audits` | **(baru — PRD tidak menyebut tabelnya, fiturnya wajib)** id, report_id (unique), admin_id, decision (`approved\|manipulated`), note, created_at. Antrian sampling = `auto_verified = true` tanpa baris audit |
| `point_ledger` | id, user_id, report_id?, role (`reporter\|cleaner\|verifier\|redemption`), points (negatif untuk redemption), state (`pending\|available\|revoked`), reason, created_at, resolved_at. Sumber kebenaran saldo = agregasi ledger `available` |
| `vouchers` | id, name, kind (`makanan\|gojek\|...`), point_cost, is_active |
| `voucher_codes` | id, voucher_id, code (unique), state (`tersedia\|tertukar\|expired\|disabled`), redeemed_by, redeemed_at |
| `redemptions` | id, user_id, voucher_id, voucher_code_id (unique), points_spent, created_at |
| `app_config` | key (PK), value (jsonb), updated_by, updated_at |
| `audit_log` | id, actor_id (nullable untuk aksi sistem), action, entity, entity_id, before (jsonb), after (jsonb), created_at |

Catatan keputusan terkunci:

- Enum `point_ledger.role` ditambah **`redemption`** (perpanjangan implementasi): redeem dicatat sebagai baris `redemption` dengan `points` negatif, sehingga saldo tetap literal `SUM(points WHERE state='available')` sesuai PRD.
- `verification_due_at` = `cleaned_at + verification_deadline_hours` (memudahkan query cron eskalasi).
- Semua timestamp pakai `timestamptz`; lat/lng `doublePrecision`.
- Migrasi **versioned** (`drizzle-kit generate` → folder `drizzle/` → `drizzle-kit migrate`), bukan hanya `push`.

Index penting: `reports(status)`, `reports(lat,lng)`, `report_photos(report_id)`, `point_ledger(user_id,state)`, `voucher_codes(voucher_id,state)`, `audit_log(created_at)`.

Seed awal: semua key `app_config` di §1, akun admin pertama (dari env/CLI), katalog voucher contoh.

## 6. State Machine Laporan (PRD §2.3)

```
                    ┌──────────── INVALID (terminal, hanya petugas)
                    │
REPORTED ──triage──┼──► VALID ──claim──► CLAIMED ──foto after──► CLEANED
   │               │                       │  (claim_timeout 24j → kembali VALID)
   │               └── (expiry 14 hari) ──► EXPIRED
   └── (expiry 14 hari) ──► EXPIRED

CLEANED ──verifikator (clean)──► VERIFIED_CLEAN (terminal; semua poin pending cair)
   │──verifikator (rejected_after)──► VALID (claim batal; poin pembersih revoked)
   │──24 jam── eskalasi antrian verifikasi petugas (flag, status tetap CLEANED)
   │──72 jam──► OVERDUE_VERIFICATION
OVERDUE_VERIFICATION ──verifikator (clean/rejected_after)──► VERIFIED_CLEAN / VALID
   │──+48 jam + syarat terpenuhi──► VERIFIED_CLEAN (auto_verified = true; 70% cair)
```

Guard transisi (dipusatkan di `src/lib/server/services/reports/state.ts`):

- `claim`: pelapor ≠ pembersih; status `VALID`; tidak terblokir; laporan bukan duplikat utama yang sedang diklaim.
- `CLEANED`: minimal 1 foto `before_cleaner` + 1 foto `after`, semua in-app (GPS + `captured_at` server, jarak ≤ `photo_radius_m`).
- `VERIFIED_CLEAN`: pelapor ≠ pembersih ≠ verifikator, **kecuali petugas pembersih yang memverifikasi sendiri** (dibebaskan radius/reputasi; tetap dilarang jika ia pelapor).
- `INVALID` & `REJECTED_AFTER` (petugas atas laporannya sendiri): hanya role `petugas|admin`.
- Verifikator user: check-in GPS ≤ `verifier_checkin_radius_m`, jarak ≤ `verifier_max_distance_m`, reputasi ≥ `verifier_min_reputation`.
- Semua perubahan status menulis `audit_log` bila dilakukan petugas/admin.

## 7. Mesin Poin & Reputasi

- Poin dibuat `pending` saat peran selesai: pelapor saat laporan dibuat (setelah triage `VALID` tetap `pending`), pembersih saat `CLEANED`, verifikator saat verifikasi `clean`.
- Cair ke `available` hanya di `VERIFIED_CLEAN`: semua ledger `pending` report itu → `available`. Pada `auto_verified`, ledger pembersih hanya `ratio × poin` yang cair, sisanya tetap `pending` (menunggu sampling admin).
- `INVALID` → ledger pelapor report itu `revoked`, reputasi −10.
- `REJECTED_AFTER` → ledger pembersih report itu `revoked`, reputasi pembersih −5; poin pelapor tetap `pending`.
- Bracket final pembersih: `bracket_final` = konfirmasi verifikator atas `bracket_cleaner` (dari foto before pembersih), dengan cap: kenaikan di atas `bracket_ai` pelapor wajib dikonfirmasi & tidak melebihi cap (1 bracket di atas estimasi pelapor, config `bracket_cap_step` = 1). Kalkulasi poin pembersih memakai `bracket_final`.
- Redeem voucher: transaksi atomik (lihat §9).

## 8. Integrasi

| Integrasi | Detail implementasi |
| --- | --- |
| Google OAuth2 | Authorization code flow manual (fetch token + userinfo), redirect URI dari env; linking by email terverifikasi Google ke akun existing (`google_sub`); 1 email = 1 akun |
| Email+password | Argon2id (`@node-rs/argon2`), validasi valibot, rate-limit login |
| Session | Tabel `sessions` + cookie `sid` `HttpOnly` + `Secure` + `SameSite=Lax`; rotasi saat login/logout |
| Cloudflare R2 | `aws4fetch`, bucket privat; upload via presigned PUT; baca via presigned GET (bucket privat, 1 jam); key: `reports/{reportId}/{stage}/{photoId}.{ext}` |
| Google Maps JS API | Map Banten, pin, drag pin ≤ radius, hitung jarak (geometry library), urutan terdekat dari posisi user (server-side sort) |
| AI (OpenAI-compatible) | `POST {AI_BASE_URL}/chat/completions` vision, JSON output `{bracket, confidence, estimatedKgRange, debrisTypes}`; maks. 2 panggilan/laporan (foto `before_reporter` → `bracket_ai`; foto `before_cleaner` → `bracket_cleaner` kandidat); timeout + retry 1×; gagal → `bracket = null` + `needs_manual_bracket` (tidak memblokir alur) |
| Geofence Banten | Asset GeoJSON polygon provinsi; cek point-in-polygon saat create laporan; pesan error jelas bila di luar wilayah |

## 9. Alur Kritis Transaksional

1. **Create laporan**: validasi form → cek Banten → cek jarak semua foto ≤ radius → upload R2 → insert report + photos → deteksi duplicate (radius+jendela waktu) → insert ledger pelapor `pending` → panggil AI async (fire-and-forget, simpan hasil).
2. **Claim**: `UPDATE reports SET status='claimed', claimed_by, claimed_expires_at WHERE id=? AND status='valid'` (optimistic lock; gagal = sudah diklaim orang lain).
3. **Upload before/after**: cek role pembersih = `claimed_by`, cek jarak & timestamp server → set `CLEANED` + ledger pembersih `pending` → evaluasi bracket final kandidat via AI (opsional ke-2).
4. **Verifikasi**: cek eligibility (segregation, check-in, reputasi) → insert `verifications` → transisi status → pindah state ledger + reputasi (satu transaksi DB).
5. **Auto-verify (cron)**: pilih `OVERDUE_VERIFICATION` yang lewat `auto_verify_hours` → cek semua syarat → insert `verifications(auto_verified=true)` → `VERIFIED_CLEAN` dengan flag `auto_verified`, cair 70% ledger pembersih → masuk antrean sampling admin (query: `auto_verified = true` belum disampling).
6. **Redeem voucher**: transaksi `SERIALIZABLE`/row-lock: kunci 1 baris `voucher_codes` `tersedia` (`FOR UPDATE`) → set `tertukar` + `redeemed_by` → debit poin dicatat sebagai baris `point_ledger` `role = redemption` dengan `points` negatif (state `available`) → insert `redemptions`. Rollback bila saldo kurang/stok habis. 1 kode = 1 redemption (unique constraint).
7. **Cron jobs** (`node-cron`, zona WIB):
   - `*/15m`: expiry `claimed_expires_at` → kembali `VALID`.
   - `*/30m`: SLA triage lewat → flag eskalasi; `verification_deadline` lewat → eskalasi antrian petugas.
   - `hourly`: `CLEANED` lewat `verification_overdue_hours` → `OVERDUE_VERIFICATION` (`overdue_at`).
   - `hourly`: evaluasi auto-verify.
   - `daily`: penandaan hotspot (recurrence ≥ threshold / 30 hari), expiry laporan, cleanup session kadaluarsa.
   - Endpoint `/api/jobs/[job]?token=CRON_SECRET` sebagai alternatif kalau deploy tanpa proses panjang.
   - Scheduler dijalankan via `init` hook SvelteKit 3 (sekali saat server start) di proses `@sveltejs/adapter-node` long-running (keputusan terkunci).

## 10. Security & Privacy Checklist (PRD §4.6)

- [ ] Argon2id; cookie `HttpOnly`+`Secure`+`SameSite=Lax`; proteksi CSRF bawaan SvelteKit.
- [ ] Validasi tipe & ukuran upload di server (bukan hanya client); rate-limit: lapor, claim, verifikasi, redeem (mis. 10/menit/IP+user).
- [ ] Foto: buang EXIF tak relevan sebelum tampil publik; presigned URL berexpiry.
- [ ] GPS verifikator disimpan sebagai bukti audit, tidak ditampilkan presisi ke publik.
- [ ] Audit log setiap aksi petugas/admin: triage invalid, ubah status, blokir, ubah config, stok voucher, keputusan auto-verify, hasil sampling.
- [ ] Guard role di server (hooks + per-action), bukan hanya menyembunyikan menu.
- [ ] Semua input mutasi divalidasi valibot; parameterized query via Drizzle.

## 11. Testing & Verifikasi

| Lapisan | Isi |
| --- | --- |
| Unit (vitest) | state machine transitions, guard segregation, kalkulasi poin/reputasi, syarat auto-verify, deteksi duplicate/recurrence, validasi radius |
| Integrasi | service vs PostgreSQL lokal (test DB): claim race, redeem atomik, ledger transitions, cron job functions |
| E2E (opsional, Playwright) | lapor → triage → claim → before/after → verifikasi → poin cair; redeem voucher; blokir user |
| Manual | GPS asli di device (radius), kamera in-app, Google OAuth, Maps di viewport Banten |
| AI | golden set ≥60 foto (bisa belakangan): script `scripts/ai-eval.ts`, gate exact ≥80% / ±1 bracket ≥95% |

## 12. Urutan Pengerjaan (Milestones)

> Checklist eksekusi lengkap per fase (dipecah per role): lihat `04-phase-implementation.md`. Tabel di bawah hanya ringkasan milestone.

| # | Milestone | Isi | Keluaran |
| --- | --- | --- | --- |
| M0 | Fondasi | Design tokens + komponen UI, schema Drizzle + push + seed `app_config`, layout shell 3 role | App jalan, tabel siap |
| M1 | Auth | Register/login email+password, Google OAuth, session, guard role, blokir user | Login 3 role |
| M2 | Core laporan (user) | Buat laporan multifoto + GPS/EXIF + gate Banten + R2 + AI bracket + map/list + detail | Alur lapor utuh |
| M3 | Operasi lapangan | Triage, claim+timeout, before/after in-app, verifikasi hybrid + bracket final, ledger+reputasi | Alur poin cair |
| M4 | Verifikasi macet | Eskalasi SLA, OVERDUE_VERIFICATION, auto-verify bersyarat, sampling admin, recurrence/hotspot | KPI "0 laporan menggantung" |
| M5 | Voucher & admin | Katalog+stok kode, redeem atomik, panel admin lengkap (config, statistik, audit) | Ekonomi poin utuh |
| M6 | PWA & polish | Manifest, service worker (shell caching), offline queue v1.1 (di luar MVP), QA lintasan KPI | Siap pilot |

Setiap milestone ditutup dengan `npm run check` + `npm run build` hijau dan smoke test alurnya.

## 13. Risiko Teknis

- **GPS spoofing**: mitigasi in-app capture + timestamp server + segregation; risiko residual diterima (PRD §5.2).
- **Race condition claim/redeem**: wajib pakai conditional update/row lock; diuji integrasi.
- **Biaya AI/Maps**: maks. 2 panggilan AI per laporan; Maps dibatasi viewport Banten; catat statistik.
- **Cron di serverless**: pakai `adapter-node` proses panjang; fallback endpoint cron terproteksi.
- **Privasi foto**: EXIF dibuang, takedown via admin (jalur di panel admin).
