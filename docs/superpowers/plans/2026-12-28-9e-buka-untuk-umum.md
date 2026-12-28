# Rencana pengerjaan 9e: buka untuk umum

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Repo layak ditunjukkan di portofolio tanpa angka pribadi, dan server memakai versi multi-user dengan demo terbuka untuk umum tanpa mengubah saldo pemilik.

**Architecture:** Pekerjaan dibagi dua. Bagian repo (Task 1 sampai 3) mengganti angka pribadi, memperbarui PRD, README, dan screenshot. Bagian server (Task 4 dan 5) dimulai dengan gladi di MySQL sementara, lalu dijalankan pemilik sendiri dengan perintah yang diberikan lewat percakapan. Saldo dibandingkan dengan satu query SQL yang jalan di skema lama maupun baru.

**Tech Stack:** Markdown, TypeScript, Vitest 5, MySQL 8.4 di Docker (sementara), `mysqldump`, drizzle-kit 0.31.11, Chrome headless.

**Spec:** `docs/MULTI-USER.md`, bagian "9e. Buka untuk umum".

## Keputusan pemilik (28 Des 2026)

1. Semua nominal di berkas repo diganti contoh.
2. Tautan demo di README: `https://mymoney.suryasaniansyah.my.id`.

## Berbeda dari desain

1. **`docs/PRD.md` berdiri sendiri** sebagai versi untuk umum, dan tidak lagi merujuk ke dokumen lain.
2. **"Buka akses untuk umum" tidak menjadi langkah terpisah.** Aplikasi dihentikan selama pembaruan, dan baru dinyalakan setelah migrasi, password baru, dan saldo selesai diperiksa.
3. **Server memakai branch `feature/demo` dulu, baru `main`.** Dengan begitu `main`, yang dibaca pengunjung GitHub, baru berisi tautan demo setelah demonya hidup. Isi keduanya sama, jadi server tidak perlu build ulang saat pindah ke `main`.
4. **Saldo awal semua akun di `db:seed` menjadi 0.** Saldo asli diisi lewat Pengaturan. Data yang sudah ada tidak berubah, karena seed tidak menimpa baris yang ada.

## Batas yang diterima

- Nama akun, pos, dan preset di `db:seed` tetap. Kalau diganti, menjalankan seed di database yang sudah terisi akan menambah pos ganda.
- Aplikasi tidak bisa dibuka selama pembaruan server.
- Pemilik harus login ulang setelah pembaruan, karena cookie lama tidak menyebut siapa yang login.

## Global Constraints

- Repo ini publik. Angka pribadi, detail server (alamat IP, nomor container, lokasi folder), dan perintah server tidak ditulis di berkas mana pun, termasuk rencana ini dan pesan commit.
- Nilai contoh pengganti: pemasukan 3.500.000, transfer 600.000, sisa paylater 360.000 dengan cicilan 120.000. Angka ini sudah dipakai data demo atau tidak berhubungan dengan data pemilik.
- Tidak ada perubahan perilaku aplikasi, library baru, atau perubahan skema. `npx drizzle-kit generate` harus menjawab "No schema changes".
- Dokumen, komentar kode, dan nama tes dalam bahasa Indonesia. Tampilan tetap khusus HP, jadi rencana tampilan desktop dihapus dari PRD.
- Database `mymoney` di laptop pemilik tidak disentuh, dan `.env.local` tidak dibaca atau diubah. Percobaan memakai MySQL sementara di port 33384 dan `SESSION_SECRET` sementara.
- Server hanya disentuh oleh pemilik. Setiap perintah yang mengubah sesuatu didahului penjelasan dan cara membatalkannya.
- Jangan commit, push, atau meninggalkan perubahan di staging area. Pemilik yang mereview dan commit.

## Review Focus

