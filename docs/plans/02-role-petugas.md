# Plan Role: Petugas

Patokan UI: `docs/prototype-petugas.html` (sidebar desktop + drawer mobile, tabel, badge, Chart.js untuk chart kecil).
Sumber aturan: `docs/PRD.md` §2.1–§2.4 (khususnya aturan petugas).

Akses: akun `role = petugas` (dibuat admin via CRUD petugas). Admin juga bisa mengakses panel petugas.

> Perbedaan dengan prototype yang **wajib ikut PRD**:
>
> 1. "Panduan Cepat" prototype melarang petugas memverifikasi laporannya sendiri → **salah menurut PRD**. Petugas yang **membersihkan** laporan BOLEH sekaligus **memverifikasi** laporannya sendiri (dibebaskan syarat reputasi/radius check-in user). Tetap TIDAK BOLEH bila ia **pelapor** laporan itu. Poin pembersih & verifikator tetap tercatat terpisah di ledger.
> 2. Tabel prototype tanpa `OVERDUE_VERIFICATION`, `needs_manual_bracket`, dan konfirmasi bracket final → semuanya ditambahkan.
> 3. Deadline verifikasi prototype (24 jam) bukan `verification_overdue_hours`; ikuti timeline PRD: eskalasi 24 jam → `OVERDUE_VERIFICATION` 72 jam → auto-verify +48 jam.

---

## 1. Route & Layar

| Route | Layar (prototype) | Isi |
| --- | --- | --- |
| `/petugas` | Dashboard (`page-dashboard`) | statistik antrian, peta wilayah, antrian triage terbaru, prioritas hari ini |
| `/petugas/triage` | Triage Laporan (`page-triage`) | daftar `REPORTED`, keputusan VALID/INVALID |
| `/petugas/verifikasi` | Verifikasi Kebersihan (`page-verifikasi`) | antrian `CLEANED` + `OVERDUE_VERIFICATION` |
| `/petugas/tugas` | Tugas Saya (`page-tugas`) | laporan yang diklaim petugas (before/after, selesaikan) + panduan |
| `/petugas/peta` | Peta Laporan (`page-peta`) | sebaran per status, klik pin → detail |
| `/petugas/riwayat` | Riwayat Aksi (`page-riwayat`) | aksi petugas (jejak audit miliknya) |

Header/segmen seperti prototype: pencarian global, badge counter antrian (`badgeTriage`, `badgeVerify`) — `badgeVerify` memuat jumlah `CLEANED` + `OVERDUE_VERIFICATION` (overdue diberi badge merah terpisah).

---

## 2. Dashboard

- Stat cards (mengikuti prototype): Laporan perlu triage (SLA terlewat diberi warna), Menunggu verifikasi, **Overdue verifikasi** (baru), Tugas saya aktif.
- Peta wilayah operasional (Google Maps, viewport Banten) dengan pin per status.
- "Antrian Triage Terbaru": 5 laporan `REPORTED` terbaru + flag `urgent` bila lewat `sla_triage_hours` (12 jam).
- "Status Tugas Saya": chart kecil (Chart.js) komposisi claim aktif / menunggu verifikasi / selesai.
- "Prioritas Hari Ini": daftar gabungan terurut: (1) `OVERDUE_VERIFICATION`, (2) `CLEANED` mendekati deadline verifikasi, (3) `REPORTED` lewat SLA triage.

---

## 3. Triage Laporan (`/petugas/triage`)

### 3.1 Data & Tampilan

- Tabel: ID, laporan (judul + foto thumbnail), lokasi, pelapor, AI (`bracket_ai` + confidence, atau `needs_manual_bracket`), SLA (sisa waktu / "Lewat SLA"), aksi.
- Filter: semua antrian / SLA terlewat / dalam SLA (mengikuti prototype) + pencarian.

### 3.2 Keputusan (hanya petugas yang boleh `INVALID` — PRD §2.4 poin 5)

