# Rencana pengerjaan 9c: login dengan username dan password dari database

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pemilik login dengan username dan password yang tersimpan di tabel `users`, dan cookie sesi mencatat siapa yang login.

**Architecture:** Cookie sesi versi baru membawa id user yang ditandatangani. `proxy.ts` hanya memeriksa tanda tangannya, sedangkan `requireAuth()` memastikan user itu masih ada di database. Pemeriksaan login ada di satu fungsi, `checkLogin()`, yang mencatat percobaan per user sebelum menghitung hash. Halaman login dan halaman aplikasi memakai root layout terpisah, sehingga browser memuat ulang halaman setiap kali user masuk atau keluar.

**Tech Stack:** Next.js 16.5.3 (`cacheComponents`), React 19.3.1 (`useActionState`), TypeScript strict, Drizzle ORM 0.45.4, MySQL 8.4, Zod 4, Vitest 5.

**Spec:** `docs/MULTI-USER.md`, bagian "Sesi dan login" dan "9c".

## Berbeda dari desain

Rancangan 9c dicoba di salinan kode dengan browser seukuran HP. Hasilnya mengubah tiga hal. Ketiganya ditulis ke `docs/MULTI-USER.md` di Task 5.

1. **`proxy.ts` tidak menghapus cookie di `/login?sesi=habis`.** Kalau dihapus, user yang login ulang dari halaman itu lalu menekan tombol Kembali langsung keluar lagi. Cookie lama cukup dibiarkan: halaman `/login?sesi=habis` selalu terbuka, jadi tidak ada pengalihan tanpa henti, dan login berikutnya menimpa cookie itu.
2. **Cache router dibuang dengan dua root layout.** Dengan satu root layout, nominal dan catatan yang diketik user pertama masih ada di halaman setelah user kedua login di tab yang sama. Next.js memuat ulang seluruh halaman saat berpindah antar root layout, jadi semuanya bersih, termasuk kalau sesinya habis tanpa menekan Keluar. Form Catat tetap diberi `key={user.id}`, karena user juga bisa berganti lewat tab lain.
3. **`proxy.ts` meneruskan POST.** Sekarang, menekan Simpan atau Keluar setelah cookie hilang menampilkan "This page couldn't load", karena balasan Server Action dialihkan oleh proxy. Kalau POST diteruskan, `requireAuth()` mengarahkan ke halaman login dengan benar. Ini akan sering terjadi pada demo 12 jam.

## Global Constraints

- Tidak ada library baru dan tidak ada perubahan skema. `npx drizzle-kit generate` harus menjawab "No schema changes".
- Teks yang ditetapkan desain: "Username atau password salah.", dipakai untuk username maupun password yang salah.
- Batas login: 5 kali gagal per 15 menit per id user, dicatat sebelum password diperiksa. Pesannya tetap: "Terlalu banyak percobaan gagal. Coba lagi dalam N menit."
- Username baru: 3–30 huruf, angka, titik, garis bawah, atau strip, dan tidak diawali `demo-` (huruf besar maupun kecil). Password baru: minimal 12 karakter.
- Sesi pemilik tetap 30 hari. `SESSION_SECRET` tetap di env.
- `as UserId` hanya boleh ada di `session-token.ts` dan di file tes.
- Teks antarmuka, komentar kode, dan nama tes dalam bahasa Indonesia. Tampilan tetap khusus HP.
- Tombol "Coba demo", label demo, dan sesi 12 jam tidak dikerjakan di sini (9d).
- Database `mymoney` milik pemilik tidak disentuh, dan `.env.local` tidak dibaca atau diubah. `auth:setup`, `db:demo`, dan percobaan browser hanya dijalankan ke MySQL sementara di port 33384, dengan `SESSION_SECRET` sementara.
- Jangan commit atau push. Perubahan dibiarkan di branch `feature/demo` untuk direview dan di-commit oleh pemilik.

## Review Focus

