# Phase Implementation — Urutan Eksekusi & Tracking

Dokumen pelaksanaan tunggal: dipecah per role, berurutan jelas, dengan checklist untuk tracking.
Dokumen pendukung (detail fitur per role): `00-overview.md`, `01-role-user.md`, `02-role-petugas.md`, `03-role-admin.md`.

## Cara Pakai

- Kerjakan **sesuai nomor fase**; fase berikutnya tidak boleh dimulai sebelum **Gate** fase sebelumnya lolos.
- Centang `- [ ]` → `- [x]` setiap task selesai. Setiap fase ditutup dengan: `npm run check` hijau, `npm run build` hijau, dan smoke test sesuai DoD.
- Task ditandai **[DB]** (schema/migrasi), **[BE]** (server/logika), **[FE]** (UI), **[JOB]** (cron/worker), **[TEST]**.
- Update `docs/plans/00-overview.md` §1 (angka config) kalau ada keputusan baru di tengah jalan.

## Peta Dependensi

```
Fase 0 Fondasi ──► Fase 1 Auth ──► Fase 2 User: Lapor ──► Fase 3 Petugas: Triage & Claim
                                      │                        │
                                      ▼                        ▼
                                Fase 4 User: Bersih &    Fase 5 Petugas: Verifikasi
                                Verifikasi + Poin              │
                                       │                       │
                                       └──────────┬────────────┘
                                                  ▼
                                    Fase 6 Admin: Panel Lengkap
                                                  │
                                                  ▼
                                    Fase 7 Lintas Role: Overdue,
                                    Auto-Verify, Recurrence, Voucher
                                                  │
                                                  ▼
                                    Fase 8 PWA & Hardening (rilis MVP)
```

Aturan urutan penting:

1. **Fase 0 + 1 = fondasi semua role** — wajib selesai dulu.
2. **Fase 2 (user melapor) harus ada sebelum Fase 3 (triage/claim)** — tidak ada laporan, tidak ada yang ditriage.
3. **Fase 3 (claim + before/after) harus ada sebelum Fase 5 (verifikasi)** — tidak ada `CLEANED`, tidak ada yang diverifikasi.
4. **Fase 4 (mesin poin) dikerjakan paralel dengan Fase 5** setelah ledger ada di Fase 0.
5. **Fase 6 (admin) bisa mulai setelah Fase 1**, tapi panel laporan/sampling baru bermakna setelah Fase 5–7 jalan.
6. **Fase 7 (auto-verify, recurrence, voucher) wajib setelah Fase 5** — butuh alur `CLEANED`→verifikasi sebagai dasar.

---

# Fase 0 — Fondasi Bersama (Semua Role)

> Dianalisis & dikunci keputusannya (lihat ringkasan keputusan di bawah). Rincian teknis: `00-overview.md` §2–§5.

## Keputusan terkunci Fase 0

> ✅ **Fase 0 SELESAI** (18 Des 2026): check/build 0 error, 39 unit test lulus, migrasi + seed idempotent di Postgres lokal, 12 route stub 200, smoke test R2 (PUT/DELETE) sukses.

1. `point_ledger.role` + `redemption` (redeem = baris points negatif; saldo tetap literal agregasi `available`).
2. Deploy **Node long-running** (`@sveltejs/adapter-node@6`) + `node-cron` via `init` hook SvelteKit 3; endpoint `/api/jobs/[job]` tetap fallback.
3. Hanya `docs/plans/**` (termasuk `PRD.md`) yang di-track git; credential & prototype tetap ignore.
4. Tabel tambahan `auto_verify_audits`; kolom teknis `needs_manual_bracket`, `triaged_at`, `verification_due_at`, `mime_type`, `size_bytes`, `is_hidden`, `area`.
5. Key hotspot dipecah: `hotspot_threshold` (3) + `hotspot_period_days` (30) + `hotspot_radius_m` (30).
6. Seed admin via `npm run db:seed` (`ADMIN_EMAIL`/`ADMIN_PASSWORD` dari `.env`); script pakai `process.env` sendiri (tidak boleh impor `$app/env/private`).
7. Font self-host `@fontsource-variable/plus-jakarta-sans`; alias `#lib` (konvensi SvelteKit 3 — modul `$lib` sudah dihapus di Kit 3).
8. Migrasi versioned `drizzle-kit generate`/`migrate` (folder `drizzle/`).