1. Migrasi di server gagal di tengah jalan: ada langkah pemulihan yang sudah dicoba, dan saldo kembali seperti semula. (Task 4 Step 4)
2. Pembaca README mengikuti langkahnya dari clone baru: aplikasi jalan dan login berhasil tanpa langkah yang hilang. (Task 3 Step 4)
3. `db:seed` dijalankan ulang di database yang saldo awalnya sudah diisi: saldo tidak kembali ke 0. (Task 1 Step 4)
4. Pemilik membuka aplikasi dengan cookie lama setelah pembaruan: diarahkan ke halaman login, bukan halaman error. (Task 4 Step 5)
5. Angka pribadi tertinggal dalam bentuk penulisan lain, misalnya `1_000`, `1.000`, dan "1 rb": pencarian mencakup semua bentuk. (Task 1 Step 5, Task 2 Step 4)

---

### Task 1: Angka pribadi di kode dan tes

**Files:**
- Modify: `src/db/seed.ts`, `src/lib/money.ts` (komentar), `next.config.ts` (komentar)
- Test: `src/lib/balance.test.ts`, `src/lib/money.test.ts`, `src/lib/validation/account.test.ts`, `src/lib/validation/transaction.test.ts`, `src/lib/services/transactions.db.test.ts`, `src/db/migrations.db.test.ts`, `src/db/demo-data.db.test.ts`

**Interfaces:**
- Produces: `ACCOUNTS` di `seed.ts` tanpa `openingBalance` (kolomnya punya default 0).

- [ ] **Step 1: Ganti angka di tes**

| Berkas | Nilai baru |
| --- | --- |
| `balance.test.ts` | pemasukan `3_500_000`, hasil `3_475_000`; transfer `600_000`, hasil BNI `400_000`, dan `397_500` dengan biaya admin; paylater: cicilan `120_000`, saldo awal `-360_000`, hasil `-290_000` |
| `money.test.ts` | `formatRupiah(-360_000)` menjadi `"-Rp360.000"` |
| `account.test.ts` | isian `"360.000"` menjadi `-360_000` |
| `transaction.test.ts` | isian `"600.000"` menjadi `600_000` |
| `transactions.db.test.ts` | pemasukan `3_500_000`, transfer `600_000` |
| `migrations.db.test.ts` | saldo awal paylater `-360000`, transfer `120000` |
| `demo-data.db.test.ts` | nilainya tetap; nama tes dan komentar yang menyebut "angka asli" diganti menjadi "sisa paylater demo Rp360.000" |

- [ ] **Step 2: Ubah `seed.ts` dan komentar**

- `seed.ts`: hapus `openingBalance` dari semua akun beserta komentar cicilannya. Komentar di atas `ACCOUNTS`: `// Saldo awal semua akun 0, lalu diisi pemilik lewat Pengaturan → Akun.`
- `money.ts`: contoh di komentar menjadi `"-Rp360.000"`.
- `next.config.ts`: hapus "Lihat docs/DEPLOY.md.", karena berkas itu tidak ada.

- [ ] **Step 3: Jalankan semua tes**

Run: `npm test`, `npx tsc --noEmit`, `npm run lint`
Expected: semua lulus, dengan jumlah tes yang sama seperti sebelumnya (254).

- [ ] **Step 4: Uji seed di MySQL sementara**

Jalankan `db:migrate` dan `db:seed`, ubah saldo awal BNI menjadi 500.000 lewat SQL, lalu jalankan `db:seed` sekali lagi.
Expected: 10 akun, 8 pos, 2 preset. BNI tetap 500.000 dan akun lain 0.

- [ ] **Step 5: Cari sisa angka**

Cari semua bentuk angka lama (dengan `_`, dengan titik, tanpa pemisah, "rb", dan "juta") di seluruh berkas yang dilacak git, selain `docs/PRD.md`. Pola pencariannya disimpan di folder kerja yang tidak dilacak git.
Expected: tidak ada hasil.

### Task 2: PRD versi umum

