@AGENTS.md

# MyMoney

Aplikasi web pribadi untuk mencatat pemasukan, pengeluaran, dan transfer dari 10 akun (bank, e-wallet, paylater, tunai). Spesifikasi lengkap ada di `docs/PRD.md`. Baca file itu sebelum merencanakan atau menulis fitur.

## Cara kerja

- Claude menulis kode sesuai PRD. Pemilik mereview setiap perubahan.
- Kerjakan bertahap. Setiap tahap harus menghasilkan bagian aplikasi yang bisa dijalankan dan direview.
- Komunikasi dalam bahasa Indonesia. Teks antarmuka aplikasi juga dalam bahasa Indonesia.
- Repo ini publik. Angka pribadi dan detail server tidak ditulis di berkas mana pun, termasuk di pesan commit.
- Proyek ini juga untuk portofolio dan belajar React. Saat menulis kode, jelaskan konsep React/Next.js yang dipakai secara singkat.

## Keputusan yang sudah final

- **Stack:** Next.js 16 (App Router) + TypeScript strict + Tailwind CSS 4 + shadcn/ui + Drizzle ORM + MySQL 8 (driver mysql2) + Zod + Vitest.
- **Next.js 16 berbeda dari versi lama.** Baca panduan di `node_modules/next/dist/docs/` sebelum memakai API Next.js. Jangan mengandalkan ingatan tentang versi lama.
- **Database:** MySQL 8.4 di Docker saat development (`compose.yaml`, hanya terbuka di `127.0.0.1:3306`), nama database `mymoney`, user `root` tanpa password. InnoDB, utf8mb4, zona waktu server +08:00. Docker hanya untuk DB development; deploy tetap tanpa Docker.
- **Uang:** BIGINT rupiah, tanpa desimal dan tanpa float.
- **Tanggal:** kolom DATE, zona waktu WITA (Asia/Makassar).
- **Saldo tidak disimpan.** Saldo selalu dihitung dari opening_balance + transaksi.
- **Transfer bukan pengeluaran.** Biaya admin transfer adalah transaksi expense terpisah yang tertaut lewat `parent_id`, dan disimpan dalam satu database transaction bersama transfernya.
- **Tabungan bukan pos.** Menabung = transfer ke SeaBank.
- **Pos Nongkrong digabung ke Harian.**
- **Mutasi data memakai Server Actions.** Tidak ada REST API terpisah di versi 1.
- **Login:** username dan password (hash scrypt di tabel `users`, diisi lewat `npm run auth:setup`) + session cookie httpOnly bertanda tangan yang berisi id user, berlaku 30 hari (demo 12 jam). Tanpa Auth.js dan tanpa pendaftaran.

## Rencana tahap versi 1

1. Fondasi DB: skema, migrasi, seed, tes rumus saldo. (selesai)
2. Login + layout mobile dengan navigasi bawah. (selesai)
3. Akun dan Pos (F1, F2). (selesai)
4. Transaksi dan transfer dengan biaya admin (F3), dipecah jadi sub-tahap:
   - 4a. Validasi Zod + service simpan pemasukan/pengeluaran (cek pos sesuai jenis, akun/pos tidak diarsipkan) + tes DB. Tanpa UI. (selesai)
   - 4b. Halaman `/catat`: form pemasukan dan pengeluaran (pilih jenis, nominal, akun, pos, tanggal default hari ini WITA, catatan). (selesai)
   - 4c. Service transfer + biaya admin opsional: transfer dan expense biaya admin (pos "Biaya admin", akun asal, `parent_id`) disimpan dalam satu DB transaction + tes DB (berhasil bersama, gagal bersama). (selesai) Pos Biaya admin dicari lewat `categories.slug = 'admin_fee'`, bukan nama, dan dibuat otomatis kalau belum ada; pos dengan slug tidak bisa diarsipkan/dihapus.
   - 4d. Form transfer di `/catat` (akun asal, akun tujuan berbeda, biaya admin opsional). (selesai)
5. Dasbor (F5). (selesai)
6. Riwayat: filter, edit, hapus (F6), dipecah jadi sub-tahap:
   - 6a. Daftar riwayat per tanggal + filter bulan, akun, pos, jenis (filter disimpan di URL). (selesai)
   - 6b. Hapus transaksi dengan konfirmasi; menghapus transfer ikut menghapus biaya admin tertaut. (selesai) Detail di `/riwayat/[id]`.
   - 6c. Edit transaksi (pemasukan/pengeluaran dan transfer beserta biaya admin). (selesai) Jenis tidak bisa diganti; biaya admin diedit lewat transfernya.
7. Tombol cepat (F4), dipecah jadi sub-tahap:
   - 7a. Tombol preset di `/catat`: mengisi jenis, akun, pos, catatan, dan nominal (kalau ada), fokus ke nominal; setelah simpan form kembali ke isian preset. Preset dengan akun/pos diarsipkan disembunyikan. (selesai)
   - 7b. Kelola preset di Pengaturan (`/pengaturan/preset`): tambah, ubah, hapus, urutan naik/turun. (selesai)