- **VALID**: laporan terbuka untuk di-claim. `triaged_by`, `triaged_at` diisi.
- **INVALID**: terminal. Wajib alasan (kategorisasi: foto tidak relevan / lokasi salah / duplikat / lainnya + catatan). Konsekuensi: poin pelapor `revoked`, reputasi pelapor −`reputation_delta_invalid` (−10). Dicatat ke `audit_log` (`INVALID_REPORT`).
- Detail saat triase menampilkan: foto lengkap (`before_reporter`), hasil EXIF vs GPS (cross-check), jarak antar foto, hasil deteksi duplicate/recurrence, dan (bila ada) foto serupa laporan lain.
- **`needs_manual_bracket`**: petugas mengisi bracket manual (`ringan|sedang|berat`) saat triase bila AI gagal → ini jadi `bracket_ai` pengganti (estimasi awal tetap `pending`).
- SLA: laporan lewat `sla_triage_hours` (12 jam) → diberi flag prioritas & urutan paling atas (AC: naik ke antrian prioritas/eskalasi petugas).

---

## 4. Verifikasi Kebersihan (`/petugas/verifikasi`)

### 4.1 Antrian

- Sumber: laporan `CLEANED` dan `OVERDUE_VERIFICATION`.
- **`OVERDUE_VERIFICATION` diurutkan paling atas** dengan badge merah + umur overdue (AC: tampil di antrian semua petugas dengan prioritas).
- Kartu per laporan (grid seperti prototype): foto before pembersih vs after (perbandingan), judul, lokasi + jarak, pembersih, waktu cleaned, sisa deadline, flag `needs_manual_bracket`.

### 4.2 Keputusan

Modal verifikasi (mengikuti prototype `finalBracket` + `verifyNote`):

1. **Konfirmasi bracket final** (wajib): default = `bracket_cleaner` (dari foto before pembersih); petugas boleh menurunkan/menaikkan dengan cap 1 bracket di atas estimasi pelapor (`bracket_ai`). Bila `needs_manual_bracket`, pengisian wajib tanpa default.
2. **`VERIFIED_CLEAN`** (`result = clean`): semua poin pending laporan cair `available` — pelapor (`point_reporter`), pembersih (`bracket_final` × pengali), verifikator (`point_verifier`); reputasi pelapor +`reputation_delta_clean`.
3. **`REJECTED_AFTER`** (`result = rejected_after`): foto after tidak meyakinkan → laporan kembali `VALID`, claim dibatalkan, poin pembersih `revoked`, reputasi pembersih −5. **Berlaku juga untuk laporan yang dibersihkan petugas sendiri** (PRD: "Berlaku juga untuk `REJECTED_AFTER` oleh petugas atas laporannya sendiri").
4. Catatan verifikator disimpan di `verifications` / audit.

### 4.3 Mode Khusus Petugas (self-service)

- Petugas yang memegang claim dan membersihkan **boleh** menekan verifikasi atas laporannya sendiri (`CLAIMED` → `CLEANED` → `VERIFIED_CLEAN`), tanpa syarat check-in GPS & reputasi user. Server tetap menolak bila ia **pelapor** laporan itu (segregation mutlak).
- Ledger tetap terpisah: baris `role = cleaner` dan `role = verifier` untuk user yang sama, masing-masing sesuai nilai poinnya (tidak digabung).
- Semua keputusan petugas masuk `audit_log` (termasuk self-verify).

---

## 5. Tugas Saya (Claim Petugas) (`/petugas/tugas`)

Petugas juga boleh membersihkan (PRD §2.1: pembersih = user/petugas). Alur sama dengan user (lihat `01-role-user.md` §6) dengan tambahan:

- Tabel: ID, laporan, status, deadline (sisa `claimed_expires_at`), aksi (unggah before, unggah after, selesaikan).
- **Upload before pembersih**: in-app camera di lokasi, GPS+timestamp server, radius ≤ `photo_radius_m` (100 m), multifoto; sumber `bracket_cleaner`.
- **Upload after**: aturan sama (galeri ditolak). Setelah terunggah → `CLEANED`, poin pembersih `pending`.
- Petugas boleh langsung verifikasi laporannya sendiri (lihat §4.3) — shortcut tombol "Verifikasi sekaligus" dengan modal verifikasi yang sama.
- Panduan Cepat di panel kanan **dikoreksi** mengikuti PRD:
  1. Triage: VALID/INVALID (hanya petugas boleh INVALID).
  2. Before/after in-app, radius 100 m, timestamp server.
  3. Verifikasi: pastikan benar-benar bersih; tolak bila after tidak meyakinkan.
  4. Segregation: **petugas pembersih boleh verifikasi laporannya sendiri; tetap tidak boleh bila ia pelapor; user biasa tetap dilarang self-verify.**

---

## 6. Peta & Riwayat

- `/petugas/peta`: Google Maps Banten, pin warna per kategori (Triage amber, Verifikasi orange, Valid blue, Selesai green — sesuai legend prototype), klik pin → modal detail laporan + aksi cepat (triage/verifikasi sesuai status).
- `/petugas/riwayat`: daftar aksi petugas dari `audit_log` (filter `actor_id = self`): triage, ubah status, verifikasi, unggah foto, self-verify.

---

## 7. Aturan Server (guard untuk semua aksi petugas)

- Role check `petugas|admin` di server tiap aksi.
- `INVALID` hanya petugas; alasan wajib; audit log wajib.
- Verifikasi: segregation dihitung ulang di server (pelapor ≠ pembersih ≠ verifikator, kecuali petugas pembersih atas laporannya sendiri; petugas pembersih ≠ pelapor).
- Perubahan status selalu lewat service `state.ts` (satu pintu, transaksi), tidak ada update status bebas dari UI.
- Rate-limit tetap berlaku (anti spam aksi).

---

## 8. Pemetaan ke Acceptance Criteria PRD

| AC PRD | Titik implementasi |
| --- | --- |
| Petugas menyatakan `VALID`/`INVALID`; hanya petugas yang boleh `INVALID`; verifikator user tidak bisa menghukum pelapor | §3.2 |
| Laporan tidak ditriage dalam SLA → antrian prioritas | §2, §3.1 |
| Petugas boleh membersihkan; before wajib in-app+radius; after in-app; galeri ditolak | §5 |
| Petugas pembersih boleh memverifikasi sendiri (bebas reputasi/radius), tetap dilarang bila ia pelapor; ledger terpisah | §4.3 |
| `REJECTED_AFTER` oleh petugas atas laporannya sendiri berlaku | §4.2 |
| Laporan `CLEANED` lewat 72 jam → `OVERDUE_VERIFICATION`, antrian prioritas semua petugas | §4.1 (+ cron di `00-overview §9.7`) |
| Verifikator mengonfirmasi bracket final + cap; `needs_manual_bracket` wajib diisi | §4.2 |
| Audit log aksi petugas (triage invalid, ubah status, verifikasi) | §3.2, §7 |

---

## 9. Test Cases Prioritas (petugas)

1. Triage `VALID` → laporan bisa diklaim; `INVALID` dengan alasan → poin pelapor `revoked`, reputasi −10, masuk audit log.
2. Laporan lewat SLA 12 jam → muncul paling atas dengan flag "Lewat SLA".
3. AI gagal → `needs_manual_bracket`; petugas wajib isi bracket manual sebelum verifikasi bisa selesai.
4. Petugas klaim laporan, unggah before+after in-app dalam radius → `CLEANED`, poin `pending`.
5. Petugas verifikasi laporannya sendiri → sukses (ledger cleaner + verifier terpisah). Petugas yang jadi pelapor mencoba verifikasi → ditolak.
6. `REJECTED_AFTER` oleh petugas atas laporannya sendiri → kembali `VALID`, poin pembersih `revoked`, reputasi −5.
7. Laporan `CLEANED` 72 jam → pindah `OVERDUE_VERIFICATION`, tampil prioritas; petugas tetap bisa memutuskan setelahnya.
8. Konfirmasi bracket naik 2 bracket di atas estimasi pelapor → ditolak (cap 1).
9. Semua keputusan petugas muncul di audit log dan riwayat aksi.