1. Login ulang dari `/login?sesi=habis`, lalu menekan tombol Kembali: tetap login. (Task 2 Step 1, `proxy.test.ts`; Task 5 Step 3)
2. Menekan Simpan di tab lama setelah sesi habis: halaman login, bukan halaman error. (Task 2 Step 1, `proxy.test.ts`; Task 5 Step 3)
3. User berganti lewat tab lain, lalu tab pertama kembali ke Catat: form kosong dengan data user yang baru. (Task 4 Step 3; Task 5 Step 3)
4. Username diketik dengan huruf besar di awal atau spasi di akhir, seperti kebiasaan keyboard HP: tetap bisa login, dan hitungan gagalnya sama. (Task 3 Step 1, `login.db.test.ts` dan `login.test.ts`)
5. `auth:setup` dijalankan lagi untuk mengganti password: hanya baris pemilik yang berubah, dan `SESSION_SECRET` lama tidak ikut terganti. (Task 1 Step 1 dan Step 5)

---

### Task 1: Username dan password pemilik di database

Login lama masih berfungsi setelah task ini.

**Files:**
- Create: `src/lib/validation/login.ts`, `scripts/demo-login.ts`
- Modify: `src/db/owner.ts`, `scripts/auth-setup.ts`, `scripts/demo-db.ts`
- Test: `src/lib/validation/login.test.ts` (baru), `src/db/owner.db.test.ts`

**Interfaces:**
- Consumes: `getOwnerId(client)` dari 9a, `hashPassword(password)` dari `@/lib/password`.
- Produces:
  - `OwnerLoginSchema` dari `@/lib/validation/login`: `{ username: string; password: string }`.
  - `setOwnerLogin(client: Pick<typeof db, "select" | "update">, login: { username: string; passwordHash: string }): Promise<void>` dari `@/db/owner`.
  - `DEMO_LOGIN = { username: "pemilik", password: "password-demo" }` dari `scripts/demo-login.ts`.

- [ ] **Step 1: Tulis tes yang gagal**

`login.test.ts`:

```ts
const cek = (username: string, password = "kuda-baterai") =>
  OwnerLoginSchema.safeParse({ username, password }).success;

it("menerima username 3–30 karakter yang diizinkan", () => {
  for (const nama of ["abc", "surya.s_9-x", "Demo", "a".repeat(30)]) expect(cek(nama)).toBe(true);
});
it("menolak username yang terlalu pendek, terlalu panjang, atau memakai karakter lain", () => {
  for (const nama of ["", "ab", "a".repeat(31), "dua kata", "surya@x", "é-surya"]) expect(cek(nama)).toBe(false);
});
it("menolak awalan demo- karena dipakai user demo", () => {
  for (const nama of ["demo-saya", "DEMO-saya"]) expect(cek(nama)).toBe(false);
});
it("password minimal 12 karakter", () => {
  expect(cek("surya", "a".repeat(11))).toBe(false);
  expect(cek("surya", "a".repeat(12))).toBe(true);
});
```

`owner.db.test.ts`, dengan user kedua hasil `createTestUser("teman")`:

```ts
it("setOwnerLogin mengganti username dan password pemilik saja", async () => {
  await setOwnerLogin(db, { username: "surya", passwordHash: "hash-baru" });
  const rows = await db.select({ username: users.username, hash: users.passwordHash }).from(users).orderBy(users.id);
  expect(rows).toEqual([
    { username: "surya", hash: "hash-baru" },
    { username: "teman", hash: null },
  ]);
});
```

- [ ] **Step 2: Pastikan tes gagal**

Run: `npx vitest run src/lib/validation/login src/db/owner`
Expected: FAIL, karena `./login` dan `setOwnerLogin` belum ada.

- [ ] **Step 3: Tulis `OwnerLoginSchema` dan `setOwnerLogin`**

Spasi di awal dan akhir username dibuang sebelum diperiksa. Pesannya: "Username 3–30 karakter: huruf, angka, titik, garis bawah, atau strip.", `Username tidak boleh diawali "demo-".`, dan "Password minimal 12 karakter." `setOwnerLogin` mencari barisnya dengan `getOwnerId(client)`.

- [ ] **Step 4: Pastikan tes lulus**

Run: `npx vitest run src/lib/validation/login src/db/owner`
Expected: PASS.

- [ ] **Step 5: Ubah `scripts/auth-setup.ts`**

Urutannya:

1. Muat env lewat `../src/db/load-env`, lalu tampilkan `Database: <nama> di <host>:<port>` supaya pemilik tahu database mana yang diubah.
2. Tanya `Username: ` (terlihat), dan langsung tolak kalau tidak sesuai aturan. Lalu tanya `Password baru: ` dan `Ulangi password: ` (tersembunyi).
3. Simpan dengan `setOwnerLogin` lewat koneksi sendiri, seperti `scripts/demo-db.ts`, lalu tutup koneksinya.
4. Kalau `SESSION_SECRET` di env sudah 32 karakter atau lebih, jangan mencetak yang baru. Tampilkan: "Sesi yang sedang aktif tidak ikut keluar. Untuk mengeluarkan semua perangkat, ganti SESSION_SECRET di .env.local." Kalau belum, cetak `SESSION_SECRET=<nilai baru>` untuk disalin.

Password dan hash tidak pernah dicetak.

- [ ] **Step 6: Beri login pada database demo**

`scripts/demo-db.ts` memanggil `setOwnerLogin` dengan `DEMO_LOGIN` dan menampilkannya di akhir: `Login: pemilik / password-demo`. Tanpa ini, database demo tidak bisa dibuka setelah Task 3. Password yang tertulis di repo aman di sini, karena skrip itu hanya membuat database `mymoney_demo` berisi data fiktif.

- [ ] **Step 7: Coba kedua skrip di MySQL sementara**

MySQL sementara: container `mysql:8.4` dengan `--rm`, `--tmpfs /var/lib/mysql`, port `127.0.0.1:33384`, serta charset dan zona waktu yang sama dengan `compose.yaml`.

Run: `npm run db:demo`, lalu `npm run auth:setup` dua kali dengan `DATABASE_URL=mysql://root@127.0.0.1:33384/mymoney_demo`: sekali tanpa `SESSION_SECRET`, sekali dengan.
Expected: tabel `users` tetap berisi satu baris dengan username baru dan hash yang diawali `scrypt:131072:`. `SESSION_SECRET=` hanya tercetak pada percobaan pertama.

---

### Task 2: Cookie sesi yang menyimpan id user

**Files:**
- Modify: `src/lib/session-token.ts`, `src/lib/auth.ts`, `src/proxy.ts`, `src/app/actions/auth.ts`
- Test: `src/lib/session-token.test.ts`, `src/lib/auth.db.test.ts` (baru), `src/proxy.test.ts` (baru), `src/app/actions/actions.test.ts` (baru)

**Interfaces:**
- Consumes: `UserId` dari `@/db/schema`.
- Produces:
  - `createSessionToken(userId: UserId, secret: string, now?: number): { token: string; expiresAt: Date }`
  - `readSessionToken(token: string | undefined, secret: string, now?: number): UserId | null`, menggantikan `verifySessionToken`.
  - `startSession(userId: UserId): Promise<void>`. `getCurrentUser()` dan `requireAuth()` tetap bentuknya.

- [ ] **Step 1: Tulis tes yang gagal**

`session-token.test.ts`: kelima tes lama disesuaikan. Token yang sah menghasilkan id user, bukan `true`, dan yang ditolak menghasilkan `null`. Di daftar nilai rusak, `"v2.1.x"` tetap ada dan ditambah `"v2.0.9999999999999.x"`. Dua tes baru:

```ts
it("ditolak kalau id user di dalamnya diganti", () => {
  const { token } = createSessionToken(7 as UserId, SECRET, NOW);
  expect(readSessionToken(token.replace("v2.7.", "v2.8."), SECRET, NOW)).toBeNull();
});
it("cookie versi lama (v1) ditolak walaupun tanda tangannya sah", () => {
  const payload = `v1.${NOW + 60_000}`;
  const signature = createHmac("sha256", SECRET).update(payload).digest("base64url");
  expect(readSessionToken(`${payload}.${signature}`, SECRET, NOW)).toBeNull();
});
```

`auth.db.test.ts`, dengan `cookies()` dari `next/headers` diganti `vi.mock` yang mengembalikan token buatan tes, dan user kedua `surya` hasil `createTestUser`:

| Nama tes | Hasil |
| --- | --- |
| mengembalikan user yang tertulis di cookie, bukan user pertama | `requireAuth()` = `{ id: surya, isDemo: false }` |
| cookie sah milik user yang sudah dihapus dianggap belum login | `getCurrentUser()` = `null`, `requireAuth()` ditolak dengan `digest` yang memuat `;/login?sesi=habis;` |
| tanpa cookie diarahkan ke login | sama seperti di atas |

