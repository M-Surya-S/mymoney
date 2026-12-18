@AGENTS.md

# MyMoney

Aplikasi web pribadi untuk mencatat pemasukan, pengeluaran, dan transfer dari 10 akun (bank, e-wallet, paylater, tunai). Spesifikasi lengkap ada di `docs/PRD.md`. Baca file itu sebelum merencanakan atau menulis fitur.

## Cara kerja

- Claude menulis kode sesuai PRD. Pemilik mereview setiap perubahan.
- Kerjakan bertahap. Setiap tahap harus menghasilkan bagian aplikasi yang bisa dijalankan dan direview.
- Komunikasi dalam bahasa Indonesia. Teks antarmuka aplikasi juga dalam bahasa Indonesia.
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
- **Login:** satu password (hash di env) + session cookie httpOnly bertanda tangan, berlaku 30 hari. Tanpa Auth.js.
- **Deploy nanti tanpa Docker:** Node.js 22 + PM2/systemd + MySQL langsung di home server, diakses lewat Tailscale. Port 3000 dan 3306 tidak boleh dibuka ke internet.

## Di luar lingkup versi 1

Sistem amplop, target tabungan, mode driver Maxim, PWA/offline, koneksi bank, multi-user. Jangan dibangun sebelum diminta.

## Perintah

- `npm run db:up`: jalankan MySQL di Docker (Docker Desktop harus aktif)
- `npm run db:down`: hentikan MySQL (data tetap ada di volume `mymoney-mysql-data`)
- `npm run dev`: server development di http://localhost:3000
- `npm run build`: build produksi
- `npm run lint`: ESLint
- `npm run db:generate`: buat file migrasi baru di `drizzle/` dari `src/db/schema.ts`
- `npm run db:migrate`: jalankan migrasi ke database
- `npm run db:seed`: isi data awal (akun, pos, preset); aman dijalankan berulang
- `npm run db:studio`: Drizzle Studio untuk melihat isi database
- `npm test`: Vitest sekali jalan; `npm run test:watch` untuk mode watch

Env dibaca dari `.env.local` (salin dari `.env.example`). Skema DB diubah lewat `schema.ts` + `db:generate`, jangan edit tabel langsung.