## 0A — Tooling & config build

- [x] **[BE]** Install deps: `@node-rs/argon2`, `aws4fetch`, `node-cron`, `exifr`, `valibot`, `@fontsource-variable/plus-jakarta-sans`; devDeps: `@sveltejs/adapter-node`, `vitest`, `tsx`, `@types/node`.
- [x] **[BE]** `vite.config.ts`: `adapter-auto` → `adapter-node`.
- [x] **[BE]** `src/env.ts` + `.env` + `.env.example`: tambah `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, `CRON_SECRET` (optional dulu), `ADMIN_EMAIL`, `ADMIN_PASSWORD` (untuk seed).
- [x] **[FE]** `src/app.html`: `lang="id"`, `theme-color`, `viewport-fit=cover`.
- [x] **[BE]** Alias `#lib` (konvensi SvelteKit 3 — modul `$lib` dihapus di Kit 3); mapping `imports` di `package.json` dipakai kembali.
- [x] **[BE]** Scripts `package.json`: `db:generate`, `db:migrate`, `db:seed`, `test`, `test:watch`.

## 0B — Schema, migrasi, seed

- [x] **[DB]** `schema.ts` lengkap per `00-overview` §5: 12 tabel + enum + index cron (`(status, sla_deadline)`, `(status, claimed_expires_at)`, `(status, overdue_at)`) dan index query (`point_ledger(user_id,state)`, `reports(lat,lng)`, dll.).
- [x] **[DB]** `drizzle.config.ts`: `out: './drizzle'`; generate baseline migration; reset tabel dummy lama di DB lokal; `db:migrate` sukses.
- [x] **[BE]** `services/config-schema.ts`: ±33 key `app_config` (default + validasi valibot) — sumber seed & validasi admin.
- [x] **[BE]** `scripts/seed.ts` idempotent: semua config key, akun admin pertama (Argon2id), katalog voucher contoh.

## 0C — Design system & komponen

- [x] **[FE]** `@theme` di `app.css`: brand 50–900, ink, muted, surface, line, shadow-soft/card, font self-host; base style.
- [x] **[FE]** `StatusBadge` untuk 9 status + flag `auto_verified` & `needs_manual_bracket`.
- [x] **[FE]** Komponen `src/lib/components/ui/`: `Button`, `Card`, `Chip`, `StatusBadge`, `Field`, `Modal` (sheet/center), `Toast` + store runes + `Toaster`, `Timeline`, `PhotoSlot`, `Segment`, `EmptyState`.
- [x] **[FE]** Icon via `@lucide/svelte` (sudah terpasang).

## 0D — Service layer (+ unit test)

- [x] **[BE]** `errors.ts` (`DomainError`), `services/audit.ts` (`writeAudit(tx, ...)`).
- [x] **[BE]** `services/geo/`: `distance.ts` (haversine), `banten.ts` (MultiPolygon + bbox precheck; data polygon inline, siap diganti GeoJSON resmi).
- [x] **[BE]** `services/points/calc.ts` (pure: poin bracket, split rasio, agregasi saldo) + `services/points/ledger.ts` (db: createPending, release, revoke, partial auto-verify; semua terima `tx` opsional).
- [x] **[BE]** `services/config.ts`: `getConfig` (cache TTL 30 dtk), `setConfig` (tx + audit).
- [x] **[BE]** `services/storage/r2.ts`: `putObject`, `getObject`, `presignGet`, `deleteObject` (`aws4fetch`).
- [x] **[BE]** `services/reports/state.ts`: tabel transisi + guard segregation (pure predicates) untuk semua aksi (triage, claim, expire, upload_after, verify_clean/reject, mark_overdue, auto_verify, expire_report).
- [x] **[TEST]** Unit: state guard, ledger calc, geo (Serang/Tangerang in, Jakarta out), config schema.