**Files:**
- Modify: `docs/PRD.md`, `docs/MULTI-USER.md`, `docs/superpowers/plans/2026-12-28-9d-mode-demo.md`

- [ ] **Step 1: Ganti bagian yang memuat data pribadi**

- Baris versi: "Versi dokumen: 28 Des 2026. Berlaku untuk versi 1 dan tahap 9 (multi-user dan mode demo). Nominal di dokumen ini hanya contoh."
- Semua nominal dan tenggat pribadi dihapus atau diganti contoh dari Global Constraints. Alasan desainnya tetap ditulis, misalnya aplikasi tidak bergantung pada tanggal gajian.

- [ ] **Step 2: Sesuaikan dengan aplikasi sekarang**

| Bagian | Isi baru |
| --- | --- |
| Pengguna | Pemilik memakai aplikasi setiap hari. Pengunjung portofolio mencoba lewat mode demo dengan data fiktif sendiri, dan tidak bisa melihat data pemilik. |
| Goals | Tambah: pengunjung bisa mencoba semua fitur dengan satu klik tanpa menyentuh data pemilik. |
| Non-goals | "banyak pengguna" menjadi "pendaftaran pengguna". Tambah "tampilan desktop". |
| F7 | Login memakai username dan password. Hash scrypt disimpan di tabel `users`. Cookie httpOnly bertanda tangan berisi id user, berlaku 30 hari. Batas 5 kali gagal per 15 menit untuk setiap user. |
| F8. Mode demo (baru) | Tombol "Coba demo", data contoh sendiri per pengunjung, berlaku 12 jam lalu terhapus otomatis, 100 demo baru per jam, dan per demo 500 transaksi serta masing-masing 50 akun, pos, dan preset. |
| Model data | Lima tabel. Tambah `users` (id, username, password_hash, demo_expires_at), kolom `user_id` di empat tabel lain, dan `slug` di `categories`. Aturan baru: setiap query disaring per user, dan foreign key memakai pasangan `(user_id, id)`. |
| Mobile-first | "lalu diperluas untuk desktop" dihapus. |
| Keamanan | Aplikasi bisa dibuka dari internet lewat HTTPS. Yang melindungi data adalah login, batas percobaan, dan pemisahan data per user. Port aplikasi dan MySQL tidak dibuka. |
| Stack, Login | Username dan password dengan session cookie bertanda tangan. Alasan: tidak ada pendaftaran, jadi Auth.js tidak diperlukan. |
| Stack, Deploy | Tanpa Docker: `next start` dengan Node.js 22 sebagai layanan systemd, di belakang reverse proxy HTTPS, MySQL 8 terpasang langsung. |
| Fase berikutnya | Butir deploy dihapus karena sudah selesai. Nomor lainnya bergeser. |
| Cara kerja | "Masih terbuka" dihapus. |

Jumlah fitur di pembuka "Kebutuhan fungsional" menjadi delapan.

- [ ] **Step 3: Hapus kalimat yang menunjuk letak angka pribadi**

Di `docs/MULTI-USER.md` dan rencana 9d.

- [ ] **Step 4: Periksa hasilnya**

Cocokkan setiap kolom di "Model data" dengan `src/db/schema.ts`, dan setiap batas di F7 dan F8 dengan `src/app/actions/auth.ts`, `src/lib/demo.ts`, dan `src/lib/demo-limit.ts`. Ulangi pencarian Task 1 Step 5, kali ini termasuk `docs/PRD.md`.
Expected: semua cocok, dan pencarian tidak menemukan apa pun.

### Task 3: README dan screenshot

**Files:**
- Modify: `README.md`, `docs/screenshots/catat.png`, `docs/screenshots/dasbor.png`, `docs/screenshots/riwayat.png`, `docs/screenshots/detail-transfer.png`

- [ ] **Step 1: Ambil ulang screenshot**