`proxy.test.ts`, memanggil `proxy(new NextRequest(...))` langsung:

| Permintaan | Cookie | Hasil |
| --- | --- | --- |
| GET `/riwayat` | tidak ada, atau tanda tangannya rusak | dialihkan ke `/login` |
| GET `/login` | tidak ada | diteruskan |
| GET `/riwayat` | sah | diteruskan |
| GET `/login` | sah | dialihkan ke `/` |
| GET `/login?sesi=habis` | sah | diteruskan, tanpa header `set-cookie` |
| POST `/catat` | tidak ada | diteruskan |
| POST `/login` | sah | diteruskan |

`actions.test.ts`, karena sejak task ini `requireAuth()` menjadi satu-satunya penjaga Server Action:

```ts
const FILES = import.meta.glob<string>(["./*.ts", "!./*.test.ts", "!./auth.ts"], {
  query: "?raw", import: "default", eager: true,
});
const ACTIONS = Object.values(FILES).flatMap((code) =>
  code.split(/^export async function /m).slice(1).map((action) => [action.match(/^\w+/)![0], action] as const),
);

it.each(ACTIONS)("%s dimulai dengan requireAuth()", (_name, code) => {
  expect(code).toMatch(/^\w+\([\s\S]*?\): Promise<\w+> \{\s+(const user = )?await requireAuth\(\);/);
});
```

- [ ] **Step 2: Pastikan tes gagal**

Run: `npx vitest run src/lib/session-token src/lib/auth.db src/proxy src/app/actions`
Expected: FAIL di tiga file pertama. Ke-18 tes di `actions.test.ts` langsung lulus, karena semua action memang sudah memanggil `requireAuth()`. Buktikan tes itu bekerja: hapus sementara satu pemanggilannya di `actions/presets.ts`, pastikan tepat satu tes gagal, lalu kembalikan.

- [ ] **Step 3: Ubah `session-token.ts`**

Isi token: `v2.<userId>.<kedaluwarsa ms>.<tanda tangan>`, dengan tanda tangan atas `v2.<userId>.<kedaluwarsa ms>`. Id user harus bilangan bulat positif. `as UserId` hanya dipakai di sini, setelah tanda tangan terbukti sah.

- [ ] **Step 4: Ubah `auth.ts`, `proxy.ts`, dan `actions/auth.ts`**

- `getCurrentUser()` mencari user dengan id dari cookie dan mengembalikan `null` kalau tidak ada. `isDemo` bernilai `demoExpiresAt !== null`. `getOwnerId` tidak dipakai lagi di file ini.
- `requireAuth()` mengarahkan ke `/login?sesi=habis`.
- `proxy()` meneruskan semua POST lebih dulu. Halaman `/login` hanya dialihkan ke `/` kalau `sesi` bukan `habis`.
- `login()` sementara memanggil `startSession(await getOwnerId(db))`. Diganti di Task 3.

- [ ] **Step 5: Pastikan semua lulus**

Run: `npx vitest run src/lib/session-token src/lib/auth.db src/proxy src/app/actions` dan `npx tsc --noEmit`
Expected: PASS. Satu-satunya error `tsc` ada di `scripts/screenshots.ts`, yang diperbaiki di Task 3.

---

### Task 3: Pemeriksaan login dan form dua kolom

**Files:**
- Create: `src/lib/login.ts`
- Modify: `src/lib/login-rate-limiter.ts`, `src/lib/validation/login.ts`, `src/app/actions/auth.ts`, `src/app/login/login-form.tsx`, `src/app/login/page.tsx`, `scripts/screenshots.ts`
- Test: `src/lib/login.db.test.ts` (baru), `src/lib/login-rate-limiter.test.ts`, `src/lib/validation/login.test.ts`

**Interfaces:**
- Consumes: `DEMO_LOGIN` dari Task 1, `startSession(userId)` dari Task 2, `readForm` dan `FormState` dari `@/lib/form-state`, `verifyPassword(password, stored)`.
- Produces:
  - `LoginRateLimiter`: `attempt(userId: UserId, now?: number): { blocked: boolean; retryAfterMs: number }` dan `reset(userId: UserId): void`. `check` dan `recordFailure` dihapus.
  - `checkLogin(input: { username: string; password: string }, limiter: LoginRateLimiter): Promise<{ ok: true; userId: UserId } | { ok: false; error: string }>`
  - `LoginSchema` dari `@/lib/validation/login`.
  - `login(prev: FormState, formData: FormData): Promise<FormState>`