## 0E — Shell & route stub

- [x] **[FE]** Root layout + group layout `(auth)`, `(user)`, `(petugas)`, `(admin)`.
- [x] **[FE]** `(user)`: phone-shell 430px, header prototype, bottom nav 5 item (safe-area).
- [x] **[FE]** `(petugas)` & `(admin)`: sidebar 280px + drawer mobile, menu sesuai prototype (sampling/hotspot placeholder).
- [x] **[FE]** Stub page semua item nav + `+error.svelte`.
- [x] **[BE]** Guard `+layout.server.ts` placeholder (guard auth nyata di Fase 1).

## 0F — Gate Fase 0

- [x] **[TEST]** `npm run check` & `npm run build` hijau (output `build/` adapter-node).
- [x] **[TEST]** `db:generate` → `db:migrate` sukses; `db:seed` idempotent (jalankan 2× hasil sama).
- [x] **[TEST]** `npm test` lulus.
- [x] **[TEST]** `npm run dev`: 3 shell tampil, token warna/font sesuai prototype, semua stub kebuka.
- [x] **[TEST]** Smoke test R2 (put/hapus 1 objek dummy) — manual/script.

**Gate Fase 0:** `npm run check` + `npm run build` hijau; schema ter-migrate ke DB lokal; unit test lulus; shell 3 layout tampil.

---

# Fase 1 — Auth & Guard (Semua Role)

> ✅ **Fase 1 SELESAI** (18 Des 2026): register/login/Google OAuth/session/guard role/blokir jalan; smoke test curl: register 303, guard admin/petugas, rate-limit login 5x, sesi user diblokir langsung ditolak, 3 role landing sesuai; check 0 error, 45 test lulus, build OK. Login Google dengan akun asli = verifikasi manual sekali di browser.

Sumber: `01-role-user.md` §2.1, `00-overview` §8, §10.

- [x] **[BE]** Register email+password (valibot) → Argon2id → `role = user`, `reputation = 50`.
- [x] **[BE]** Login email+password + rate-limit (5 gagal / 15 menit / akun).
- [x] **[BE]** Google OAuth2: authorization code flow, userinfo, linking 1 email = 1 akun (buat akun baru / link `google_sub` ke akun existing).
- [x] **[BE]** Session: tabel `sessions` + cookie `sid` HttpOnly+Secure+SameSite=Lax; logout hapus sesi; cleanup sesi kadaluarsa (job harian Fase 7, fungsi disiapkan dari sekarang).
- [x] **[BE]** `hooks.server.ts`: isi `event.locals.user`; tolak `is_blocked` (login + semua aksi, pesan jelas).
- [x] **[BE]** Guard `requireUser()`, `requireRole('petugas'|'admin')` via `getRequestEvent()`; redirect `303` ke `/login?redirectTo=...`.
- [x] **[FE]** Halaman `/login`, `/register` (gaya visual prototype), tombol "Lanjutkan dengan Google", pesan error & state akun diblokir.
- [x] **[FE]** Profil ringan: nama, role, logout (detail lengkap menyusul Fase 4).
- [x] **[TEST]** E2E/manual: register → login → akses route terproteksi; user diblokir ditolak; Google OAuth sukses & linking.

**Gate Fase 1:** login 3 role bisa masuk shell-nya masing-masing; route dilindungi; blokir berlaku seketika.

---

# Fase 2 — Role User: Melaporkan (Core Laporan)

Sumber: `01-role-user.md` §3–§5, `00-overview` §9.1.

