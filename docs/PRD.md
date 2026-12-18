# PRD — MyMoney

Versi dokumen: 18 Des 2026. Sumber utama: dokumen PRD di Claude Docs (https://claude.ai/artifact/F3MkBv2bEKyvgWYr7YYvka). File ini adalah salinannya di repo.

## Latar belakang dan tujuan

MyMoney adalah aplikasi web yang mencatat pemasukan, pengeluaran, dan transfer dari 10 akun di satu tempat, sehingga saldo dan pengeluaran per pos terlihat kapan saja.

Saat ini uang tersebar di 4 bank (BNI, SeaBank, Mandiri, BRI), 4 e-wallet (DANA, GoPay, Doomo, ShopeePay), ShopeePay Later, dan uang tunai. Pengelolaan memakai sistem pos per rekening: BNI untuk gaji dan kewajiban, SeaBank untuk tabungan, Mandiri untuk kebutuhan harian, dan BRI untuk hobi. Belum ada catatan yang menyatukan semuanya.

Pemasukan saat ini Rp4,3 juta/bulan dari magang (14 Des 2026 – Jun 2027). Setelah magang, pemasukan menjadi tidak tetap dari kerja sebagai driver Maxim. Karena itu aplikasi tidak boleh bergantung pada tanggal gajian yang tetap.

Tujuan sampingan: proyek ini menjadi portofolio dan sarana belajar Next.js dan React.

## Pengguna dan konteks pemakaian

Penggunanya satu orang, yaitu pemilik aplikasi, dan aplikasi diakses terutama dari browser HP.

- **Belanja kecil yang sering:** tahu, tepung, Indomie, dan bensin, kira-kira setiap 2 hari. Mencatatnya harus selesai dalam beberapa detik, biasanya langsung setelah membayar.
- **Pemasukan:** gaji magang sebulan sekali, lalu nanti pendapatan Maxim yang kecil-kecil dan tidak tentu.
- **Transfer antar akun:** sering terjadi, misalnya BNI ke Mandiri saat gajian, atau BRI ke DANA sebelum membeli game di Steam.
- **Melihat ringkasan:** sesekali, untuk mengecek saldo semua akun dan pengeluaran per pos bulan ini.
- **Input selalu manual.** Aplikasi tidak terhubung ke bank atau e-wallet.

## Lingkup

Versi 1 hanya untuk mencatat transaksi dan melihat ringkasannya. Fitur perencanaan menyusul di fase berikutnya.

**Goals (versi 1)**

- Mencatat pemasukan, pengeluaran, dan transfer, lengkap dengan akun dan pos.
- Menampilkan saldo tiap akun dan total kekayaan bersih.
- Menampilkan pemasukan dan pengeluaran per pos untuk bulan berjalan.
- Mencatat belanja rutin dalam 3–5 detik lewat tombol cepat.

**Non-goals (belum dikerjakan di versi 1)**

- Sistem amplop dan alokasi pemasukan otomatis ke pos.
- Target tabungan beserta proyeksinya.
- Mode driver Maxim (pendapatan per trip, biaya operasional motor).
- Koneksi ke bank atau e-wallet, impor mutasi, dan banyak pengguna.
- Aplikasi native Android atau iOS.

**Anti-goals (dianggap gagal meskipun aplikasinya jalan)**

- Mencatat belanja kecil terasa lebih repot daripada tidak mencatat, sehingga aplikasi ditinggalkan.
- Transfer antar akun ikut terhitung sebagai pengeluaran atau pemasukan.
- Saldo di aplikasi tidak bisa dicocokkan dengan saldo asli di bank atau e-wallet.
- Data hilang tanpa ada backup.

## Kebutuhan fungsional

Ada tujuh fitur di versi 1. Saldo tidak pernah disimpan, tetapi selalu dihitung dari saldo awal ditambah semua transaksi.

**F1. Akun**

- Jenis akun: Bank, E-wallet, Paylater, dan Tunai.
- Data awal: BNI, SeaBank, Mandiri, BRI, DANA, GoPay, Doomo, ShopeePay, ShopeePay Later, dan Tunai.
- Setiap akun punya saldo awal dan tanggal saldo awal.
- Paylater adalah akun utang, jadi saldonya negatif. Saldo awalnya adalah sisa cicilan (2 × Rp141.000 = −Rp282.000).
- Akun bisa ditambah, diubah, dan diarsipkan. Akun yang sudah punya transaksi tidak bisa dihapus.

**F2. Pos (kategori)**

- Pos pengeluaran awal: Kiriman Ibu, Harian (termasuk nongkrong), Motor & lain-lain, Hobi, Biaya admin, dan Lain-lain.
- Pos pemasukan awal: Gaji magang dan Pemasukan lain.
- Tabungan bukan pos. Menabung adalah transfer ke SeaBank, jadi tidak tercatat sebagai pengeluaran.
- Pos bisa ditambah, diubah, dan diarsipkan.

**F3. Transaksi**

- Jenisnya: Pemasukan, Pengeluaran, dan Transfer.
- Isian pemasukan dan pengeluaran: tanggal (default hari ini), nominal, akun, pos, dan catatan opsional.
- Isian transfer: tanggal, nominal, akun asal, akun tujuan, biaya admin opsional, dan catatan.
- Transfer hanya memindahkan saldo. Biaya admin dicatat sebagai pengeluaran terpisah di pos Biaya admin dan diambil dari akun asal.
- Bayar cicilan paylater = transfer dari BNI ke ShopeePay Later. Belanja memakai paylater = pengeluaran dari akun ShopeePay Later.

**F4. Tombol cepat**

- Preset berisi nama, pos, akun default, dan nominal opsional. Contohnya: Tahu → Harian dari Mandiri, Bensin → Motor & lain-lain dari Mandiri.
- Menekan preset membuka form yang sudah terisi dengan fokus di kolom nominal. Cukup ketik nominal lalu simpan.
- Target waktu: 3–5 detik dari membuka aplikasi sampai transaksi tersimpan.

**F5. Dasbor**

- Saldo setiap akun, dikelompokkan per jenis akun.
- Total aset, total utang, dan kekayaan bersih.
- Total pemasukan dan pengeluaran bulan berjalan, serta pengeluaran per pos bulan ini.
- Lima transaksi terakhir.

**F6. Riwayat**

- Daftar transaksi, terbaru di atas, dikelompokkan per tanggal.
- Bisa difilter per bulan, akun, pos, dan jenis transaksi.
- Setiap transaksi bisa diedit dan dihapus. Menghapus perlu konfirmasi.

**F7. Login dan backup**

- Login memakai satu password yang disimpan sebagai hash di environment variable. Sesi tersimpan di cookie httpOnly dan berlaku 30 hari.
- Transaksi bisa diekspor ke CSV. Backup database lengkap memakai mysqldump.
- Ada transaksi "Penyesuaian saldo" untuk menyamakan saldo di aplikasi dengan saldo asli. Penyesuaian ini tidak dihitung sebagai pemasukan atau pengeluaran di ringkasan.

## Model data

Database MySQL 8 berisi empat tabel. Semua nominal disimpan sebagai BIGINT rupiah tanpa desimal, dan tanggal disimpan sebagai `YYYY-MM-DD` (kolom DATE) dalam zona waktu WITA (Asia/Makassar). Semua tabel memakai InnoDB dan utf8mb4.

| Tabel | Kolom | Catatan |
| --- | --- | --- |
| `accounts` | id, name, type, opening_balance, opening_date, sort_order, archived_at | `type`: bank, ewallet, paylater, cash. Paylater memakai opening_balance negatif. |
| `categories` | id, name, kind, sort_order, archived_at | `kind`: income atau expense. |
| `transactions` | id, date, type, amount, account_id, to_account_id, category_id, note, parent_id, created_at, updated_at | `type`: income, expense, transfer, adjustment. `to_account_id` hanya diisi untuk transfer. `category_id` kosong untuk transfer dan adjustment. `parent_id` menautkan biaya admin ke transfer induknya. |
| `presets` | id, name, category_id, account_id, amount, sort_order | Untuk tombol cepat. `amount` boleh kosong. |

**Aturan data**

- `amount` selalu positif, kecuali untuk adjustment yang boleh negatif.
- Rumus saldo akun = opening_balance + pemasukan − pengeluaran − transfer keluar + transfer masuk + adjustment.
- Transfer wajib punya akun asal dan tujuan yang berbeda.
- Transfer dan biaya adminnya disimpan dalam satu database transaction, jadi keduanya tersimpan bersama atau gagal bersama.
- Menghapus transfer ikut menghapus biaya admin yang tertaut.

## Kebutuhan non-fungsional

Yang paling penting adalah kecepatan input di HP dan keamanan data keuangan.

- **Mobile-first:** tampilan dirancang untuk layar 360 px, lalu diperluas untuk desktop. Navigasi bawah berisi Dasbor, Catat, Riwayat, dan Pengaturan.
- **Cepat:** dasbor dan form siap dipakai di bawah 1 detik di jaringan lokal. Kolom nominal memakai keyboard angka (`inputmode="numeric"`) dan pemisah ribuan otomatis.
- **Format Indonesia:** Rp dengan titik sebagai pemisah ribuan (Rp1.500.000), tanggal dalam format Indonesia, dan teks antarmuka dalam bahasa Indonesia.
- **Keamanan:** semua halaman dan API wajib login. Password disimpan sebagai hash, bukan teks biasa. Ada batasan percobaan login. Setelah di-deploy, aplikasi tidak dibuka langsung ke internet, tetapi diakses lewat Tailscale atau VPN.
- **Data:** MySQL 8. Saat development memakai MySQL 8.4 di Docker (`compose.yaml`, hanya terbuka di `127.0.0.1`). Backup memakai mysqldump.
- **Kualitas kode untuk portofolio:** TypeScript strict, validasi input di server, tes untuk logika saldo dan transfer, dan README berisi screenshot serta cara menjalankan.

## Stack dan pendekatan

Stack yang dipilih adalah Next.js + TypeScript + MySQL. Di home server, aplikasi dijalankan langsung tanpa Docker: Node.js dengan process manager, ditambah MySQL yang terpasang di server.

| Bagian | Pilihan | Alasan |
| --- | --- | --- |
| Framework | Next.js (App Router) + TypeScript | Sesuai pilihan pemilik: sekalian belajar React dan untuk portofolio. |
| Database | MySQL 8 (driver mysql2) | Umum dipakai di dunia kerja. Saat development dijalankan lewat Docker. |
| ORM | Drizzle | Ringan dan query-nya mirip SQL. Migrasi dikelola lewat drizzle-kit. |
| UI | Tailwind CSS + shadcn/ui | Komponen siap pakai dan nyaman di HP. |
| Validasi | Zod | Satu skema dipakai untuk form dan validasi server action. |
| Login | Password tunggal + session cookie bertanda tangan | Penggunanya hanya satu orang, jadi Auth.js tidak diperlukan. |
| Tes | Vitest | Untuk logika saldo, transfer, dan validasi. |
| Deploy (nanti) | Tanpa Docker: `output: "standalone"`, Node.js 22 + PM2 atau systemd, MySQL 8 terpasang langsung | Lebih sedikit lapisan untuk dirawat. Aplikasi diakses lewat Tailscale, dan port 3000 serta 3306 tidak dibuka ke internet. |

**Pendekatan yang dipertimbangkan**

1. **Google Form + Google Sheets.** Tanpa kode, tetapi input lambat (10–20 detik) dan dashboard kurang nyaman di HP. Ditolak.
2. **Aplikasi jadi** (Money Lover dan sejenisnya). Siap pakai, tetapi tidak bisa di-hosting sendiri dan tidak bisa jadi portofolio. Ditolak.
3. **Laravel + Livewire + MySQL.** Paling cepat jadi untuk aplikasi pencatatan seperti ini, dan Laragon sudah terpasang. Ditolak karena pemilik ingin belajar React.
4. **Next.js + MySQL.** Dipilih. Lebih banyak bagian yang harus dirangkai sendiri, tetapi sesuai tujuan belajar dan portofolio.

Pencatatan memakai Server Actions Next.js. API REST terpisah tidak dibuat di versi 1.

## Kriteria sukses

Versi 1 dianggap berhasil kalau dipakai setiap hari selama sebulan penuh dan saldonya cocok dengan saldo asli.

- [ ] Belanja rutin lewat tombol cepat tercatat dalam 5 detik atau kurang di HP.
- [ ] Setelah 30 hari dipakai, saldo semua 10 akun di aplikasi sama dengan saldo asli, atau selisihnya sudah dicatat sebagai penyesuaian.
- [ ] Transfer tidak mengubah total pemasukan maupun pengeluaran bulan berjalan.
- [ ] Tes otomatis untuk rumus saldo, transfer dengan biaya admin, dan hapus transfer semuanya lulus.
- [ ] Repositori punya README dengan screenshot dan langkah menjalankan, sehingga layak ditunjukkan di portofolio.

## Fase berikutnya

Setelah versi 1, mode Maxim harus siap sebelum magang selesai pada Juni 2027. Urutan berikut adalah usulan dan bisa berubah.

1. **Deploy ke home server:** Node.js 22, MySQL 8, PM2 atau systemd, file .env dengan izin 600, zona waktu Asia/Makassar, akses lewat Tailscale, dan backup terjadwal dengan mysqldump. Fase ini dibutuhkan supaya aplikasi bisa dipakai harian dari HP di luar rumah.
2. **Sistem amplop dan target tabungan:** setiap pemasukan dibagi ke pos sesuai template atau urutan prioritas. Ada bar progres menuju target Rp9,5 juta dan perkiraan tanggal tercapai.
3. **Mode driver Maxim:** pendapatan harian, biaya operasional motor (bensin, oli, servis), dan pendapatan bersih per hari atau minggu.
4. **PWA dan antrean offline:** aplikasi bisa dipasang di layar utama, dan transaksi yang dicatat tanpa sinyal tersimpan dulu lalu terkirim otomatis.

## Cara kerja dan keputusan

Claude menulis kode sesuai PRD ini, lalu pemilik mereview setiap perubahan. Hanya satu hal yang masih terbuka, dan itu baru dibutuhkan di fase deploy.

- **Pos Nongkrong** digabung ke Harian, sesuai anggaran Mandiri Rp850 rb/bulan.
- **Akun Tunai** masuk data awal.
- **Docker** tidak dipakai untuk deploy. Deploy dilakukan langsung di home server dengan Node.js dan MySQL. Docker hanya dipakai untuk MySQL saat development di laptop.
- **Masih terbuka:** perangkat dan sistem operasi home server.
