# Rencana tahap 9: multi-user dan mode demo

Status: disetujui pemilik pada 26 Des 2026. Semua sub-tahap sudah selesai.

## Tujuan

Pengunjung web portofolio bisa mencoba MyMoney langsung dengan data fiktif, di web yang sama dengan yang dipakai pemilik setiap hari.

**Berhasil kalau** pengunjung masuk ke demo dengan satu klik dan bisa memakai semua fitur, sementara pemakaian harian pemilik tidak berubah.

**Gagal kalau** salah satu dari ini terjadi, meskipun demonya jalan:

- Pengunjung bisa membaca atau mengubah data pemilik.
- Pembersihan data demo ikut menghapus data pemilik.
- Data lama hilang atau saldo berubah karena migrasi.
- Mencatat transaksi harian menjadi lebih lambat atau lebih repot.

## Kondisi sebelum tahap 9

- Data tidak punya pemilik. Siapa pun yang login melihat semuanya, dan halaman detail mencari transaksi hanya dari id di URL.
- Login hanya berisi password. Hash-nya ada di env, dan cookie sesi tidak menyebut siapa yang login.
- Batas 5 kali gagal login berlaku untuk semua orang sekaligus, jadi orang lain bisa mengunci login pemilik.
- Kegagalan login dicatat setelah password selesai diperiksa. Dalam pengujian, 20 dari 20 percobaan yang dikirim bersamaan lolos dari batas itu. Ini harus diperbaiki sebelum halaman login dibuka untuk umum.
- Nama akun, pos, dan preset harus unik di seluruh database.
- Data contoh sudah ada di `scripts/demo-db.ts`, tetapi hanya bisa dipakai lewat database terpisah.

## Cara yang dipertimbangkan

| Cara | Kelebihan | Kekurangan |
| --- | --- | --- |
| **Satu web, setiap data berelasi ke user** (dipilih) | Satu web dan satu alamat. Setiap pengunjung bisa punya data sendiri. Portofolio menunjukkan aplikasi multi-user. | Pekerjaan paling besar: skema, semua query, dan migrasi data asli. Satu query yang lupa menyaring user bisa membocorkan data. |
| Satu web, dua database yang dipilih lewat username | Data asli dan demo tidak pernah berada di tabel yang sama. Perubahannya lebih sedikit. | Semua pengunjung berbagi data demo yang sama. |
| Alamat demo terpisah dengan database sendiri | Paling aman: aplikasi demo tidak punya akses ke data asli, dan login asli tidak perlu dibuka untuk umum. | Dua service dan dua alamat. |

Pemilik memilih cara pertama karena demo harus berjalan di web yang sudah dipakai.

## Yang dilihat pengguna

Halaman login:

```
┌──────────────────────────────┐
│ MyMoney                      │
│ Masuk, atau coba demonya.    │
│                              │
│ Username                     │
│ [                          ] │
│ Password                     │
│ [                          ] │
│ [          Masuk           ] │
│ ─────────── atau ─────────── │
│ [        Coba demo         ] │
│ Data fiktif, tanpa password. │
│ Berlaku 12 jam.              │
└──────────────────────────────┘
```

**Pengunjung:**

- "Coba demo" langsung membuka Dasbor yang sudah berisi data contoh.
- Label "Mode demo · sisa 11 jam 45 menit" tampil di atas setiap halaman, dan sisa waktunya terus berjalan.
- Semua fitur bisa dipakai, termasuk ubah, hapus, pengaturan, dan ekspor CSV.
- Membuka web lagi dalam 12 jam dengan browser yang sama menampilkan data demo yang sama.
- Setelah 12 jam, data demonya dihapus dan pengunjung kembali ke halaman login.

**Pemilik:**

- Tampilan dan data sama seperti sekarang, tanpa label demo.
- Perlu login ulang satu kali setelah pembaruan, karena isi cookie berubah.

## Keputusan rancangan

Kolom "Dari" menunjukkan asal keputusan. Pemilik menyetujui semua usulan pada 26 Des 2026. Cara pembersihan ditambahkan sesudahnya, mengikuti permintaan pemilik supaya data demo dihapus otomatis.

