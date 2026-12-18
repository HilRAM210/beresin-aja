# PRD Beresin Aja (revisi verifikasi macet)

Dec 18, 2026 · @Hilram

## 1. Executive Summary

Beresin Aja adalah PWA mobile-first yang membuat pelaporan, pembersihan, dan verifikasi sampah liar di Banten terbayar poin, dengan bukti lokasi yang bisa diaudit dan jalur keluar yang jelas ketika verifikasi tidak datang.

- **Problem Statement**: Sampah liar di ruang publik (jalan, sungai, lahan kosong) jarang dilaporkan dan dibersihkan karena tidak ada insentif, bukti lokasi, dan verifikasi hasil kerja yang terpercaya. Laporan yang sudah dibersihkan juga bisa menggantung tanpa verifikator, sehingga pembersih berisiko dianggap bohong bila sampah muncul lagi.
- **Proposed Solution**: Pengguna melapor dengan foto berlokasi, AI mengestimasi kuantitas, siapa pun (user atau petugas) boleh membersihkan, dan verifikator hybrid (user sekitar atau petugas) memastikan lokasi bersih. Pelapor, pembersih, dan verifikator dibayar poin yang bisa ditukar voucher. Laporan yang macet di verifikasi dinaikkan prioritasnya dan, bila bukti kuat, ditutup lewat auto-verify bersyarat.

**Success Criteria (KPI pilot Banten)**

- ≥70% laporan valid terverifikasi bersih ≤48 jam sejak `VALID`.
- <5% laporan buruh (palsu/invalid yang lolos triage).
- Akurasi bracket AI vs bracket final verifikator ≥80% exact dan ≥95% dalam selisih satu bracket (golden set ≥60 foto).
- 100% kode voucher yang tertukar terlacak ke satu redemption (tidak ada double-redeem).
- 0 poin cair tanpa `VERIFIED_CLEAN`, termasuk yang berstatus `auto_verified`; proporsi auto-verify dipantau dan dibatasi (batas ditetapkan di §5.3).
- 0 laporan `CLEANED` menggantung lebih lama dari `verification_overdue_hours` + `auto_verify_hours` tanpa keputusan (manusia atau auto-verify).

## 2.1 Personas

Satu akun bisa jadi pelapor di laporan A, pembersih di laporan B, dan verifikator di laporan C, tetapi tidak pernah dua peran dalam laporan yang sama (lihat §2.4).

| Persona | Deskripsi |
| --- | --- |
| User/Warga | Login Google atau email+password. Bisa melapor, membersihkan, dan memverifikasi (hybrid). |
| Pelapor | Peran user saat membuat laporan. |
| Pembersih | Peran user/petugas saat meng-claim dan membersihkan laporan. Semua user login boleh (keputusan produk). |
| Verifikator | User lain di sekitar lokasi atau petugas yang menyatakan lokasi bersih/tidak. Tidak boleh orang yang sama dengan pelapor/pembersih laporan itu, kecuali petugas yang membersihkan boleh memverifikasi laporannya sendiri (§2.2, §2.4 poin 1). |
| Petugas | Akun khusus (dibuat admin/superadmin). Triage laporan, ubah status, verifikasi, membersihkan, menangani antrian overdue verifikasi. |
| Admin | CRUD petugas, statistik, konfigurasi aplikasi, blokir user, sampling audit auto-verify. |
| Superadmin | Semua hak admin + kelola admin lain dan konfigurasi sensitif (poin, voucher, auto-verify). |

## 2.2 User Stories & Acceptance Criteria

**Auth**

- Sebagai warga, saya login dengan Google OAuth2 atau email+password agar bisa langsung melapor.
  - AC: 1 email = 1 akun (akun manual dan Google dengan email sama ter-link); password di-hash Argon2id; sesi httpOnly cookie.
- Sebagai admin, saya memblokir user agar akun abuse/sybil tidak bisa beraktivitas.
  - AC: user terblokir tidak bisa login, melapor, claim, verifikasi, atau redeem.

**Melaporkan sampah (hanya user login)**