8. Penutup, dipecah jadi sub-tahap:
   - 8a. Batas percobaan login aktif di semua environment, termasuk `next dev`: maksimal 5 kali gagal dalam 15 menit. (selesai)
   - 8b. Penyesuaian saldo di halaman Ubah akun: isi saldo asli, selisihnya dicatat sebagai `adjustment` bertanggal hari ini (paylater diisi sisa utang). (selesai)
   - 8c. Ekspor transaksi ke CSV lewat Route Handler `/ekspor/transaksi` (`?semua=1` atau filter Riwayat); pemisah `;` + BOM untuk Excel Indonesia. (selesai)
   - 8d. README dengan screenshot (data fiktif dari `npm run db:demo`, diambil dengan `npm run screenshots`) dan cara menjalankan. (selesai)

## Rencana tahap 9: multi-user dan mode demo

Desain lengkap ada di `docs/MULTI-USER.md`.

- 9a. Tabel `users` dan `user_id` di semua data, beserta migrasi data lama. (selesai)
- 9b. Semua query disaring per user, dengan tes isolasi. (selesai)
- 9c. Login dengan username dan password dari database. (selesai)
- 9d. Mode demo: tombol "Coba demo", data contoh, dan pembersihan otomatis setelah 12 jam. (selesai)
- 9e. Dokumentasi dan pembaruan server, lalu dibuka untuk umum. (selesai)

## Di luar lingkup versi 1

Sistem amplop, target tabungan, mode driver Maxim, PWA/offline, koneksi bank. Jangan dibangun sebelum diminta.

## Perintah

- `npm run db:up`: jalankan MySQL di Docker (Docker Desktop harus aktif)
- `npm run db:down`: hentikan MySQL (data tetap ada di volume `mymoney-mysql-data`)
- `npm run dev`: server development di http://localhost:3000
- `npm run build`: build produksi
- `npm run lint`: ESLint
- `npm run db:generate`: buat file migrasi baru di `drizzle/` dari `src/db/schema.ts`
- `npm run db:migrate`: jalankan migrasi ke database
- `npm run db:seed`: isi data awal (akun, pos, preset); aman dijalankan berulang
- `npm run db:demo`: buat ulang database `mymoney_demo` berisi data fiktif (untuk screenshot/demo, bukan data asli); login-nya ada di `scripts/demo-login.ts`
- `npm run screenshots`: screenshot README ke `docs/screenshots/` lewat Chrome headless (butuh `CHROME_PATH` dan server yang memakai DB demo)
- `npm run db:studio`: Drizzle Studio untuk melihat isi database
- `npm run auth:setup`: simpan username dan password pemilik ke database (setelah `db:migrate`), dan buat `SESSION_SECRET` untuk `.env.local` kalau belum ada
- `npm test`: Vitest sekali jalan; `npm run test:watch` untuk mode watch. Ada dua project: `unit` (`*.test.ts`) dan `db` (`*.db.test.ts`, butuh `npm run db:up`, memakai database terpisah `mymoney_test` yang dibuat dan dimigrasi otomatis)

Env dibaca dari `.env.local` (salin dari `.env.example`). Skema DB diubah lewat `schema.ts` + `db:generate`, jangan edit tabel langsung.

Struktur: logika data di `src/lib/services/*` (tanpa urusan HTTP, dites langsung ke DB), validasi Zod di `src/lib/validation/*`, Server Action tipis di `src/app/actions/*` (auth, validasi, panggil service, `revalidatePath`, `redirect`). Dengan `cacheComponents`, komponen yang membaca DB atau cookie harus di dalam `<Suspense>`.

Auth: `src/proxy.ts` hanya pemeriksaan awal dari cookie, dan meneruskan semua POST tanpa memeriksanya. Karena itu setiap Server Action yang membaca atau mengubah data wajib memanggil `requireAuth()` dari `src/lib/auth.ts` paling awal (kecuali `login`, `startDemo`, dan `logout` di `auth.ts`); `src/app/actions/actions.test.ts` gagal kalau ada yang terlewat, atau kalau action ditulis di luar folder itu maupun tanpa `export async function`. Fungsi itu mengembalikan user yang login. Route Handler memakai `getCurrentUser()` dan menjawab 401 kalau hasilnya `null`. Setiap fungsi service yang memakai database menerima `user.id` sebagai parameter pertama dan menyaring semua query-nya dengan `eq(<tabel>.userId, userId)`. Fungsi service baru didaftarkan di `src/lib/services/isolation.db.test.ts`; tes itu gagal kalau ada yang terlewat. Hasil query data user tidak boleh disimpan dengan `"use cache"`, karena bisa tampil ke user lain.

Demo: setiap klik "Coba demo" membuat user sementara (`demo_expires_at` terisi) beserta data contoh dari `src/db/demo-data.ts`. Fungsi service yang menambah baris wajib memanggil `demoLimitError()` dari `src/lib/demo-limit.ts` sebagai query pertama di dalam `db.transaction`-nya. `deleteExpiredDemos()` di `src/lib/demo.ts`, yang dijalankan `src/instrumentation.ts` setiap 10 menit, adalah satu-satunya fungsi yang menghapus data lintas user. Tabel baru dengan `user_id` harus ditambahkan ke sana, dan tesnya gagal kalau terlewat.

Root layout ada dua, `src/app/(app)/layout.tsx` dan `src/app/(login)/layout.tsx`, dengan isi bersama di `src/components/root-document.tsx`. Jangan digabung: berpindah di antara keduanya memuat ulang halaman, sehingga data dan isian user sebelumnya hilang dari browser.