`checkLogin` tidak ditaruh di `src/lib/services`, karena fungsi di folder itu wajib menerima `userId` lebih dulu, sedangkan saat login user-nya belum diketahui.

- [ ] **Step 1: Tulis tes yang gagal**

`login-rate-limiter.test.ts`: ketiga tes lama ditulis ulang memakai `attempt`. Percobaan ke-6 dalam 15 menit ditolak dengan `retryAfterMs` sampai percobaan pertama berumur 15 menit, dan percobaan yang ditolak tidak memperpanjang kuncinya. Tambah satu tes: user 1 yang terkunci tidak memengaruhi user 2.

`login.test.ts`: `LoginSchema` mengubah `" Surya "` menjadi `"Surya"`, tidak mengubah spasi di password, dan memberi pesan "Username wajib diisi." serta "Password wajib diisi." untuk kolom kosong.

`login.db.test.ts`, dengan `verifyPassword` dibungkus `vi.fn(original.verifyPassword)` untuk menghitung pemanggilannya, serta user `surya` dan `teman` yang punya password (`hashPassword(PASSWORD, { N: 2 ** 10 })` supaya cepat):

```ts
const WRONG = { ok: false, error: "Username atau password salah." };
const BLOCKED = { ok: false, error: "Terlalu banyak percobaan gagal. Coba lagi dalam 15 menit." };
const masuk = (username: string, password: string) => checkLogin({ username, password }, limiter);

it("username dan password yang benar mengembalikan id user", async () => {
  expect(await masuk("surya", PASSWORD)).toEqual({ ok: true, userId: surya });
  expect(await masuk("SURYA", PASSWORD)).toEqual({ ok: true, userId: surya });
});
it("username dan password yang salah mendapat pesan yang sama", async () => {
  expect(await masuk("surya", "salah")).toEqual(WRONG);
  expect(await masuk("tidak-ada", PASSWORD)).toEqual(WRONG);
});
it("username yang tidak ada dan user tanpa password ditolak tanpa menghitung hash", async () => {
  // "demo-a" punya demoExpiresAt, "baru" belum punya password.
  for (const username of ["tidak-ada", "demo-a", "baru"]) expect(await masuk(username, "")).toEqual(WRONG);
  expect(verifyPassword).not.toHaveBeenCalled();
});
it("dari 20 percobaan serentak hanya 5 yang memeriksa password", async () => {
  const names = Array.from({ length: 20 }, (_, i) => (i % 2 ? "surya" : "SURYA"));
  await Promise.all(names.map((name) => masuk(name, "salah")));
  expect(verifyPassword).toHaveBeenCalledTimes(5);
  expect(await masuk("surya", PASSWORD)).toEqual(BLOCKED);
});
it("user yang terkunci tidak mengunci user lain", async () => {
  for (let i = 0; i < 5; i++) await masuk("surya", "salah");
  expect((await masuk("teman", PASSWORD)).ok).toBe(true);
});
it("login yang berhasil menghapus hitungan gagal", async () => {
  for (let putaran = 0; putaran < 2; putaran++) {
    for (let i = 0; i < 4; i++) await masuk("surya", "salah");
    expect((await masuk("surya", PASSWORD)).ok).toBe(true);
  }
});
```

- [ ] **Step 2: Pastikan tes gagal**

Run: `npx vitest run src/lib/login src/lib/validation/login`
Expected: FAIL, karena `attempt`, `LoginSchema`, dan `checkLogin` belum ada.

- [ ] **Step 3: Tulis limiter dan `checkLogin`**

`attempt()` memeriksa dan mencatat dalam satu langkah tanpa `await` di antaranya, sehingga permintaan serentak tidak bisa menyelinap. Urutan di `checkLogin`: cari user, tolak kalau tidak ada atau tidak punya password, `attempt`, `verifyPassword`, lalu `reset` kalau benar.

- [ ] **Step 4: Ubah Server Action dan form**

