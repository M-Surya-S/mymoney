# PRD — MyMoney

Versi dokumen: 28 Des 2026. Berlaku untuk versi 1 dan tahap 9 (multi-user dan mode demo). Nominal di dokumen ini hanya contoh.

## Latar belakang dan tujuan

MyMoney adalah aplikasi web yang mencatat pemasukan, pengeluaran, dan transfer dari 10 akun di satu tempat, sehingga saldo dan pengeluaran per pos terlihat kapan saja.

Saat ini uang tersebar di 4 bank (BNI, SeaBank, Mandiri, BRI), 4 e-wallet (DANA, GoPay, Doomo, ShopeePay), ShopeePay Later, dan uang tunai. Pengelolaan memakai sistem pos per rekening: BNI untuk gaji dan kewajiban, SeaBank untuk tabungan, Mandiri untuk kebutuhan harian, dan BRI untuk hobi. Belum ada catatan yang menyatukan semuanya.

Pemasukan bisa berupa gaji bulanan, bisa juga pendapatan harian yang tidak tentu. Karena itu aplikasi tidak boleh bergantung pada tanggal gajian yang tetap.

Tujuan sampingan: proyek ini menjadi portofolio dan sarana belajar Next.js dan React.

## Pengguna dan konteks pemakaian

Ada dua macam pengguna, dan keduanya terutama memakai browser HP:

- **Pemilik** mencatat keuangannya sendiri setiap hari.
- **Pengunjung portofolio** mencoba aplikasi lewat mode demo dengan data fiktif miliknya sendiri. Pengunjung tidak bisa melihat data pemilik atau demo orang lain.

Pemakaian harian pemilik:

- **Belanja kecil yang sering:** tahu, tepung, Indomie, dan bensin, kira-kira setiap 2 hari. Mencatatnya harus selesai dalam beberapa detik, biasanya langsung setelah membayar.
- **Pemasukan:** gaji sebulan sekali, atau pendapatan harian yang kecil-kecil dan tidak tentu.
- **Transfer antar akun:** sering terjadi, misalnya BNI ke Mandiri saat gajian, atau BRI ke DANA sebelum membeli game di Steam.
- **Melihat ringkasan:** sesekali, untuk mengecek saldo semua akun dan pengeluaran per pos bulan ini.
- **Input selalu manual.** Aplikasi tidak terhubung ke bank atau e-wallet.

## Lingkup

Versi 1 hanya untuk mencatat transaksi dan melihat ringkasannya. Tahap 9 menambahkan pemisahan data per user dan mode demo. Fitur perencanaan menyusul di fase berikutnya.

**Goals (versi 1)**

- Mencatat pemasukan, pengeluaran, dan transfer, lengkap dengan akun dan pos.
- Menampilkan saldo tiap akun dan total kekayaan bersih.
- Menampilkan pemasukan dan pengeluaran per pos untuk bulan berjalan.
- Mencatat belanja rutin dalam 3–5 detik lewat tombol cepat.

**Goals (tahap 9)**

- Pengunjung bisa mencoba semua fitur dengan satu klik, tanpa menyentuh data pemilik.

**Non-goals (belum dikerjakan)**

- Sistem amplop dan alokasi pemasukan otomatis ke pos.
- Target tabungan beserta proyeksinya.
- Mode driver Maxim (pendapatan per trip, biaya operasional motor).
- Koneksi ke bank atau e-wallet dan impor mutasi.
- Pendaftaran pengguna. User tetap hanya satu, yaitu pemilik.
- Tampilan desktop dan aplikasi native Android atau iOS.

**Anti-goals (dianggap gagal meskipun aplikasinya jalan)**

- Mencatat belanja kecil terasa lebih repot daripada tidak mencatat, sehingga aplikasi ditinggalkan.
- Transfer antar akun ikut terhitung sebagai pengeluaran atau pemasukan.
- Saldo di aplikasi tidak bisa dicocokkan dengan saldo asli di bank atau e-wallet.
- Data hilang tanpa ada backup.
- Pengunjung demo bisa membaca atau mengubah data pemilik.

## Kebutuhan fungsional

Ada delapan fitur: F1 sampai F7 di versi 1, dan F8 dari tahap 9. Saldo tidak pernah disimpan, tetapi selalu dihitung dari saldo awal ditambah semua transaksi.

**F1. Akun**

- Jenis akun: Bank, E-wallet, Paylater, dan Tunai.
- Data awal: BNI, SeaBank, Mandiri, BRI, DANA, GoPay, Doomo, ShopeePay, ShopeePay Later, dan Tunai.
- Setiap akun punya saldo awal dan tanggal saldo awal.
- Paylater adalah akun utang, jadi saldonya negatif. Saldo awalnya adalah sisa cicilan, misalnya sisa Rp360.000 disimpan sebagai −Rp360.000.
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

- Login memakai username dan password. Hash scrypt dari password disimpan di tabel `users`.
- Sesi tersimpan di cookie httpOnly bertanda tangan yang berisi id user, dan berlaku 30 hari.
- Setelah 5 kali gagal dalam 15 menit, login user itu ditolak sementara. Batas ini berlaku untuk setiap user, dan percobaan dicatat sebelum password diperiksa.
- Transaksi bisa diekspor ke CSV. Backup database lengkap memakai mysqldump.
- Ada transaksi "Penyesuaian saldo" untuk menyamakan saldo di aplikasi dengan saldo asli. Penyesuaian ini tidak dihitung sebagai pemasukan atau pengeluaran di ringkasan.

**F8. Mode demo**