Jalankan `db:demo` di MySQL sementara, build, nyalakan server di port 3100, lalu `npm run screenshots`.
Expected: empat gambar baru. Lihat satu per satu: isinya data fiktif, sisa paylater −Rp360.000, tanpa label demo, dan tidak terpotong.

- [ ] **Step 2: Perbarui README**

- Pembuka: kalimat pertama tetap, lalu `**[Coba demo](https://mymoney.suryasaniansyah.my.id)**` dengan keterangan "tekan "Coba demo" di halaman login; tanpa mendaftar, data fiktif, terhapus setelah 12 jam. Tampilannya untuk HP."
- Fitur: butir "Login satu password" diganti dua butir, "Login" dan "Mode demo", dengan nilai yang sama seperti F7 dan F8 di PRD.
- Keputusan desain, tiga butir baru:
  - Data terpisah per user: setiap query disaring dengan `user_id`, database menolak rujukan antar user lewat foreign key `(user_id, id)`, dan tes isolasi gagal kalau ada fungsi service yang belum didaftarkan.
  - Demo di database yang sama: alasan singkat, batas isi, dan pembersihan otomatis setiap 10 menit lewat `src/instrumentation.ts`. Tautan ke `docs/MULTI-USER.md`.
  - Batas percobaan dicatat sebelum password diperiksa, sehingga permintaan serentak tidak bisa melewatinya.
- Menjalankan: setelah `db:seed`, sebut bahwa saldo awal 0 dan diisi lewat Pengaturan → Akun.
- Struktur folder: tambah `instrumentation.ts`, dan `docs/` menjadi "PRD, desain multi-user, rencana pengerjaan, dan screenshot".

- [ ] **Step 3: Cocokkan README dengan kode**

Periksa setiap berkas, perintah, dan angka yang disebut README.
Expected: semua ada dan sama.

- [ ] **Step 4: Ikuti README dari salinan bersih**

Salin berkas yang dilacak git beserta perubahan ini ke folder sementara, lalu jalankan langkah README dari `npm install` sampai `npm run dev`. `DATABASE_URL` diarahkan ke MySQL sementara sebagai pengganti `db:up`.
Expected: login dengan akun dari `auth:setup` berhasil, dan Dasbor menampilkan 10 akun bersaldo 0. Tombol "Coba demo" juga berhasil.

### Task 4: Gladi pembaruan server

**Files:** tidak ada perubahan di repo. Semua berkas ada di folder kerja yang tidak dilacak git.

**Interfaces:**
- Produces: urutan perintah untuk Task 5 yang sudah pernah dijalankan, dan `saldo.sql`, yaitu query saldo per akun dan jumlah baris per tabel yang hasilnya sama di skema lama dan baru.

- [ ] **Step 1: Siapkan database seperti di server**

Ambil kode versi yang terpasang sekarang. Isi database di MySQL sementara memakai `db:demo` versi itu, lalu buat user MySQL yang hanya punya hak atas databasenya, seperti di server.
Expected: empat tabel tanpa `users`, dengan dua catatan migrasi.

- [ ] **Step 2: Latihan migrasi di salinan**

`mysqldump`, muat ke database kedua, beri hak ke user aplikasi, jalankan `db:migrate` versi baru, lalu bandingkan hasil `saldo.sql` sebelum dan sesudah dengan `diff`.
Expected: `diff` kosong, dan `users` berisi satu baris `pemilik`.

- [ ] **Step 3: Latihan di database utama**

Ulangi `db:migrate` di database utama, jalankan `auth:setup`, lalu nyalakan aplikasi.
Expected: `diff` kosong, login berhasil, dan Dasbor menampilkan saldo yang sama.

- [ ] **Step 4: Latihan gagal di tengah migrasi**

Hentikan migrasi 0003 di tengah jalan. Hapus dan buat ulang database, muat backup, lalu migrasi lagi. Latih juga jalan mundur: kode lama dengan backup lama.
Expected: kedua jalan menghasilkan saldo yang sama seperti semula.