- `login()` memakai `readForm`, `LoginSchema`, dan `checkLogin`, lalu `startSession(result.userId)` dan `redirect("/", RedirectType.replace)`. Dengan `replace`, tombol Kembali tidak membuka halaman login lagi. Yang dikembalikan di `values` hanya username, tidak pernah password.
- Limiter disimpan di `globalThis` dengan nama baru, `loginAttempts`. Nama lama masih berisi objek versi lama di `next dev` yang sedang berjalan.
- Form: kolom Username (`autoComplete="username"`, `autoCapitalize="none"`, `spellCheck={false}`, `autoFocus`, terisi kembali dari `state.values`), lalu kolom Password (`autoComplete="current-password"`). Pesan umum memakai `role="alert"`, dan pesan per kolom memakai pola `form-field.tsx` yang sudah ada.
- Deskripsi kartu: "Masukkan username dan password." Kalimat "Masuk, atau coba demonya." baru dipakai di 9d.
- `AUTH_PASSWORD_HASH` tidak dibaca lagi.

- [ ] **Step 5: Ubah `scripts/screenshots.ts`**

Skrip login lewat form dengan `DEMO_LOGIN`, bukan lagi dengan cookie buatan sendiri, dan berhenti dengan pesan jelas kalau tidak sampai di `/`. `SESSION_SECRET` tidak dibutuhkan lagi. Keuntungan lain: kalau server ternyata memakai database asli, login gagal dan data asli tidak ikut terpotret. Skripnya dijalankan di Task 5.

- [ ] **Step 6: Pastikan semua lulus**

Run: `npx vitest run src/lib/login src/lib/validation/login` dan `npx tsc --noEmit`
Expected: PASS tanpa error.

---

### Task 4: Tidak ada sisa data setelah ganti user

**Files:**
- Create: `src/components/root-document.tsx`, `src/app/(login)/layout.tsx`
- Move: `src/app/login/` ke `src/app/(login)/login/` (alamatnya tetap `/login`)
- Modify: `src/app/(app)/layout.tsx`, `src/app/(app)/catat/page.tsx`
- Delete: `src/app/layout.tsx`

**Interfaces:**
- Produces: `RootDocument({ children }: { children: React.ReactNode })`, `metadata`, dan `viewport` dari `@/components/root-document`.

- [ ] **Step 1: Pindahkan isi root layout ke `RootDocument`**

Font, `globals.css`, `<html lang="id">`, `<body>`, `metadata`, dan `viewport` dipindahkan tanpa diubah.

- [ ] **Step 2: Jadikan kedua layout grup sebagai root layout**

`(app)/layout.tsx` dan `(login)/layout.tsx` masing-masing membungkus isinya dengan `RootDocument` dan mengekspor ulang `metadata` serta `viewport`. Tambahkan komentar di `(login)/layout.tsx` yang menjelaskan alasannya: berpindah antar root layout membuat Next.js memuat ulang halaman, sehingga data dan isian user sebelumnya hilang dari browser. Tanpa komentar itu, pemisahan ini terlihat seperti duplikasi yang boleh digabung.

- [ ] **Step 3: Beri `key={user.id}` pada `<CatatForms>`**

- [ ] **Step 4: Pastikan build lulus dan halamannya sama**

Run: `npm run build`
Expected: berhasil, daftar rutenya sama seperti sebelumnya. HTML `/login` dan `/` tetap memuat `<html lang="id">`, judul "Masuk · MyMoney" dan "Dasbor · MyMoney", serta `theme-color` `#ffffff`.

---

### Task 5: Pembuktian dan penutup

**Files:**
- Modify: `.env.example`, `README.md`, `CLAUDE.md`, `docs/MULTI-USER.md`

- [ ] **Step 1: Jalankan skrip screenshot**

Run: `npm run screenshots` terhadap server demo di MySQL sementara.
Expected: empat file dibuat dan isinya halaman aplikasi. Kembalikan `docs/screenshots/` dengan `git restore`, karena screenshot baru diambil di 9e.

- [ ] **Step 2: Rusak penjaganya satu per satu**