- Sebagai pelapor, saya melaporkan sampah dengan 1 sampai banyak foto agar tim bisa menemukannya.
  - AC: lokasi laporan = GPS perangkat saat lapor (sumber utama); EXIF GPS foto dibaca sebagai cross-check bila ada, bukan satu-satunya sumber. Titik bisa digeser di map dalam radius ≤100 m dari GPS.
  - AC: di luar wilayah operasional Banten (bounding polygon provinsi) → laporan ditolak dengan pesan jelas.
  - AC: semua foto sebelum wajib berada dalam radius validasi (default ≤100 m, config).
  - AC: AI menganalisis foto → bracket `ringan|sedang|berat` + confidence sebagai estimasi awal `pending`; nilai fixed ditentukan dari foto before pembersih.
  - AC: laporan masuk list dan map, terurut jarak terdekat dari posisi user (default), bisa difilter radius.
- Sebagai pelapor, poin dan reputasi saya naik hanya jika laporan valid dan benar-benar dibersihkan.
  - AC: poin pelapor `pending` sejak laporan dibuat; cair ke `available` hanya saat `VERIFIED_CLEAN`. Laporan `INVALID` → poin pending dibatalkan, reputasi turun (delta config).

**Triage petugas**

- Sebagai petugas, saya memeriksa laporan masuk pertama kali agar laporan palsu tidak menghabiskan usaha pembersihan.
  - AC: petugas menyatakan `VALID` (terbuka untuk di-claim) atau `INVALID` (terminal, hanya petugas yang boleh; verifikator user tidak bisa menghukum pelapor).
  - AC: laporan tidak ditriage dalam window SLA (config) → naik ke antrian prioritas/eskalasi petugas.

**Membersihkan (format claim)**

- Sebagai pembersih (user/petugas), saya meng-claim satu laporan lalu membersihkannya agar tidak rebutan, dan laporan yang sudah di-claim ditandai jelas supaya saya mencari yang lain.
  - AC: claim eksklusif dengan `claimed_expires_at` (config, mis. 24 jam); selama `CLAIMED`, laporan tidak bisa di-claim lagi.
  - AC: di map dan list, laporan ter-claim ditandai jelas (mis. badge “Sudah di-claim, cari yang lain”) dan secara default tidak bisa diklik untuk claim.
  - AC: claim kedaluwarsa → laporan kembali `VALID`, bisa di-claim ulang siapa pun.
  - AC: tidak bisa meng-claim laporan sendiri (sebagai pelapor).
  - AC: sebelum membersihkan, pembersih wajib mengunggah foto before versinya sendiri: in-app camera di lokasi saat tiba, GPS+timestamp dicatat server, jarak ke titik laporan ≤ radius validasi. Foto ini sumber nilai fixed (bracket final) untuk poin pembersih; bracket dari foto pelapor hanya estimasi awal. Multifoto before diperbolehkan.
  - AC: foto after wajib in-app camera dengan GPS+timestamp server dan jarak ke titik laporan ≤ radius validasi (default ≤100 m). Foto galeri untuk after ditolak. Multifoto after diperbolehkan, semuanya wajib dalam radius.
  - AC: setelah foto after terunggah → status `CLEANED`, menunggu verifikasi; poin pembersih masih `pending`.

**Verifikasi hybrid**

- Sebagai verifikator (user sekitar atau petugas), saya menyatakan lokasi benar-benar bersih berdasarkan kunjungan fisik agar klaim bersih tidak bisa dipalsukan.
  - AC: hanya user yang check-in GPS dalam radius verifikator dari titik laporan (default ≤500 m, config), reputasinya memenuhi minimum (config), dan bukan pelapor/pembersih laporan itu yang boleh memverifikasi.
  - AC (petugas): petugas yang mengerjakan pembersihan boleh sekaligus memverifikasi laporannya sendiri, dibebaskan dari syarat reputasi/radius user dan larangan self-verification antar peran. Tetap tidak boleh bila ia pelapornya. Poin pembersih dan verifikator tetap tercatat terpisah di ledger; poin pelapor cair normal saat `VERIFIED_CLEAN`.
  - AC: verifikator menyatakan `VERIFIED_CLEAN` (semua poin pending cair) atau `REJECTED_AFTER` (foto after tidak meyakinkan → laporan kembali `VALID`, pembersih tanpa poin, claim dibatalkan). Berlaku juga untuk `REJECTED_AFTER` oleh petugas atas laporannya sendiri.
  - AC (konfirmasi bracket): verifikator mengonfirmasi bracket final dari foto before pembersih. Bila volume berubah antara lapor dan pembersihan, poin pembersih mengikuti bracket final. Kenaikan bracket di atas estimasi pelapor wajib dikonfirmasi verifikator sebelum cair, dengan cap maksimum (config).
  - AC: laporan tidak diverifikasi dalam deadline verifikasi (config) → eskalasi otomatis ke antrian verifikasi petugas.