- [ ] **[DB]** *(sudah di Fase 0)* kolom `reports` + `report_photos` dipakai penuh; `needs_manual_bracket` + flag duplicate/recurrence.
- [ ] **[BE]** `POST` buat laporan: validasi form → gate Banten (point-in-polygon) → cek semua foto ≤ `photo_radius_m` → upload R2 → insert report + photos → deteksi duplicate (radius 30 m + window 24 jam) & recurrence → insert ledger pelapor `pending` (`point_reporter`) → panggil AI async.
- [ ] **[BE]** EXIF GPS via `exifr` sebagai cross-check (disimpan `exif_lat/lng`, ditampilkan di triage Fase 3).
- [ ] **[BE]** Integrasi AI vision: `POST {AI_BASE_URL}/chat/completions`, JSON `{bracket, confidence, estimatedKgRange, debrisTypes}`, timeout + retry 1×, gagal → `needs_manual_bracket` (tidak memblokir).
- [ ] **[BE]** API list/map: laporan terdekat (sort jarak dari posisi user), filter radius & status, tandai `CLAIMED` "Sudah di-claim, cari yang lain".
- [ ] **[FE]** `/laporan/buat`: stepper Foto → Lokasi (map + geser pin ≤100 m + GPS) → Detail → Estimasi AI (termasuk state `needs_manual_bracket`), modal "Laporan terkirim".
- [ ] **[FE]** `/laporan`: tab segmented Peta (Google Maps, pin warna status) + Daftar (kartu: foto, judul, jarak, status, bracket AI).
- [ ] **[FE]** `/` Beranda: sapaan, ringkasan poin (available+pending), quick stats, map preview "Laporan di sekitarmu", CTA promo.
- [ ] **[FE]** `/laporan/[id]`: layout detail prototype (status, foto, deskripsi, lokasi & radius, timeline, before/after) + aksi per status (tombol claim baru di Fase 3, verifikasi di Fase 5).
- [ ] **[TEST]** Unit: deteksi duplicate/recurrence, validasi radius, gate Banten. Manual: lapor di luar Banten ditolak; 1 foto jauh → seluruh validasi gagal.

**Gate Fase 2:** user bisa lapor multifoto dengan GPS; laporan muncul di map/list terurut terdekat; AI bracket tampil (atau `needs_manual_bracket`); poin pelapor `pending` tercatat.

---

# Fase 3 — Role Petugas: Triage & Claim

Sumber: `02-role-petugas.md` §2–§3, §5 (bagian claim), `01-role-user.md` §6.

- [ ] **[BE]** Triage: `VALID`/`INVALID` (alasan wajib) — hanya `petugas|admin`; `triaged_by/at`, `sla_deadline`; `INVALID` → ledger pelapor `revoked`, reputasi −10, audit log `INVALID_REPORT`.
- [ ] **[BE]** Input bracket manual saat `needs_manual_bracket` (jadi `bracket_ai` pengganti).
- [ ] **[BE]** Claim: conditional update `valid → claimed` (race aman), `claimed_expires_at = +24 jam`; tolak klaim laporan sendiri (pelapor); tolak duplikat non-utama.
- [ ] **[JOB]** Fungsi expiry claim (`claimed_expires_at` lewat → kembali `VALID`) — dieksekusi rutin mulai Fase 7, bisa dipanggil manual dulu.
- [ ] **[FE]** `/petugas` Dashboard: stat cards (triage, verifikasi, overdue — tampil 0 dulu), peta wilayah, antrian triage terbaru, prioritas hari ini.
- [ ] **[FE]** `/petugas/triage`: tabel + filter SLA (urgent "Lewat SLA" paling atas), modal detail (foto, EXIF vs GPS, deteksi duplicate, isi bracket manual), aksi VALID/INVALID.
- [ ] **[FE]** `/petugas/peta` + `/petugas/riwayat` (jejak audit milik sendiri).
- [ ] **[FE]** Sisi user: tombol "Klaim & Bersihkan" + modal konfirmasi di `/laporan/[id]`, badge "Sudah di-claim", hitung mundur claim di "Tugas saya" profil.
- [ ] **[FE]** `/petugas/tugas`: tabel claim petugas (before/after menyusul Fase 5) + "Panduan Cepat" versi PRD (self-verify petugas diperbolehkan).
- [ ] **[TEST]** Race test: 2 user klaim bersamaan → 1 kalah; claim lewat 24 jam → `VALID` lagi; `INVALID` → poin `revoked` + reputasi turun + audit log.