| Hal | Keputusan | Alasan | Dari |
| --- | --- | --- | --- |
| Letak data | Satu database. Akun, pos, transaksi, dan preset punya `user_id` | Demo berjalan di web yang sama | Pemilik |
| Halaman login | Username dan password, terbuka untuk umum | Pengunjung harus bisa sampai ke tombol demo | Pemilik |
| Nama unik | Berlaku per user | Dua user boleh sama-sama punya "BNI". Nama kembar di user yang sama tetap ditolak | Usulan |
| User demo | Satu user sementara untuk setiap pengunjung | Pengunjung tidak melihat catatan satu sama lain | Usulan |
| Masa berlaku demo | 12 jam | Data demo lebih cepat terhapus, dan pengunjung masih bisa kembali di hari yang sama | Pemilik |
| Penghapusan data demo | Otomatis begitu waktunya habis | Menghemat storage server | Pemilik |
| Cara pembersihan | Server aplikasi memeriksa setiap 10 menit dan saat dinyalakan | Tidak bergantung pada pengunjung berikutnya, dan tidak perlu cron di server | Usulan |
| Password pemilik | Hash pindah dari env ke tabel `users`, diisi lewat `npm run auth:setup`, minimal 12 karakter | Username dan password berada di satu tempat. Minimal dinaikkan dari 8 karena login terbuka untuk umum | Usulan |
| Batas login | 5 kali gagal per 15 menit untuk setiap user, dicatat sebelum password diperiksa | Kegagalan orang lain di username lain tidak mengunci pemilik, dan percobaan serentak tidak lolos | Usulan |
| Batas demo | 100 demo baru per jam. Setiap demo maksimal 500 transaksi, 50 akun, 50 pos, dan 50 preset | Lewat demo, siapa pun bisa menulis ke database. Batas ini mencegah disk server penuh | Usulan |
| Pendaftaran | Tidak ada | User tetap hanya satu, yaitu pemilik | Usulan |

## Skema data

Tabel baru `users`:

| Kolom | Isi |
| --- | --- |
| `id` | Kunci utama |
| `username` | Unik, maksimal 50 karakter |
| `password_hash` | Kosong untuk user demo, dan untuk pemilik sebelum `auth:setup` dijalankan |
| `demo_expires_at` | Terisi hanya untuk user demo. Kosong berarti user tetap |

Database menolak user demo yang punya password (CHECK), jadi user demo tidak bisa masuk lewat form.

Perubahan di tabel lain:

- `accounts`, `categories`, `transactions`, dan `presets` mendapat `user_id` yang wajib diisi.
- Aturan unik menjadi per user: `accounts (user_id, name)`, `categories (user_id, name, kind)`, `categories (user_id, slug)`, dan `presets (user_id, name)`.
- Foreign key ke akun, pos, dan transfer induk menyertakan `user_id`. Contohnya, `(user_id, account_id)` merujuk ke `accounts (user_id, id)`.
- Index `transactions` diawali `user_id`.
- Foreign key ke `users` tidak memakai `ON DELETE CASCADE`. User yang masih punya data tidak bisa terhapus.

**Migrasi.** File dari `npm run db:generate` disunting seperti migrasi `0001`: membuat user pemilik, lalu mengisi `user_id` semua data lama sebelum foreign key dipasang. Username awalnya `pemilik` dan diganti lewat `auth:setup`. Kolom `updated_at` transaksi lama dipertahankan.

Rancangan ini sudah diuji dengan skema prototipe di MySQL 8.4 dan 8.0. Data lama utuh, dan database menolak semua rujukan ke akun, pos, atau transfer milik user lain.

## Penjaga isolasi data

MySQL tidak menyaring data per user secara otomatis, jadi ada empat lapis penjaga:

1. **Parameter wajib.** Setiap fungsi service yang memakai database menerima `userId` sebagai parameter pertama dan selalu menyaring dengannya. Ada 34 fungsi di 6 file.
2. **Tipe khusus `UserId`.** Nilainya berasal dari sesi, bukan dari URL atau form. TypeScript menolak kalau `userId` tertukar dengan id akun atau id transaksi.
3. **Foreign key dengan `user_id`.** Database menolak transaksi atau preset yang menunjuk data user lain.
4. **Tes isolasi.** Setiap fungsi dipanggil sebagai user lain, lalu dipastikan data pemilik tidak terbaca dan tidak berubah. Tes ini gagal kalau ada fungsi service baru yang belum diuji.

