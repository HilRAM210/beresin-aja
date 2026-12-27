# Beresin Aja

PWA mobile-first untuk pelaporan, pembersihan, dan verifikasi sampah liar di Provinsi Banten — pelapor, pembersih, dan verifikator dibayar poin yang bisa ditukar voucher.

> **Status**: MVP dalam pengembangan (mengikuti `docs/plans/04-phase-implementation.md`).
> Sumber kebutuhan lengkap: [`docs/plans/PRD.md`](docs/plans/PRD.md).

## Tech Stack

| Lapisan | Pilihan |
| --- | --- |
| Frontend/app | SvelteKit 3 + Svelte 5 (runes), mobile-first PWA |
| Styling | Tailwind CSS v4 (`@theme`), Lucide icons, font Plus Jakarta Sans |
| Backend/ORM | Drizzle ORM + PostgreSQL (driver `postgres`, aman PgBouncer/Neon) |
| Object storage | Cloudflare R2 (S3 API via `aws4fetch`) |
| Maps | Google Maps JS API + Geolocation HTML5 |
| Auth | Google OAuth2 + email/password (Argon2id), sesi cookie HttpOnly |
| Scheduler | `node-cron` di proses `@sveltejs/adapter-node` (mulai Fase 7) |

## Prasyarat

- **Node.js ≥ 22.17** (wajib untuk SvelteKit 3)
- **PostgreSQL** lokal (mis. `postgres://postgres:password@127.0.0.1:5432/laporsampah`) atau Neon
- Kredensial **Google Cloud** (OAuth2 Client ID/Secret + Maps API key) — bisa dilewati dulu untuk UI, tapi login Google & peta butuh ini
- Kredensial **Cloudflare R2** (untuk foto) — opsional saat development awal, wajib sejak Fase 2 (unggah foto)

## Menjalankan

```sh
# 1. Install dependensi
npm install

# 2. Siapkan environment
cp .env.example .env
# lalu isi nilai-nilainya (lihat tabel di bawah)

# 3. Siapkan database (buat DB dulu, mis. `createdb laporsampah` untuk lokal)
npm run db:migrate     # terapkan migrasi (folder drizzle/)
npm run db:seed:dev    # development: config + 1 admin + voucher contoh + fixture petugas [DEMO]
# (produksi: cukup `npm run db:seed` → config + 1 admin saja, tanpa data contoh)

# 4. Jalankan dev server
npm run dev            # → http://localhost:5173
```

### Variabel `.env`

| Variabel | Wajib? | Fungsi |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | Koneksi PostgreSQL |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | ✅ untuk login Google | OAuth2 Google |
| `GOOGLE_REDIRECT_URI` | Opsional | Override redirect URI OAuth. Kosongkan agar otomatis `{origin request}/auth/google/callback` (localhost, LAN, atau tunnel HTTPS). Isi untuk domain tetap. |
| `GOOGLE_MAPS_API_KEY` | ✅ untuk peta | Google Maps JS API (dipakai di browser) |
| `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | ✅ sejak unggah foto | Cloudflare R2 (bucket privat, baca via presigned URL). |
| `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL` | Opsional | Estimasi bracket sampah (OpenAI-compatible vision). Bila kosong, estimasi AI dilewati dan laporan tetap dibuat. |
| `CRON_SECRET` | Fase 7 | Proteksi endpoint `/api/jobs/[job]` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | ✅ untuk `db:seed` | Akun admin pertama yang dibuat saat seed (wajib diisi, min. 8 karakter; tidak ada password default) |
| `ORIGIN` | ✅ untuk build/tunnel | Origin publik tetap (mis. `https://domain-tunnel-kamu`) — dipakai CSRF form action & redirect OAuth. Wajib sama dengan URL yang dibuka browser. |
| `PORT` | Opsional | Port server `node build` (default adapter-node 4173; di contoh ini 5500). |
| `BODY_SIZE_LIMIT` | ✅ untuk upload foto | Batas ukuran body request adapter-node (default **512K** — foto HP bisa kena 413; isi `32M` untuk 5 foto × 5 MB). |

**Google Console**: daftarkan URL callback yang kamu pakai di *Authorized redirect URIs* — untuk lokal `http://localhost:5173/auth/google/callback`; untuk domain tunnel tetap, daftarkan `https://<domain-tetap>/auth/google/callback` (samakan dengan `ORIGIN` / `GOOGLE_REDIRECT_URI`).

### PWA & akses HP lewat tunnel (domain tetap)

