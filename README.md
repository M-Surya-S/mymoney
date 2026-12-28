# MyMoney

Aplikasi web pribadi untuk mencatat pemasukan, pengeluaran, dan transfer dari banyak akun:
bank, e-wallet, paylater, dan tunai. Dirancang untuk HP, supaya belanja rutin bisa
dicatat dalam 3–5 detik lewat tombol cepat.

**[Coba demo](https://mymoney.suryasaniansyah.my.id)**: tekan "Coba demo" di halaman login.
Tidak perlu mendaftar. Datanya fiktif dan terhapus setelah 12 jam. Tampilannya dibuat
untuk HP.

<p>
  <img src="docs/screenshots/dasbor.png" alt="Dasbor: kekayaan bersih, saldo per jenis akun, dan pengeluaran per pos" width="200">
  <img src="docs/screenshots/catat.png" alt="Halaman Catat dengan tombol cepat yang sudah mengisi akun dan pos" width="200">
  <img src="docs/screenshots/riwayat.png" alt="Riwayat per tanggal dengan filter bulan, akun, pos, dan jenis" width="200">
  <img src="docs/screenshots/detail-transfer.png" alt="Detail transfer beserta biaya admin" width="200">
</p>

<sub>Screenshot memakai data fiktif dari database demo (`npm run db:demo`).</sub>

## Fitur

- **Akun dan pos.** Akun bank, e-wallet, paylater, dan tunai dengan saldo awal. Pos
  pemasukan dan pengeluaran. Keduanya bisa diarsipkan tanpa menghilangkan riwayat.
- **Catat transaksi.** Pemasukan, pengeluaran, dan transfer antarakun. Biaya admin transfer
  dicatat sebagai pengeluaran terpisah yang tertaut ke transfernya.
- **Tombol cepat.** Preset (misalnya "Bensin → Motor dari Tunai") yang mengisi form sekali
  ketuk; tinggal ketik nominal.
- **Dasbor.** Kekayaan bersih, aset, utang, saldo per jenis akun, ringkasan bulan berjalan,
  dan diagram donat pengeluaran per pos.
- **Riwayat.** Dikelompokkan per tanggal, bisa difilter per bulan, akun, pos, dan jenis
  (filter tersimpan di URL). Setiap transaksi bisa dilihat, diubah, dan dihapus.
- **Penyesuaian saldo.** Menyamakan saldo aplikasi dengan saldo asli; selisihnya tidak
  dihitung sebagai pemasukan atau pengeluaran.
- **Ekspor CSV.** Semua transaksi atau sesuai filter Riwayat, siap dibuka di Excel/Google Sheets.
- **Login.** Username dan password, dengan hash scrypt di database. Sesi memakai cookie
  httpOnly bertanda tangan selama 30 hari. Batasnya 5 kali gagal per 15 menit untuk setiap
  user.
- **Mode demo.** Satu klik membuat user sementara dengan data contohnya sendiri. Semua fitur
  bisa dicoba, dan perubahan pengunjung tidak terlihat oleh orang lain.

## Teknologi

| Bagian | Pilihan |
| --- | --- |
| Framework | Next.js 16 (App Router, Server Components, Server Actions, `cacheComponents`) |
| Bahasa | TypeScript strict |
| Tampilan | Tailwind CSS 4, shadcn/ui (Base UI), lucide-react |
| Database | MySQL 8, Drizzle ORM (driver mysql2) |
| Validasi | Zod 4 |
| Tes | Vitest: tes unit dan tes integrasi ke database tes terpisah |

## Keputusan desain

- **Saldo tidak disimpan.** Saldo selalu dihitung dari
  `saldo awal + pemasukan − pengeluaran − transfer keluar + transfer masuk + penyesuaian`,
  jadi tidak bisa "melenceng" dari transaksinya.
- **Uang sebagai BIGINT rupiah**, tanpa desimal dan tanpa float. Tanggal disimpan sebagai
  `DATE` dalam zona waktu WITA (Asia/Makassar).
- **Transfer bukan pengeluaran.** Transfer dan biaya adminnya disimpan dalam satu database
  transaction (tersimpan bersama atau gagal bersama). Menghapus transfer ikut menghapus
  biaya admin lewat `ON DELETE CASCADE`.
- **Lapisan yang jelas.** Logika data ada di `src/lib/services/*` dan dites langsung ke
  database. Validasi Zod ada di `src/lib/validation/*`. Server Action di `src/app/actions/*`
  hanya tipis: cek login, validasi, panggil service, lalu `revalidatePath` dan `redirect`.
- **Keamanan berlapis.** `src/proxy.ts` mengalihkan pengunjung tanpa sesi ke halaman login,
  dan setiap Server Action serta Route Handler memeriksa sesi lagi. Percobaan login dicatat
  sebelum password diperiksa, jadi banyak percobaan sekaligus tidak bisa melewati batasnya.
- **Data terpisah per user.** Setiap query disaring dengan `user_id`. Foreign key memakai
  pasangan `(user_id, id)`, sehingga database sendiri menolak transaksi yang memakai akun
  milik user lain. Tes isolasi gagal kalau ada fungsi service yang belum diuji.
- **Demo di database yang sama.** Pengunjung mencoba aplikasi yang sama persis dengan yang
  dipakai setiap hari. Isi demo dibatasi, dan demo yang habis waktunya dihapus setiap
  10 menit oleh server aplikasi sendiri (`src/instrumentation.ts`). Pilihan lain yang
  dipertimbangkan ada di [`docs/MULTI-USER.md`](docs/MULTI-USER.md).

Spesifikasi lengkap ada di [`docs/PRD.md`](docs/PRD.md).

## Menjalankan di komputer sendiri

Prasyarat: **Node.js 22** dan **Docker Desktop** (hanya untuk MySQL development).

```bash
# 1. Pasang dependensi
npm install

# 2. Jalankan MySQL 8.4 di Docker (hanya terbuka di 127.0.0.1:3306)
npm run db:up

# 3. Siapkan environment
cp .env.example .env.local

# 4. Buat tabel dan isi data awal (akun, pos, tombol cepat)
npm run db:migrate
npm run db:seed

# 5. Buat username dan password login; salin SESSION_SECRET-nya ke .env.local
npm run auth:setup

# 6. Jalankan
npm run dev                 # http://localhost:3000
```

Saldo awal semua akun adalah 0. Isi saldo sebenarnya lewat Pengaturan → Akun.

Ingin mencoba dengan data contoh tanpa menyentuh data asli? Buat database demo lalu
arahkan aplikasi ke sana:

```bash
npm run db:demo
DATABASE_URL=mysql://root@127.0.0.1:3306/mymoney_demo npm run dev
```

Login database demo: username `pemilik`, password `password-demo`.

## Perintah

| Perintah | Fungsi |
| --- | --- |
| `npm run dev` | Server development di http://localhost:3000 |
| `npm run build` / `npm start` | Build dan jalankan versi produksi |
| `npm run lint` | ESLint |
| `npm test` | Semua tes (unit + database); `npm run test:watch` untuk mode watch |
| `npm run db:up` / `db:down` | Nyalakan / matikan MySQL di Docker (data tetap di volume) |
| `npm run db:generate` | Buat file migrasi dari `src/db/schema.ts` |
| `npm run db:migrate` | Jalankan migrasi |
| `npm run db:seed` | Isi data awal (aman dijalankan berulang) |
| `npm run db:demo` | Buat ulang database `mymoney_demo` berisi data fiktif |
| `npm run db:studio` | Drizzle Studio untuk melihat isi database |
| `npm run auth:setup` | Simpan username dan password ke database, dan buat `SESSION_SECRET` kalau belum ada |
| `npm run screenshots` | Ambil ulang screenshot README (lihat komentar di `scripts/screenshots.ts`) |

Tes database memakai database terpisah, `mymoney_test`, yang dibuat dan dimigrasi
otomatis. Jadi `npm test` tidak menyentuh data development. Pastikan `npm run db:up`
sudah jalan.

## Backup

Selain ekspor CSV dari menu Pengaturan, backup lengkap database memakai `mysqldump`:

```bash
docker exec mymoney-mysql mysqldump -uroot --single-transaction mymoney > backup-mymoney.sql
```

## Struktur folder

```
src/
  app/
    (app)/          halaman setelah login: dasbor, catat, riwayat, pengaturan
    (login)/        halaman login, dengan root layout sendiri
    actions/        Server Actions (mutasi data)
    ekspor/         Route Handler unduh CSV
  components/       komponen UI bersama
  db/               skema Drizzle, koneksi, data awal, dan data demo
  lib/
    services/       logika data + tes integrasi (*.db.test.ts)
    validation/     skema Zod + tes
  instrumentation.ts  pembersihan demo berkala, dimulai saat server menyala
  proxy.ts          pemeriksaan sesi awal untuk semua halaman
drizzle/            file migrasi SQL
scripts/            auth-setup, database demo, screenshot
docs/               PRD, desain multi-user, rencana pengerjaan, dan screenshot
```