Hasil query user tidak boleh disimpan dengan `"use cache"`. Sekarang belum ada yang memakainya, dan aturan ini ditambahkan ke `CLAUDE.md`.

## Sesi dan login

- Cookie sesi menyimpan id user: `v2.<userId>.<kedaluwarsa>.<tanda tangan>`. Sesi pemilik tetap 30 hari, sesi demo 12 jam.
- `requireAuth()` mencari user di database dan mengembalikan id serta status demonya. Halaman dan Server Action meneruskan id itu ke service.
- Kalau cookie sah tetapi user-nya sudah tidak ada, misalnya setelah database dipulihkan, pengunjung diarahkan ke `/login?sesi=habis`, dan `proxy.ts` selalu membuka alamat itu. Tanpa ini, `/` dan `/login` saling mengalihkan tanpa henti. Cookie-nya tidak dihapus di sana, karena menekan tombol Kembali ke alamat itu setelah login ulang akan mengeluarkan user lagi.
- `proxy.ts` meneruskan semua POST (Server Action). Kalau dialihkan, browser menampilkan halaman error saat form dikirim setelah sesi habis. `requireAuth()` di setiap action yang mengarahkan ke halaman login.
- Username berisi 3–30 huruf, angka, titik, garis bawah, atau strip, dan tidak boleh diawali `demo-`. `SESSION_SECRET` tetap di env.
- Username atau password yang salah menghasilkan pesan yang sama: "Username atau password salah."
- Batas gagal dihitung per id user, bukan per teks yang diketik, karena MySQL menganggap `Nama` dan `nama` sama.
- Username yang tidak ada langsung ditolak tanpa menghitung hash. Satu pemeriksaan password memakai sekitar 128 MB memori, jadi menghitungnya untuk setiap nama acak membuat server mudah dilumpuhkan.
- Setelah ganti user di tab yang sama, data dan isian form user sebelumnya tidak boleh tersisa. Next.js menyimpan sampai tiga halaman terakhir beserta isi form-nya. Karena itu halaman login dan halaman aplikasi memakai root layout terpisah, sehingga browser memuat ulang halaman setiap kali user masuk atau keluar. Form Catat juga dibuat ulang per user, untuk user yang berganti lewat tab lain.

## Alur "Coba demo"

1. Periksa batas 100 demo per jam. Kalau penuh, tampilkan "Demo sedang ramai. Coba lagi dalam N menit."
2. Buat user `demo-<acak>` dan data contohnya dalam satu database transaction.
3. Mulai sesi 12 jam, lalu buka Dasbor.

Catatan:

- Cookie demo dan `demo_expires_at` habis pada detik yang sama. Demo yang waktunya sudah habis langsung ditolak, walaupun datanya baru dihapus pada jadwal pembersihan berikutnya.
- Kuota 100 demo per jam dihitung di memori, sama seperti batas login, jadi mulai dari nol saat server dinyalakan ulang.
- Data contoh dipindahkan dari `scripts/demo-db.ts` ke modul yang dipakai bersama oleh tombol demo dan `npm run db:demo`. Tanggalnya mengikuti bulan berjalan, dan sisa paylater-nya diganti.
- Kalau batas isi demo tercapai, form menampilkan "Batas data demo tercapai. Hapus sebagian untuk menambah lagi." Data contoh ikut dihitung, dan transfer dengan biaya admin dihitung dua transaksi karena disimpan sebagai dua baris.
- Batas isi diperiksa sambil mengunci baris user, di dalam database transaction yang menyimpan datanya. Permintaan serentak mengantre, jadi tidak bisa melewati batas bersama-sama. Kunci itu harus menjadi query pertama: dalam pengujian, satu `SELECT` biasa sebelumnya membuat MySQL menghitung dari data lama, dan 8 dari 8 permintaan lolos padahal sisanya 2.
- Menekan Keluar tidak langsung menghapus demo. Datanya tidak bisa dibuka lagi, dan terhapus setelah 12 jam.
- Label demo ada di layout, yang tidak dimuat ulang saat berpindah halaman. Kalau user berganti lewat tab lain, label di tab lama baru menyesuaikan setelah halaman dimuat ulang. Datanya selalu milik user yang baru.
- Alamat yang tidak ada dan data milik user lain menampilkan halaman "Tidak ditemukan" berbahasa Indonesia.