Service worker hanya aktif di build produksi dan butuh secure context (HTTPS/localhost — kamera in-app & GPS juga). Isi dulu di `.env`:

```env
PORT=5500
ORIGIN=https://<domain-tunnel-kamu>   # HARUS sama dengan URL yang dibuka browser
BODY_SIZE_LIMIT=32M                   # default adapter-node 512K → foto HP kena 413
```

Lalu jalankan build produksi dan server Node-nya:

```sh
npm run build
npm run start          # = node --env-file=.env build (port & origin dari .env)
# atau sekali jalan: npm run serve:build
```

Arahkan tunnel Cloudflare ke `http://localhost:5500`:

```sh
cloudflared tunnel --url http://localhost:5500
```

Buka URL `https://<domain-tunnel>/login` di Chrome Android → Install app.

Catatan penting:
- **Jangan pakai `npm run dev` / `npm run preview` untuk uji tunnel HTTPS** — keduanya tidak memakai `ORIGIN` adapter-node, sehingga POST form bisa ditolak **403 "Cross-site POST form submissions are forbidden"**.
- Selama `ORIGIN` diisi domain tunnel, akses langsung ke `http://localhost:5500` untuk submit form tetap diizinkan lewat `csrf.trustedOrigins` di `vite.config.ts` (khusus localhost:5500). Untuk dev harian biasa tetap `npm run dev` di port 5173.
- Alternatif tanpa `ORIGIN`: set `PROTOCOL_HEADER=x-forwarded-proto` (dan `HOST_HEADER=x-forwarded-host` bila proxy meneruskannya) saat menjalankan `node build`.
- Bila upload foto gagal dengan pesan ukuran terlalu besar → naikkan `BODY_SIZE_LIMIT` (mis. `64M`).

### Akun demo (hasil seed)

| Role | Email | Password |
| --- | --- | --- |
| Admin | sesuai `ADMIN_EMAIL` di `.env` | sesuai `ADMIN_PASSWORD` di `.env` *(wajib diisi untuk `db:seed` / `db:seed:dev`; tidak ada default)* |
| Petugas (fixture dev) | `petugas.demo@beresinaja.local` | `petugas123` *(hanya dari `db:seed:dev` / `db:seed:petugas`)* |

Ganti password admin sebelum dipakai di luar development. Fixture dev petugas (`npm run db:seed:petugas` atau `npm run db:seed:dev`) membuat 9 laporan contoh `[DEMO]` di berbagai status + foto contoh di R2; jalankan `npm run db:seed:petugas -- --reset` untuk membuat ulang. Akun `pelapor.demo@beresinaja.local` dan `pembersih.demo@beresinaja.local` dari fixture yang sama dibuat tanpa password — hanya sebagai pemilik data demo, jadi tidak bisa login email/password.

## Script yang Tersedia

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Dev server (`http://localhost:5173`) |
| `npm run build` / `npm run preview` | Build produksi (`build/`, adapter-node) & preview |
| `npm run start` | Jalankan `build/` dengan env `.env` (port dari `PORT`, default 5500 di contoh) |
| `npm run serve:build` | Build lalu langsung jalankan `npm run start` |
| `npm run check` | `svelte-check` + type check (target: 0 error) |
| `npm test` / `npm run test:watch` | Unit test (vitest) |
| `npm run db:generate` | Generate migrasi dari perubahan `src/lib/server/db/schema.ts` |
| `npm run db:migrate` | Terapkan migrasi ke database |
| `npm run db:push` | Push skema langsung (eksperimen lokal, tanpa file migrasi) |
| `npm run db:seed` | Seed **prod-safe** & idempoten: config `app_config` + **1 akun admin** (`ADMIN_EMAIL`/`ADMIN_PASSWORD` wajib diisi). Tanpa voucher/data contoh. |
| `npm run db:seed:dev` | Seed **development**: seed prod-safe + 3 voucher contoh + fixture laporan petugas `[DEMO]` |
| `npm run db:seed:petugas` | Fixture dev petugas: 9 laporan `[DEMO]` semua status + foto contoh R2 (tambah `-- --reset` untuk buat ulang; hanya DB lokal) |
| `npm run db:fresh` | **Hapus semua schema** → migrasi dari nol → `db:seed`. Butuh konfirmasi (atau `-- --yes`); tolak DB remote kecuali `-- --force`; tolak `NODE_ENV=production` |
| `npm run db:fresh:dev` | Seperti `db:fresh` + seed dev (voucher contoh + fixture petugas). Contoh: `npm run db:fresh:dev -- --yes` |
| `npm run db:repair:rejected` | Perbaikan data: arsipkan foto bukti dari percobaan yang ditolak (`rejected_after`) & benahi laporan stuck. Dry-run default; tambah `-- --apply` untuk menerapkan |