**Gate Fase 3:** laporan bisa ditriage petugas; bisa diklaim eksklusif dengan timeout; laporan ter-claim ditandai jelas di map/list.

---

# Fase 4 — Role User: Bersih, Verifikasi, Poin

Sumber: `01-role-user.md` §5–§8, `00-overview` §7, §9.3–§9.4.

- [ ] **[BE]** Upload **before pembersih**: in-app camera (`getUserMedia`/`capture`), tolak galeri, `captured_at` server, jarak ≤ `photo_radius_m`, multifoto (≤5) → panggil AI ke-2 → `bracket_cleaner` (gagal → `needs_manual_bracket`).
- [ ] **[BE]** Upload **after**: aturan sama; semua foto dalam radius; setelah terunggah → `CLEANED` + ledger pembersih `pending` (besaran = `bracket_cleaner` × pengali; final dikonfirmasi saat verifikasi).
- [ ] **[BE]** Eligibility verifikator user: check-in GPS ≤ 500 m, jarak ≤ 5 km, reputasi ≥ 60, bukan pelapor/pembersih.
- [ ] **[BE]** Verifikasi `VERIFIED_CLEAN`: insert `verifications` → status → semua ledger `pending` → `available` (pelapor, pembersih sesuai `bracket_final`, verifikator 5 poin) → reputasi pelapor +2 — satu transaksi.
- [ ] **[BE]** Verifikasi `REJECTED_AFTER`: status kembali `VALID`, claim batal, ledger pembersih `revoked`, reputasi pembersih −5, poin pelapor tetap `pending`; riwayat penolakan tampil di timeline.
- [ ] **[BE]** Konfirmasi **bracket final** + cap (kenaikan maks. 1 bracket di atas estimasi pelapor); wajib diisi bila `needs_manual_bracket`.
- [ ] **[FE]** UI kamera in-app: viewfinder, capture, preview, retake; tampil GPS terkunci + jarak ke titik; tombol nonaktif bila di luar radius (pesan jelas).
- [ ] **[FE]** Modal "Verifikasi kebersihan" (gaya prototype): foto before/after + peta, check-in otomatis, dropdown bracket final, tombol `VERIFIED_CLEAN` / `REJECTED_AFTER` + catatan; tombol nonaktif + alasan bila tak eligible.
- [ ] **[FE]** `/profil` lengkap: poin available/pending per peran, bar reputasi, riwayat kontribusi dari `point_ledger`.
- [ ] **[TEST]** Unit: eligibility, bracket cap, transisi ledger. Manual: galeri ditolak; verifikasi oleh pelapor/pembersih ditolak; poin cair tepat setelah `VERIFIED_CLEAN`.

**Gate Fase 4:** alur `CLAIMED → CLEANED → VERIFIED_CLEAN` utuh ujung-ke-ujung; poin 3 peran cair sesuai aturan; `REJECTED_AFTER` mengembalikan `VALID` dengan konsekuensi benar.

---

# Fase 5 — Role Petugas: Verifikasi & Mode Petugas

Sumber: `02-role-petugas.md` §4–§5.