**Verifikasi macet (overdue dan auto-verify)**

- Sebagai pembersih, saya tidak dirugikan ketika tidak ada verifikator yang datang, agar kerja saya tetap dihargai.
  - AC: laporan `CLEANED` yang belum diverifikasi lewat `verification_overdue_hours` (usulan 72 jam) pindah ke `OVERDUE_VERIFICATION` dan tampil di antrian semua petugas dengan prioritas.
  - AC: auto-verify hanya jalan bila `auto_verify_enabled` aktif, laporan overdue melewati `auto_verify_hours` tambahan (usulan 48 jam), dan semua syarat terpenuhi: foto before dan after in-app dalam radius; selisih waktu before→after wajar; reputasi pembersih ≥ ambang; tidak ada `REJECTED_AFTER` atau flag manipulasi pada laporan itu.
  - AC: hasil auto-verify berflag `auto_verified`. Poin pembersih cair sebesar `auto_verify_point_ratio` (usulan 70%); sisanya tetap `pending` sampai sampling admin atau di-`revoked`.
  - AC: semua laporan `auto_verified` masuk antrian sampling audit admin.
  - AC: keterlambatan verifikasi tidak menghanguskan poin pending dan tidak menurunkan reputasi pembersih.
  - AC: sampah baru di titik yang sama setelah `CLEANED` tidak mengubah status laporan lama dan tidak menurunkan reputasi pembersih lama (lihat §2.3, `recurrence`).

**Poin, reputasi, voucher**

- Sebagai user, saya mendapat poin sebagai pelapor, pembersih, dan verifikator, tertinggi untuk pembersih, agar kontribusi dihargai.
  - AC (usulan default, semua bisa diubah admin): pelapor 10 poin; pembersih = bracket final × pengali (`ringan` 20 / `sedang` 35 / `berat` 50), bersumber dari foto before pembersih yang dikonfirmasi verifikator; verifikator 5 poin. Semua masuk ledger `pending` dan cair menjadi `available` hanya pada `VERIFIED_CLEAN` (termasuk auto-verify sesuai rasio di atas).
  - AC: reputasi (skor 0–100, awal 50) naik saat laporan yang dilapor mencapai `VERIFIED_CLEAN`, turun saat laporan `INVALID`; delta config.
- Sebagai user, saya menukar poin menjadi voucher makanan/Gojek agar poin bernilai nyata.
  - AC: MVP memakai stok kode manual yang di-upload admin; redeem mendebit poin secara atomik dan mengklaim tepat satu kode `TERSEDIA` → `TERTUKAR` (tidak mungkin double-redeem); belum ada integrasi API partner.

**Petugas dan Admin**

- Sebagai petugas, saya melihat map (Banten), list laporan, mengubah status, memverifikasi, dan membersihkan.
- Sebagai admin/superadmin, saya CRUD petugas, melihat statistik, mengatur konfigurasi (nilai poin, radius, SLA/deadline verifikasi, timeout claim, parameter auto-verify, katalog dan stok voucher), memblokir user, dan memeriksa sampel auto-verify.
  - AC: semua perubahan konfigurasi sensitif tercatat di audit log.

## 2.3 State Machine Laporan

Setiap laporan `CLEANED` berujung pada keputusan: verifikator manusia, atau auto-verify bila tidak ada yang memutuskan dan bukti kuat.

*Diagram: CLEANED tidak menggantung: overdue lalu verifikasi atau auto-verify (state machine laporan · 9 status, 1 keputusan verifikator)*