- [ ] **Step 5: Buka aplikasi dengan cookie lama**

Kirim cookie format lama yang tanda tangannya sah ke versi baru.
Expected: halaman login, tanpa error di log.

- [ ] **Step 6: Bersihkan**

Hapus MySQL sementara dan salinan kode. Simpan urutan perintah dan `saldo.sql` untuk Task 5.

### Pemeriksaan sebelum server

- [ ] Run: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, dan `npx drizzle-kit generate`. Expected: semua lulus, dan "No schema changes".
- [ ] Satu agen pemeriksa membaca seluruh perubahan dan urutan perintah server.
- [ ] Pemilik mereview, commit, dan push ke `feature/demo`. Usulan pesan: `docs: prepare public release with demo link`.

### Task 5: Pembaruan server (dijalankan pemilik)

**Files:** tidak ada. Perintahnya diberikan lewat percakapan, satu langkah setiap kali, dan langkah berikutnya menunggu hasil langkah sebelumnya.

- [ ] **Step 1: Periksa keadaan server.** Perintah yang hanya membaca: lokasi kode, commit yang terpasang, versi Node dan MySQL, nama layanan, ruang disk, dan status binary log.
- [ ] **Step 2: Uji di salinan.** Salin database ke database percobaan dan kode baru ke folder terpisah, lalu migrasi dan build di sana. Aplikasi yang sekarang tetap jalan. Expected: `diff` saldo kosong. Kalau tidak, berhenti, dan tidak ada yang perlu dikembalikan.
- [ ] **Step 3: Backup.** Hentikan aplikasi, simpan hasil `saldo.sql`, `mysqldump`, dan salin backup ke luar server.
- [ ] **Step 4: Pasang versi baru.** `feature/demo`, `npm ci`, build, lalu migrasi database utama. `npm ci` dijalankan dengan npm 11.5.2, yaitu pembuat `package-lock.json`, karena npm bawaan Node 22 menolaknya. Expected: `diff` saldo kosong.
- [ ] **Step 5: Buat login pemilik.** `auth:setup` dengan password kuat yang tidak dipakai di tempat lain. Hapus `AUTH_PASSWORD_HASH` dari env.
- [ ] **Step 6: Nyalakan dan periksa.** Login sebagai pemilik dan cocokkan saldo. Catat satu transaksi, lalu hapus.
- [ ] **Step 7: Binary log.** Simpan 1 hari, atau matikan kalau tidak dipakai untuk backup. Pengaturan ini berlaku untuk semua database di MySQL yang sama, jadi pemilik memastikan dulu bahwa web lain tidak membutuhkannya.
- [ ] **Step 8: Buka demo dari jaringan lain.** HP dengan data seluler. Expected: "Coba demo" berhasil tanpa login, dan data pemilik tidak terlihat.
- [ ] **Step 9: Bersihkan.** Hapus database percobaan beserta haknya. Backup tetap disimpan.

### Task 6: Penutup

**Files:**
- Modify: `CLAUDE.md`, `docs/MULTI-USER.md`

- [ ] **Step 1: Perbarui status setelah server selesai**

- `CLAUDE.md`: 9e menjadi selesai. Tambah di "Cara kerja": repo ini publik, jadi angka pribadi dan detail server tidak ditulis di berkas mana pun.
- `docs/MULTI-USER.md`: status semua sub-tahap selesai. Bagian 9e disesuaikan dengan "Berbeda dari desain" di rencana ini.

- [ ] **Step 2: Gabungkan ke `main`**

Pemilik commit (`docs: mark stage 9 as done`), menggabungkan `feature/demo` ke `main`, dan push. Setelah itu server dipindah ke `main`.
Expected: README di halaman utama GitHub memuat tautan demo yang hidup, dan commit di server sama dengan `main`.