## Pembersihan demo

- Server aplikasi memeriksa demo yang kedaluwarsa setiap 10 menit, dan sekali saat dinyalakan, lewat `src/instrumentation.ts`. Data demo terhapus paling lambat 10 menit setelah jam ke-12, walaupun tidak ada pengunjung baru.
- User demo dihapus beserta akun, pos, transaksi, dan preset-nya dalam satu database transaction.
- Syarat "user demo dan sudah kedaluwarsa" ada di dalam query, dan fungsinya tidak menerima id user, jadi tidak bisa diarahkan ke pemilik.
- Waktu kedaluwarsa dibandingkan dengan jam aplikasi, bukan `NOW()` milik MySQL. Di database development, `NOW()` meleset 8 jam sehingga demo yang masih aktif ikut dianggap kedaluwarsa.
- Kalau pembersihan gagal, misalnya karena MySQL sedang restart, aplikasi tetap berjalan dan mencoba lagi 10 menit kemudian. Pengecualiannya kalau `DATABASE_URL` kosong: semua halaman menjawab 500, dan log menyebut penyebabnya.
- MySQL memakai ulang ruang bekas data yang dihapus. Dalam pengujian, 1.200 demo sekaligus dengan data contoh (100 per jam selama 12 jam) memakai sekitar 44 MB. Ukurannya tidak bertambah setelah demo dihapus lalu diisi lagi. Hitungan ini belum termasuk binary log, yang diatur di server (lihat 9e).

## Sub-tahap

### 9a. Tabel user dan migrasi

- `users`, kolom `user_id`, aturan unik, dan foreign key di `src/db/schema.ts`, beserta migrasinya.
- `requireAuth()` mengembalikan id dan status demo user yang login. Login belum berubah, jadi untuk sementara hasilnya selalu pemilik.
- Tujuh fungsi yang menambah data mengisi `user_id`. `db:seed`, `db:demo`, dan data tes ikut disesuaikan.
- `CLAUDE.md` mendapat daftar tahap 9.

**Konsep yang dipelajari:** relasi antartabel, foreign key gabungan, dan tipe khusus (branded type) di TypeScript.

**Selesai kalau:** aplikasi berjalan seperti biasa, dan di salinan database development jumlah baris serta saldo setiap akun sama sebelum dan sesudah migrasi.

### 9b. Saring semua query per user

- Semua fungsi service, halaman, Server Action, dan ekspor CSV memakai `userId`.
- `db:seed` hanya mencari akun dan pos milik pemilik saat mengisi preset.
- Tes isolasi untuk 34 fungsi.

**Konsep yang dipelajari:** otorisasi di lapisan data, dan `cache()` dari React supaya user hanya dicari sekali per request.

**Selesai kalau:** tes isolasi lulus untuk semua fungsi, dan gagal saat penyaring di salah satu fungsi sengaja dihapus.

### 9c. Login dengan username

- Form dua kolom, cookie versi baru, batas login per user, dan penanganan `/login?sesi=habis`.
- `npm run auth:setup` menyimpan username dan password ke database. `AUTH_PASSWORD_HASH` tidak dipakai lagi.

**Konsep yang dipelajari:** `useActionState` untuk form dengan beberapa kolom, dan pembagian tugas antara `proxy.ts` dan `requireAuth()`.

**Selesai kalau:** pemilik bisa login dengan username dan password, dan dari 20 percobaan salah yang dikirim bersamaan hanya 5 yang sampai memeriksa password.

### 9d. Mode demo

- Tombol "Coba demo", pembuatan user dan data contoh, label demo, batas demo, dan pembersihan otomatis.

**Konsep yang dipelajari:** dua form dengan Server Action berbeda di satu halaman, `<Suspense>` di layout, dan `instrumentation.ts` untuk pekerjaan berkala.