Mode petugas: pemegang claim yang berstatus petugas boleh membersihkan dan memverifikasi laporannya sendiri (`CLAIMED` → `CLEANED` → `VERIFIED_CLEAN`); user biasa tetap dilarang self-verify. Dari `OVERDUE_VERIFICATION`, verifikator manusia tetap bisa menyatakan `VERIFIED_CLEAN` atau `REJECTED_AFTER`; auto-verify hanya berjalan setelah `auto_verify_hours` dan bila semua syarat bukti di §2.2 terpenuhi.

## 2.4 Anti-Fraud & Aturan Bisnis

1. **Segregation of duties (dengan satu pengecualian petugas)**: untuk user biasa, pelapor ≠ pembersih ≠ verifikator dalam satu laporan. Tanpa ini, satu orang + 2 akun palsu bisa mencetak poin tanpa membersihkan apa pun. Pengecualian: petugas yang membersihkan boleh sekaligus memverifikasi laporannya sendiri (tetap tidak boleh jadi pelapornya). Risiko dimitigasi audit log dan sampling admin, karena petugas adalah akun terverifikasi bentukan admin.
2. **Poin dua fase**: `pending` → `available` hanya di `VERIFIED_CLEAN`. Poin tidak pernah cair dari sekadar melapor atau mengunggah foto after.
3. **Bukti lokasi foto before/after**: in-app camera + GPS/timestamp server + cek jarak ke titik laporan. Radius mengukur jarak titik, bukan klaim EXIF.
4. **AI bukan penentu poin**: AI hanya memberi bracket estimasi dari foto pelapor. Nilai fixed bersumber dari foto before pembersih (in-app, di lokasi), dikonfirmasi verifikator, dan dibatasi cap. Pembersih dibayar sesuai kondisi yang benar-benar ia bersihkan.
5. **Hanya petugas yang menyatakan `INVALID`**, sehingga reputasi pelapor tidak bisa dijatuhkan user lain.
6. **Claim eksklusif + timeout** mencegah race dua pembersih dan laporan nyangkut; laporan ter-claim ditandai jelas di map/list.
7. **Eskalasi SLA** agar laporan tidak menggantung menunggu verifikator sukarela.
8. **Duplikasi**: laporan lain dalam radius + jendela waktu yang sama (config) ditautkan sebagai `duplicate` dari laporan utama; hanya pelapor utama yang berhak poin pelapor (admin bisa override).
9. **1 email terverifikasi = 1 akun** untuk mengurangi sybil farming voucher.
10. **Kegagalan verifikasi sistemik tidak dibebankan ke pembersih.** Reputasi pembersih turun hanya lewat `REJECTED_AFTER` yang dinyatakan verifikator/petugas atas dasar foto, bukan karena kondisi lokasi di kemudian hari atau antrian verifikasi yang macet.
11. **Recurrence adalah sinyal, bukan sanksi.** Titik dengan ≥N laporan `recurrence` dalam periode tertentu (`hotspot_threshold`) ditandai hotspot di dashboard admin sebagai informasi untuk Dinas.
12. **Auto-verify diawasi.** Setiap `auto_verified` masuk sampling audit admin; bila temuan manipulasi melewati ambang, admin mematikan `auto_verify_enabled`.

## 2.5 Non-Goals (MVP)

- Di luar Provinsi Banten (kota/provinsi lain = v2.0).
- Aplikasi native (mobile web/PWA saja).
- Integrasi API partner voucher (stok kode manual dulu).
- Pelacakan GPS real-time pembersih sepanjang perjalanan (hanya check-in titik foto/verifikasi).
- Penggantian verifikator oleh AI (AI hanya estimasi jumlah sampah).
- Pembayaran tunai / cash-out poin.
- Mode offline penuh (antrean upload offline = v1.1).

## 3. AI System Requirements

AI hanya memberi estimasi kuantitas sampah; ia tidak pernah menentukan poin atau menilai kebersihan.