- [ ] **[BE]** Antrian verifikasi petugas: gabungan `CLEANED` + `OVERDUE_VERIFICATION` (overdue paling atas; flag merah + umur) + eskalasi `verification_deadline_hours` (24 jam) → antrian petugas (flag, status tetap `CLEANED`).
- [ ] **[BE]** **Mode petugas**: petugas pembersih boleh verifikasi laporannya sendiri (bebas check-in/reputasi; tetap dilarang bila ia pelapor); ledger `cleaner` + `verifier` terpisah; `REJECTED_AFTER` atas laporannya sendiri berlaku; semua masuk audit log.
- [ ] **[FE]** `/petugas/verifikasi`: grid kartu before vs after, sisa deadline, badge `needs_manual_bracket`, modal verifikasi (bracket final + catatan) sama dengan sisi user.
- [ ] **[FE]** `/petugas/tugas`: tombol unggah before/after + shortcut "Verifikasi sekaligus" untuk laporan sendiri.
- [ ] **[TEST]** Self-verify petugas sukses (ledger terpisah); petugas pelapor → ditolak; keputusan petugas muncul di audit log & riwayat.

**Gate Fase 5:** petugas dapat menutup laporan `CLEANED` (termasuk miliknya sendiri); tidak ada celah segregation untuk user biasa.

---

# Fase 6 — Role Admin: Panel Lengkap

Sumber: `03-role-admin.md` §2–§7, §10–§11.

- [ ] **[BE]** Statistik dashboard: KPI pilot (§2 file admin), tren, komposisi status, "Perlu Perhatian".
- [ ] **[BE]** Manajemen laporan: filter 9 status + flag, detail lengkap, **override status** (alasan wajib + audit), **override relasi duplicate/recurrence** (konsekuensi poin ditampilkan), takedown foto (privasi).
- [ ] **[BE]** Pengguna: daftar + detail (riwayat, ledger, verifikasi, redemptions), **blokir/buka blokir** (alasan + audit), penyesuaian manual reputasi (audit).
- [ ] **[BE]** CRUD petugas + manajemen akun admin lain (minimal 1 admin aktif, tidak bisa nonaktifkan diri sendiri terakhir).
- [ ] **[BE]** CRUD `app_config` (validasi tipe/rentang) + `UPDATE_CONFIG` before/after ke audit log; termasuk `auto_verify_enabled`.
- [ ] **[FE]** `/admin` Dashboard: KPI cards, chart tren + komposisi (Chart.js), laporan terbaru, peta, "Perlu Perhatian".
- [ ] **[FE]** `/admin/laporan`, `/admin/pengguna`, `/admin/petugas`, `/admin/konfigurasi` (5 panel sesuai `03-role-admin` §7), `/admin/audit` (filter + detail JSON).
- [ ] **[TEST]** Simpan config langsung terpakai di aksi berikutnya; blokir seketika; semua aksi sensitif tercatat audit dengan before/after benar.

**Gate Fase 6:** admin bisa mengoperasikan seluruh panel; setiap perubahan sensitif punya jejak audit.

---

# Fase 7 — Lintas Role: Overdue, Auto-Verify, Recurrence, Voucher

Sumber: `00-overview` §1.4, §9.5–§9.7; `03-role-admin` §6, §8–§9.

- [ ] **[JOB]** `node-cron` (WIB) di proses `adapter-node` + endpoint fallback `/api/jobs/[job]?token=CRON_SECRET`:
  - `*/15m` expiry claim.
  - `*/30m` eskalasi SLA triage (12 jam) + eskalasi verifikasi (24 jam).
  - `hourly` `CLEANED` → `OVERDUE_VERIFICATION` (72 jam, set `overdue_at`).
  - `hourly` evaluasi **auto-verify** (tambah 48 jam + semua syarat terpenuhi) → `VERIFIED_CLEAN` + flag `auto_verified`, cair 70% poin pembersih, sisanya `pending` → antrian sampling.
  - `daily` penandaan hotspot (recurrence ≥ 3 / 30 hari), expiry laporan (14 hari → `EXPIRED`, poin pending dibatalkan), cleanup sesi & kode voucher expired.