### Database: development vs produksi

| Kebutuhan | Perintah | Isi database |
| --- | --- | --- |
| Setup awal dev / reset total dev | `npm run db:fresh:dev -- --yes` | Config default, 1 admin dari `.env`, 3 voucher contoh, fixture `[DEMO]` |
| Seed dev tanpa hapus data | `npm run db:seed:dev` | Sama seperti di atas (idempoten, skip yang sudah ada) |
| Setup awal produksi | `npm run db:migrate && npm run db:seed` | Config default + **1 akun admin** dari `ADMIN_EMAIL`/`ADMIN_PASSWORD` saja |
| Seed ulang config produksi | `npm run db:seed` | Idempoten; tidak menimpa config yang sudah ada, tidak membuat voucher/data contoh |

> `db:fresh` / `db:fresh:dev` bersifat **destruktif** (semua tabel & data dihapus). Script menolak berjalan bila `DATABASE_URL` bukan localhost/127.0.0.1 (kecuali `-- --force`) atau `NODE_ENV=production`. Seed prod tidak lagi punya password default — `ADMIN_EMAIL` dan `ADMIN_PASSWORD` wajib diisi di `.env`.

## Struktur Singkat

```
drizzle/            # migrasi versioned (drizzle-kit)
scripts/seed.ts     # seed idempoten (dijalankan di luar runtime SvelteKit)
src/
  hooks.server.ts   # isi event.locals.user dari cookie sesi
  env.ts            # definisi env typed (defineEnvVars)
  service-worker/   # PWA: precache aset immutable + fallback /offline (hanya build produksi)
  lib/
    components/     # ui/ (design system) + layout/ (PhoneShell, SidebarShell) + map/ + user/ (kamera in-app, pemilih lokasi, kartu laporan)
    server/
      auth/         # password, session, google oauth, rate-limit, guards
      services/     # config, audit, geo, points, reports/ (state, create, cleaner, user, relations), ai/estimate, voucher/redeem, storage/r2
      db/           # schema Drizzle + koneksi
    utils/          # format, forms, geo (dipakai komponen user)
  routes/
    (auth)          # login, register
    (user)          # beranda, laporan (+ /buat, /[id]), notifikasi, profil (+ /riwayat), voucher
    (petugas)       # triage, verifikasi, tugas, peta, riwayat
    (admin)         # dashboard, laporan, pengguna, petugas, voucher, config, audit, sampling, hotspot
    api/            # geo/banten (batas provinsi), reports/[id]/photos
    auth/google     # alur OAuth Google
    offline         # halaman fallback service worker (di-prerender)
static/             # manifest.webmanifest + ikon PWA (192/512/maskable, apple-touch-icon)
```

## Catatan Pengembangan

- **Alias `#lib`**: SvelteKit 3 menghapus modul `$lib` — import dari `src/lib` pakai `#lib/...` (subpath imports di `package.json`).
- **Jalankan migrasi setiap ganti schema** via `npm run db:generate` + `npm run db:migrate` (bukan `db:push`) agar riwayat migrasi tetap utuh.
- **Unit test** fokus ke logika murni (state machine, poin, geo, config) — tidak butuh DB. Test integrasi/E2E menyusul di fase terkait.
- **Service worker** (`src/service-worker/`) hanya terdaftar di build produksi dan punya `tsconfig.json` sendiri (extends `$app/tsconfig/service-worker`); root `tsconfig.json` meng-exclude folder itu agar typecheck aplikasi tidak ikut memeriksa kode SW.
- **Foto wajib dari kamera in-app**: server menolak laporan dan foto before/after tanpa flag `fromCamera=true` (galeri tidak diterima) supaya GPS tidak bisa dimanipulasi. Geofence Banten divalidasi via `/api/geo/banten`.
- **Env di server**: pakai `$app/env/private`, bukan `process.env` — Vite dev tidak mengisi `process.env` untuk modul env terdefinisi, jadi nilai seperti `AI_*` bisa kosong diam-diam saat dev.
- **Rencana lengkap**: `docs/plans/00-overview.md` (fondasi & keputusan teknis), `01/02/03-role-*.md` (alur per role), `04-phase-implementation.md` (urutan eksekusi & tracking).