- Tombol "Coba demo" di halaman login membuat user sementara beserta data contohnya, lalu langsung masuk. Pengunjung tidak perlu mengisi apa pun.
- Setiap klik menghasilkan demo yang terpisah. Semua fitur bisa dipakai, dan perubahan hanya terlihat di demo itu.
- Demo berlaku 12 jam. Setelah itu sesinya ditolak dan datanya dihapus otomatis.
- Batasnya 100 demo baru per jam untuk semua pengunjung. Satu demo paling banyak berisi 500 transaksi, 50 akun, 50 pos, dan 50 preset, termasuk data contoh.
- Selama demo, setiap halaman menampilkan label "Mode demo" beserta sisa waktunya.

## Model data

Database MySQL 8 berisi lima tabel. Semua nominal disimpan sebagai BIGINT rupiah tanpa desimal, dan tanggal disimpan sebagai `YYYY-MM-DD` (kolom DATE) dalam zona waktu WITA (Asia/Makassar). Semua tabel memakai InnoDB dan utf8mb4.

| Tabel | Kolom | Catatan |
| --- | --- | --- |
| `users` | id, username, password_hash, demo_expires_at | `demo_expires_at` hanya terisi untuk user demo. User demo tidak punya password, jadi tidak bisa masuk lewat form login. |
| `accounts` | id, user_id, name, type, opening_balance, opening_date, sort_order, archived_at | `type`: bank, ewallet, paylater, cash. Paylater memakai opening_balance negatif. |
| `categories` | id, user_id, name, kind, sort_order, archived_at, slug | `kind`: income atau expense. `slug` menandai pos sistem, yaitu `admin_fee` untuk Biaya admin. Pos lain: kosong. |
| `transactions` | id, user_id, date, type, amount, account_id, to_account_id, category_id, note, parent_id, created_at, updated_at | `type`: income, expense, transfer, adjustment. `to_account_id` hanya diisi untuk transfer. `category_id` kosong untuk transfer dan adjustment. `parent_id` menautkan biaya admin ke transfer induknya. |
| `presets` | id, user_id, name, category_id, account_id, amount, sort_order | Untuk tombol cepat. `amount` boleh kosong. |

**Aturan data**

- Setiap akun, pos, transaksi, dan preset dimiliki satu user. Setiap query disaring dengan `user_id`, dan nama hanya perlu unik di dalam satu user.
- Foreign key antar data memakai pasangan `(user_id, id)`, sehingga database menolak, misalnya, transaksi yang memakai akun milik user lain.
- `amount` selalu positif, kecuali untuk adjustment yang boleh negatif.
- Rumus saldo akun = opening_balance + pemasukan − pengeluaran − transfer keluar + transfer masuk + adjustment.
- Transfer wajib punya akun asal dan tujuan yang berbeda.
- Transfer dan biaya adminnya disimpan dalam satu database transaction, jadi keduanya tersimpan bersama atau gagal bersama.
- Menghapus transfer ikut menghapus biaya admin yang tertaut.

## Kebutuhan non-fungsional

Yang paling penting adalah kecepatan input di HP dan keamanan data keuangan.

- **Mobile-first:** tampilan dirancang untuk layar 360 px. Di layar lebar, tampilannya tetap berupa kolom selebar HP. Navigasi bawah berisi Dasbor, Catat, Riwayat, dan Pengaturan.
- **Cepat:** dasbor dan form siap dipakai di bawah 1 detik di jaringan lokal. Kolom nominal memakai keyboard angka (`inputmode="numeric"`) dan pemisah ribuan otomatis.
- **Format Indonesia:** Rp dengan titik sebagai pemisah ribuan (Rp1.500.000), tanggal dalam format Indonesia, dan teks antarmuka dalam bahasa Indonesia.
- **Keamanan:** semua halaman dan API wajib login, kecuali halaman login itu sendiri. Password disimpan sebagai hash, bukan teks biasa. Aplikasi bisa dibuka dari internet lewat HTTPS, jadi data dijaga oleh login, batas percobaan, dan pemisahan data per user. Port aplikasi dan MySQL tidak dibuka ke internet.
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
| Login | Username dan password + session cookie bertanda tangan | Tidak ada pendaftaran, jadi Auth.js tidak diperlukan. |
| Tes | Vitest | Untuk logika saldo, transfer, dan validasi. |
| Deploy | Tanpa Docker: `next start` dengan Node.js 22 yang dijaga process manager, di belakang reverse proxy HTTPS, dengan MySQL 8 terpasang langsung | Lebih sedikit lapisan untuk dirawat. Port 3000 dan 3306 hanya bisa diakses dari server itu sendiri. |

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

Urutan berikut adalah usulan dan bisa berubah.

1. **Sistem amplop dan target tabungan:** setiap pemasukan dibagi ke pos sesuai template atau urutan prioritas. Ada bar progres menuju target tabungan dan perkiraan tanggal tercapai.
2. **Mode driver Maxim:** pendapatan harian, biaya operasional motor (bensin, oli, servis), dan pendapatan bersih per hari atau minggu.
3. **PWA dan antrean offline:** aplikasi bisa dipasang di layar utama, dan transaksi yang dicatat tanpa sinyal tersimpan dulu lalu terkirim otomatis.

## Cara kerja dan keputusan

Claude menulis kode sesuai PRD ini, lalu pemilik mereview setiap perubahan.

- **Pos Nongkrong** digabung ke Harian.
- **Akun Tunai** masuk data awal.
- **Docker** tidak dipakai untuk deploy. Deploy dilakukan langsung di home server dengan Node.js dan MySQL. Docker hanya dipakai untuk MySQL saat development di laptop.
- **Mode demo** memakai web dan database yang sama dengan data pemilik, dipisahkan lewat `user_id`. Alasan dan rinciannya ada di [`MULTI-USER.md`](MULTI-USER.md).