- **Pendekatan**: provider-agnostic lewat endpoint OpenAI-compatible (chat/completions dengan vision). Konfigurasi via env/config: `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`, timeout, dan batas biaya per laporan.
- **Input**: (a) foto before dari pelapor → bracket estimasi awal; (b) foto before dari pembersih → bracket kandidat final (sumber nilai fixed, wajib dikonfirmasi verifikator). Dipanggil maksimal 2× per laporan (maks. N foto per panggilan, config); hasil selalu tersimpan sebagai estimasi `pending`.
- **Output terstruktur (JSON)**: `{ "bracket": "ringan|sedang|berat", "confidence": 0.0–1.0, "estimatedKgRange": "...", "debrisTypes": ["..."] }`.
- **Kegagalan AI**: timeout/error → bracket `null`, laporan tetap masuk dan ditandai `needs_manual_bracket`; verifikator/petugas mengisi bracket final. AI tidak boleh memblokir alur laporan. Auto-verify tidak pernah berjalan pada laporan `needs_manual_bracket` yang belum punya bracket final.
- **Evaluasi**: golden set ≥60 foto lapangan Banten berlabel manusia. Gate rilis: akurasi exact ≥80%, dalam-satu-bracket ≥95%, error rate panggilan <2% (di luar outage provider). Re-evaluasi setiap ganti model/provider.
- **Anti-gaming**: semua bracket AI bersifat estimasi `pending`. Poin pembersih memakai bracket dari foto before pembersih yang dikonfirmasi verifikator, dengan cap maksimum (config); kenaikan di atas estimasi pelapor tidak pernah cair otomatis. Foto before wajib in-app + radius + timestamp server.

## 4. Technical Specifications

Stack tetap SvelteKit + Drizzle/PostgreSQL tanpa service terpisah; revisi ini menambah satu status, beberapa kolom, dan konfigurasi auto-verify.

### 4.1 Pilihan Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Frontend/app | SvelteKit, mobile-first, PWA (manifest + service worker; shell caching) |
| Styling/icon | Tailwind CSS, Lucide icons |
| Backend/ORM | Drizzle ORM di atas PostgreSQL; auth dan logika server di SvelteKit (load/actions/endpoints) |
| Object storage | Cloudflare R2 (S3 API), bucket privat, baca via URL presigned bila perlu |
| Maps | Google Maps JS API + geolocation HTML5 |
| Auth | Google OAuth2; email+password (Argon2id) dengan linking 1-email-1-akun |
| Job terjadwal | Cron/worker di SvelteKit untuk expiry claim, eskalasi SLA, overdue verifikasi, dan auto-verify |

### 4.2 Arsitektur

Perangkat user (PWA, kamera in-app, GPS) berbicara ke satu aplikasi SvelteKit yang memanggil service internal, PostgreSQL, Cloudflare R2, Google Maps, dan endpoint AI.

*Diagram: Satu aplikasi SvelteKit di tengah, lima layanan luar di sekelilingnya (arsitektur · 1 aplikasi, 5 layanan luar)*

PWA memanggil Google Maps langsung dan semua logika lewat satu aplikasi SvelteKit; job terjadwal (expiry claim, eskalasi SLA, overdue verifikasi, auto-verify) berjalan di service Report.

### 4.3 Model Data

| Tabel | Kolom utama |
| --- | --- |
| `users` | id, email, name, password\_hash (nullable), google\_sub (nullable), role (`user\|petugas\|admin\|superadmin`), reputation, is\_blocked, created\_at |
| `reports` | id, reporter\_id, title, description, status (`reported\|valid\|claimed\|cleaned\|overdue_verification\|verified_clean\|rejected_after\|invalid\|expired`), lat, lng, place\_label, bracket\_ai, bracket\_cleaner, bracket\_final, confidence, claimed\_by, claimed\_at, claimed\_expires\_at, cleaned\_at, **overdue\_at**, verified\_by, verified\_at, **auto\_verified**, triaged\_by, sla\_deadline, duplicate\_of\_id, **related\_report\_id**, **relation\_type** (`duplicate\|recurrence`), created\_at, updated\_at |
| `report_photos` | id, report\_id, stage (`before_reporter\|before_cleaner\|after`), r2\_key, lat, lng, captured\_at, exif\_lat/exif\_lng (nullable), created\_at |
| `verifications` | id, report\_id, verifier\_id, result (`clean\|rejected_after`), bracket\_final, verifier\_lat/lng, created\_at |
| `point_ledger` | id, user\_id, report\_id (nullable), role (`reporter\|cleaner\|verifier`), points, state (`pending\|available\|revoked`), created\_at. Sumber kebenaran saldo = agregasi ledger `available` |
| `vouchers` | id, name, kind (`makanan\|gojek\|...`), point\_cost, is\_active |
| `voucher_codes` | id, voucher\_id, code, state (`tersedia\|tertukar\|expired\|disabled`), redeemed\_by, redeemed\_at |
| `redemptions` | id, user\_id, voucher\_id, voucher\_code\_id, points\_spent, created\_at |
| `app_config` | key/value untuk semua angka di §2.2 dan §2.4 |
| `audit_log` | actor\_id, action, entity, before/after, created\_at |