**Selesai kalau:**

- Dua browser yang membuka demo masing-masing melihat datanya sendiri.
- Alamat transaksi pemilik yang dibuka dari demo menampilkan halaman tidak ditemukan.
- Demo yang kedaluwarsa terhapus sendiri tanpa ada pengunjung baru, sementara data pemilik dan demo yang masih aktif tetap utuh.
- Setelah Keluar lalu "Coba demo" di tab yang sama, tidak ada data atau isian pemilik yang tersisa.

### 9e. Buka untuk umum

- README: fitur, keputusan desain, cara menjalankan, dan tautan demo. Screenshot diambil ulang karena data contohnya berubah.
- `docs/PRD.md` dan `CLAUDE.md`: keputusan "satu password", "multi-user di luar lingkup", dan "tidak dibuka langsung ke internet" diperbarui. Bagian "Model data" di PRD juga disesuaikan. PRD sekarang berdiri sendiri sebagai versi untuk umum, bukan lagi salinan dokumen lain.
- Pembaruan server, dengan urutan: uji migrasi di salinan database server, hentikan aplikasi dan buat backup, pasang versi baru beserta migrasinya, buat username dan password pemilik, lalu nyalakan aplikasi. Setelah itu saldo dicocokkan dan demo dicoba dari jaringan lain. Membuka akses untuk umum tidak menjadi langkah terpisah, karena aplikasi baru dinyalakan setelah migrasi dan password baru selesai. Perintahnya diberikan lewat percakapan, bukan di repo, karena panduan deploy memang tidak disimpan di sini.
- Binary log MySQL di server sebaiknya disimpan lebih singkat, misalnya 1 hari, atau dimatikan kalau tidak dipakai untuk backup. MySQL 8.4 menyalakannya secara bawaan dan menyimpannya 30 hari. Setiap perubahan data demo ikut tercatat di sana (sekitar 8 KB per demo dan 1 KB per transaksi yang diubah), dan batas isi demo tidak membatasinya. Ini anjuran, bukan syarat selesai.
- Nominal di dokumen dan tes hanya contoh. Saldo awal semua akun di `db:seed` adalah 0, lalu diisi pemilik lewat Pengaturan.
- Kalau migrasi di server gagal di tengah jalan, database dihapus dan dibuat ulang dulu, baru backup dimuat. Memuat backup di atas database yang setengah jadi menyisakan tabel `users`, sehingga migrasi berikutnya gagal.

**Selesai kalau:** saldo pemilik di server sama seperti sebelum pembaruan, dan demo bisa dibuka dari jaringan lain tanpa login.

## Urutan

9a sampai 9e dikerjakan berurutan. Aplikasi tetap utuh setelah setiap sub-tahap. Server baru diperbarui di 9e.

## Pemeriksaan di setiap sub-tahap

1. `npm run lint`, `npx tsc --noEmit`, `npm test`, dan `npm run build` lulus. `tsc` perlu dijalankan sendiri karena build Next.js mengabaikan error tipe di file tes.
2. Alur yang berubah dicoba langsung di browser dengan ukuran layar HP.
3. Pemilik mereview sebelum lanjut ke sub-tahap berikutnya.

## Risiko yang tetap ada

- **Data pemilik hanya dijaga password.** Setelah halaman login terbuka, password harus kuat dan tidak dipakai di tempat lain.
- **Login pemilik bisa dikunci 15 menit** oleh orang yang tahu username-nya. Sesi yang sudah aktif tidak terpengaruh.
- **Username bisa ditebak dari waktu jawaban**, karena username yang tidak ada ditolak lebih cepat. Ini diterima karena yang melindungi data adalah password.
- **Data asli dan demo berada di satu database.** Empat lapis penjaga di atas memperkecil risiko kebocoran, tetapi tidak sekuat database terpisah.

## Tidak dikerjakan

- Pendaftaran user, pengaturan user dari antarmuka, dan lupa password.
- Verifikasi dua langkah untuk pemilik.
- Demo yang ditampilkan di dalam halaman portofolio (iframe). Tautannya membuka tab baru.
- Tampilan desktop. Di laptop, demo tetap berupa kolom selebar HP.