- [ ] **[BE]** Snapshot syarat auto-verify per keputusan (untuk audit sampling).
- [ ] **[BE]** **Sampling audit** (`/admin/sampling`): antrian `auto_verified`, keputusan sah → sisa 30% cair / manipulasi → `revoked` + flag + audit; statistik proporsi auto-verify + peringatan saklar.
- [ ] **[BE]** **Hotspot** (`/admin/hotspot`): peta overlay + tabel + ekspor.
- [ ] **[BE]** **Voucher**: CRUD katalog, upload stok kode per baris (validasi duplikat, audit), stok tabel.
- [ ] **[BE]** **Redeem atomik**: row lock 1 kode `tersedia` → `tertukar` + debit saldo `available` + `redemptions` (unique 1 kode 1×) dalam 1 transaksi; gagal = "Stok habis"/"Poin tidak cukup".
- [ ] **[FE]** `/voucher`: katalog + stok, modal "Tukar voucher?", hasil kode + riwayat penukaran (`/voucher/riwayat`).
- [ ] **[FE]** Badge `auto_verified` + "menunggu audit admin" (30% pending) di sisi user/petugas/admin.
- [ ] **[TEST]** Integrasi: job expiry claim/overdue/auto-verify dijalankan manual pada data seed; race redeem 2 user; sampling sah/manipulasi; hotspot muncul pada 3 recurrence.

**Gate Fase 7:** KPI "0 laporan `CLEANED` menggantung" terpenuhi di seed; poin auto-verify parsial + sampling jalan; voucher tuntas tanpa double-redeem.

---

# Fase 8 — PWA, Hardening & QA Rilis (Lintas Role)

- [ ] **[FE]** PWA: manifest + service worker shell caching; ikon; theme color brand.
- [ ] **[BE]** Security pass: rate-limit semua endpoint mutasi, validasi upload server, presigned URL berexpiry, buang EXIF tak relevan sebelum tampil publik, GPS verifikator tidak ditampilkan presisi.
- [ ] **[BE]** Privacy: jalur takedown foto (sudah Fase 6) diuji; kebijakan tampilan foto semi-publik.
- [ ] **[TEST]** Jalankan semua test case prioritas: `01-role-user` §10 (10 case), `02-role-petugas` §9 (9 case), `03-role-admin` §13 (10 case).
- [ ] **[TEST]** QA lintasan KPI PRD §1 (6 KPI) pada data pilot.
- [ ] **[TEST]** `npm run check` + `npm run build` hijau; smoke test di device nyata (GPS, kamera in-app, Google OAuth, Maps viewport Banten).

**Gate Fase 8 = Rilis MVP.** Setelah itu menyusul v1.1 (offline queue upload, notifikasi, grouping duplikat penuh, kalibrasi AI, statistik lanjutan) sesuai `00-overview` §12.

---

# Ringkasan Tracking

| Fase | Fokus | Role utama | Depends on | Status |
| --- | --- | --- | --- | --- |
| 0 | Fondasi: schema, config, design system, shell | semua | — | [x] ✅ |
| 1 | Auth, session, guard, blokir | semua | 0 | [x] ✅ |
| 2 | Lapor multifoto + GPS + AI + map/list | User | 1 | [ ] |
| 3 | Triage + claim + timeout | Petugas (+User klaim) | 2 | [ ] |
| 4 | Before/after in-app + verifikasi + poin | User | 3 | [ ] |
| 5 | Verifikasi petugas + self-verify | Petugas | 4 | [ ] |
| 6 | Panel admin lengkap + config + audit | Admin | 3 (ideal 5) | [ ] |
| 7 | Overdue, auto-verify, sampling, hotspot, voucher | lintas role | 5 + 6 | [ ] |
| 8 | PWA, hardening, QA rilis | lintas role | 7 | [ ] |

Checklist per fase dicentang di bagian masing-masing di atas; tabel ini hanya ringkasan status fase.