Kolom tebal adalah tambahan revisi ini.

### 4.4 Konfigurasi Baru (`app_config`)

| Key | Usulan default | Fungsi |
| --- | --- | --- |
| `verification_overdue_hours` | 72 | Batas `CLEANED` sebelum pindah ke `OVERDUE_VERIFICATION` |
| `auto_verify_enabled` | false di pilot awal | Saklar auto-verify; hanya superadmin yang bisa mengubah |
| `auto_verify_hours` | 48 | Tambahan waktu di overdue sebelum auto-verify dievaluasi |
| `auto_verify_point_ratio` | 0.7 | Porsi poin pembersih yang cair saat auto-verify |
| `auto_verify_min_reputation` | ikut ambang verifikator | Reputasi minimum pembersih untuk auto-verify |
| `hotspot_threshold` | 3 laporan `recurrence` / 30 hari | Batas penandaan hotspot |

### 4.5 Integrasi

| Integrasi | Dipakai untuk |
| --- | --- |
| Google OAuth2 | Login sosial dan linking akun |
| Google Maps JS API | Map Banten, pin, jarak, urutan terdekat |
| Cloudflare R2 (S3 API) | Penyimpanan foto before/after |
| OpenAI-compatible vision API | Estimasi bracket (provider bebas) |
| PostgreSQL (Drizzle) | Seluruh data transaksional |

### 4.6 Security & Privacy

- Password Argon2id; cookie sesi `HttpOnly` + `Secure` + `SameSite=Lax`; proteksi CSRF bawaan SvelteKit.
- Upload divalidasi tipe dan ukuran di server; rate-limit untuk melapor, claim, verifikasi, redeem.
- Foto semi-publik (bukti laporan); metadata lokasi foto yang tidak relevan dibuang sebelum tampil publik.
- GPS check-in verifikator disimpan sebagai bukti audit, tidak ditampilkan publik secara presisi.
- Audit log untuk aksi petugas/admin: triage invalid, ubah status, blokir, ubah config, stok voucher, serta setiap keputusan auto-verify.

## 5. Risks & Roadmap

### 5.1 Phased Rollout

| Fase | Isi |
| --- | --- |
| MVP | Auth (Google + email/password); lapor multifoto + GPS/EXIF + gate Banten; AI bracket; map dan list terdekat; triage petugas; claim + timeout (CLAIMED terlihat jelas); foto before pembersih + foto after in-app dengan cek radius; verifikasi hybrid (segregation + check-in; petugas boleh bersihin sekaligus verifikasi; konfirmasi bracket final); **overdue verifikasi + auto-verify bersyarat (default nonaktif di pilot awal)**; **relasi recurrence dan penandaan hotspot**; poin ledger dua fase; reputasi; voucher stok manual + redeem; panel petugas dan admin (CRUD petugas, statistik, config, blokir, sampling audit auto-verify) |
| v1.1 | PWA offline queue untuk upload foto, notifikasi perubahan status (termasuk peringatan overdue), grouping duplikat otomatis penuh, kalibrasi AI dari data verifikasi, statistik dan ekspor lanjutan |
| v2.0 | Ekspansi wilayah di luar Banten, integrasi API partner voucher, leaderboard/level, multi-bahasa |

### 5.2 Technical & Operational Risks