| Yang diubah sementara | Tes yang harus gagal |
| --- | --- |
| `attempt` dipindah ke setelah `verifyPassword` | 20 percobaan serentak |
| Limiter memakai satu hitungan untuk semua user | user yang terkunci tidak mengunci user lain |
| Pemeriksaan user tanpa password dihapus | ditolak tanpa menghitung hash |
| `requireAuth()` memakai id pemilik, bukan id dari cookie | bukan user pertama |
| `proxy()` tidak meneruskan POST | Server Action (POST) |

Expected: setiap perubahan membuat tes yang disebut gagal. Kembalikan setelah masing-masing.

- [ ] **Step 3: Coba di browser seukuran HP (390 px) dengan dua user**

Build produksi, database demo di MySQL sementara, user kedua dengan akun dan preset bernama "RAHASIA".

| Alur | Hasil yang diharapkan |
| --- | --- |
| Login salah, lalu benar dengan huruf besar dan spasi di akhir | pesan salah, username tetap terisi, password kosong, lalu Dasbor |
| 20 percobaan salah serentak ke server, lalu password benar | terkunci dengan pesan 15 menit |
| Isi Catat sebagai user kedua, Keluar, login sebagai pemilik, buka Catat, lalu Kembali dua kali | "RAHASIA" dan nominal tadi tidak ada di DOM |
| Sama, tetapi cookie hilang tanpa menekan Keluar | sama |
| User berganti lewat tab lain, lalu Riwayat dan kembali ke Catat | form kosong dengan preset pemilik |
| Tekan Simpan dan Keluar setelah cookie hilang | halaman login, tanpa halaman error |
| Buka Dasbor dengan cookie milik user yang sudah dihapus | `/login?sesi=habis`, tanpa pengalihan berulang |
| Login dari `/login?sesi=habis`, lalu Kembali, lalu buka Catat | tetap login |
| Cookie versi lama (`v1`) | halaman login |

Expected: semua sesuai, tanpa error di konsol browser dan log server.

- [ ] **Step 4: Perbarui dokumen**

- `.env.example`: hapus `AUTH_PASSWORD_HASH`. Komentarnya menjadi: username dan password disimpan di database lewat `npm run auth:setup`, dan perintah itu juga membuat `SESSION_SECRET`.
- `README.md`, hanya cara menjalankan: `auth:setup` dipindah ke setelah `db:migrate` dan `db:seed`, login database demo ditulis, dan baris di tabel perintah disesuaikan. Bagian fitur dan `docs/PRD.md` diperbarui di 9e sesuai desain.
- `CLAUDE.md`: keputusan "Login", perintah `auth:setup`, status 9c, dan paragraf Auth: `proxy.ts` meneruskan POST sehingga `requireAuth()` adalah satu-satunya penjaga Server Action, serta alasan dua root layout.
- `docs/MULTI-USER.md`: status, dan ketiga perbedaan di awal rencana ini.

- [ ] **Step 5: Pemeriksaan akhir**

Run: `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`, `npx drizzle-kit generate`, dan `grep -rn "AUTH_PASSWORD_HASH\|verifySessionToken" src scripts README.md CLAUDE.md .env.example`
Expected: semua lulus tanpa error, "No schema changes", dan `grep` tidak menemukan apa pun.

Hapus MySQL sementara dan salinan percobaan.

- [ ] **Step 6: Laporkan ke pemilik**

Isi laporan: apa yang berubah, konsep yang dipelajari (`useActionState` untuk form beberapa kolom, pembagian tugas `proxy.ts` dan `requireAuth()`, root layout, dan `key`), serta usulan pesan commit `feat: log in with username and password`.

Pemilik perlu melakukan ini sekali, karena password lama di `.env.local` tidak dipakai lagi:

1. `npm run db:up` dan `npm run db:migrate`.
2. `npm run auth:setup`, lalu isi username dan password baru (minimal 12 karakter).
3. Hapus baris `AUTH_PASSWORD_HASH` dari `.env.local`.
4. Login ulang.

## Untuk 9d

- `createSessionToken` dan `startSession` perlu menerima masa berlaku 12 jam untuk demo.
- `getCurrentUser()` perlu menolak demo yang sudah lewat waktunya tetapi belum terhapus.
- Alamat yang tidak ada menampilkan halaman 404 bawaan Next.js berbahasa Inggris, seperti sekarang, tetapi tanpa font aplikasi karena tidak ada lagi root layout tunggal. Halaman 404 berbahasa Indonesia bisa dibuat sekalian di 9d.