- **GPS spoofing / fake check-in**: mitigasi MVP = in-app capture + timestamp server + segregation of duties + reputasi; risiko residual diterima dan dipantau via audit dan sampel petugas.
- **Foto after palsu**: cek radius + kemiripan sudut pandang dengan before dibantu verifikator lapangan; AI tidak dipakai sebagai hakim kebersihan.
- **Foto before pembersih dipalsukan untuk menaikkan bracket**: wajib in-app + radius + timestamp server; bracket final cair setelah dikonfirmasi verifikator, ada cap maksimum.
- **Kelangkaan verifikator**: SLA eskalasi ke petugas mencegah laporan menggantung; bila volume rendah, petugas jadi verifikator default.
- **Petugas tidak aktif (antrian overdue juga macet)**: laporan `OVERDUE_VERIFICATION` dinaikkan ke semua petugas; bila tetap tidak ada keputusan, auto-verify bersyarat menutupnya agar pembersih tidak dirugikan.
- **Auto-verify disalahgunakan (kolusi pembersih, foto after palsu lolos tanpa mata manusia)**: poin hanya cair sebagian (`auto_verify_point_ratio`), syarat bukti kuat, reputasi minimum, semua kasus masuk sampling audit, dan saklar `auto_verify_enabled` bisa dimatikan superadmin.
- **Sampah muncul lagi dan dianggap kesalahan pembersih**: ditangani lewat `recurrence` (laporan terpisah, status laporan lama tidak berubah) dan aturan §2.4 poin 10.
- **Biaya AI dan Maps**: AI maksimal 2× per laporan; Maps dibatasi viewport Banten; monitoring biaya masuk statistik admin.
- **Sybil farming voucher**: 1 email terverifikasi = 1 akun, poin pending sampai terverifikasi bersih, redeem hanya dari saldo `available`.
- **Kualitas AI antar-provider**: golden set + gate akurasi wajib lolos sebelum ganti model/provider.
- **Privasi foto**: wajah/plat nomor bisa tampil; tampilkan hanya foto laporan, buang EXIF tak relevan, sediakan jalur takedown via admin.

### 5.3 Keputusan yang Masih Terbuka

Default usulan sudah tertulis; tinggal dikunci.

1. Nilai eksak poin, pengali bracket, dan delta reputasi.
2. Radius default: validasi foto 100 m, check-in verifikator 500 m, grouping duplikat/recurrence; apakah per-bracket berbeda.
3. Minimum reputasi dan radius untuk verifikator user (calon: reputasi ≥60 dan ≤5 km dari laporan).
4. SLA triage, deadline verifikasi, timeout claim, expiry laporan.
5. Batas multifoto per laporan dan ukuran foto maksimum.
6. **Nilai final `verification_overdue_hours`, `auto_verify_hours`, `auto_verify_point_ratio`, dan apakah sisa poin (30%) di-`revoked` atau tetap `pending` sampai sampling admin.**
7. **Apakah auto-verify aktif sejak pilot atau dinyalakan setelah ada data kualitas petugas; batas proporsi auto-verify yang masih dapat diterima.**
8. **Definisi “hotspot”: jumlah laporan `recurrence`, periode, dan radius.**

## Ringkasan Perubahan dari PRD-1

Revisi ini menutup celah laporan `CLEANED` yang tidak pernah diverifikasi dan mencegah pembersih dianggap bohong karena sampah muncul lagi.

| Bagian | Perubahan |
| --- | --- |
| §1 KPI | KPI poin cair mencakup `auto_verified`; tambah KPI 0 laporan `CLEANED` menggantung melewati batas overdue + auto-verify |
| §2.2 Verifikasi | Bagian baru “Verifikasi macet”: overdue, auto-verify bersyarat, poin parsial, sampling audit, perlindungan pembersih |
| §2.3 State machine | Status baru `OVERDUE_VERIFICATION`; `CLEANED`/overdue tidak pernah `EXPIRED`; relasi `recurrence` ke laporan baru |
| §2.4 Anti-fraud | Poin baru 10 (kegagalan sistemik bukan salah pembersih), 11 (recurrence = sinyal), 12 (pengawasan auto-verify) |
| §3 AI | Auto-verify tidak berjalan pada laporan yang belum punya bracket final (`needs_manual_bracket`) |
| §4 Teknis | Kolom `overdue_at`, `auto_verified`, `related_report_id`, `relation_type`; 6 config baru; job terjadwal |
| §5 Risiko | Risiko petugas tidak aktif, penyalahgunaan auto-verify, dan recurrence; 3 keputusan terbuka baru |
