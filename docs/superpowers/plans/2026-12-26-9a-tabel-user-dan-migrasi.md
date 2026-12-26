# Rencana pengerjaan 9a: tabel user dan migrasi

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap akun, pos, transaksi, dan preset menjadi milik satu user, tanpa mengubah data lama dan tanpa mengubah tampilan.

**Architecture:** Migrasi `0002` membuat tabel `users` yang berisi pemilik. Migrasi `0003` menambah `user_id` ke empat tabel, mengisi data lama, lalu memasang foreign key gabungan supaya database menolak rujukan ke data user lain. `requireAuth()` mengembalikan user yang login, dan tujuh fungsi service yang menambah data menerima id user itu sebagai parameter pertama.

**Tech Stack:** Next.js 16.5.3, TypeScript strict, Drizzle ORM 0.45.4, drizzle-kit 0.31.11, MySQL 8.4, Vitest 5.

**Spec:** `docs/MULTI-USER.md`, bagian "Skema data", "Penjaga isolasi data", dan "9a".

## Global Constraints

- Tidak ada library baru, perubahan tampilan, atau perubahan login.
- Komentar kode dan nama tes dalam bahasa Indonesia.
- Skema hanya diubah lewat `src/db/schema.ts`, lalu `npx drizzle-kit generate`. File migrasi hasilnya hanya disunting untuk mengisi data. Migrasi `0000` dan `0001` tidak diubah.
- Migrasi MySQL tidak bisa dibatalkan di tengah jalan. Kalau gagal, pulihkan dari backup, jangan langsung diulang.
- `UserId` hanya didapat dari database. Tidak ada `as UserId` di 9a.
- 9a hanya **mengisi** `user_id`. Menyaring query per user adalah tugas 9b, jadi jangan ditambahkan di sini.
- Database `mymoney` tidak disentuh sebelum Task 3.
- Jangan commit atau push. Perubahan dibiarkan di branch `feature/demo` untuk direview dan di-commit oleh pemilik.

## Review Focus

1. Database lama berisi transfer dengan biaya admin, penyesuaian, akun yang diarsipkan, dan pos tanpa slug: semua baris dan `updated_at`-nya tetap sama. (Task 2, "data lama utuh")
2. Transfer lama tanpa biaya admin diberi biaya lewat halaman Ubah: biayanya milik user yang sama. (Task 2, "tujuh fungsi penambah data")
3. Instalasi baru dengan database kosong: migrasi dan seed langsung berhasil, dan seed kedua tidak menggandakan data. (Task 1, "instalasi baru", dan Task 3 Step 5)
4. User demo yang id-nya lebih kecil daripada pemilik: tidak pernah dianggap pemilik. (Task 1, "memilih user tetap")
5. Tabel `users` kosong: pesan error menyebut penyebabnya, bukan `Cannot read properties of undefined`. (Task 1, "error yang jelas")

---

### Task 1: Tabel `users` dan user yang login

**Files:**
- Modify: `src/db/schema.ts`, `src/lib/auth.ts`, `src/test/db.ts`
- Create: `src/db/owner.ts`, `drizzle/0002_users.sql`
- Test: `src/db/owner.db.test.ts`, `src/db/migrations.db.test.ts`

**Interfaces:**
- Consumes: tidak ada.
- Produces:
  - `users` dan `type UserId = number & { readonly __brand: "UserId" }` dari `@/db/schema`
  - `getOwnerId(client: Pick<typeof db, "select">): Promise<UserId>` dari `@/db/owner`
  - `type CurrentUser = { id: UserId; isDemo: boolean }` dan `requireAuth(): Promise<CurrentUser>` dari `@/lib/auth`
  - `createTestUser(username: string): Promise<UserId>` dan `resetDb(): Promise<UserId>` dari `@/test/db`

- [x] **Step 1: Tulis `src/db/owner.db.test.ts`**

`beforeEach` memanggil `resetDb()`. `BESOK` adalah `new Date(Date.now() + 86_400_000)`.

```ts
describe("getOwnerId", () => {
  it("memilih user tetap, bukan user demo, walaupun id demo lebih kecil", async () => {
    await db.delete(users);
    await db.insert(users).values({ username: "demo-a", demoExpiresAt: BESOK });
    const owner = await createTestUser("pemilik");
    expect(await getOwnerId(db)).toBe(owner);
  });

  it("error yang jelas kalau belum ada user tetap", async () => {
    await db.delete(users);
    await expect(getOwnerId(db)).rejects.toThrow("User pemilik tidak ditemukan di tabel users.");
  });
});

it("user demo tidak boleh punya password", async () => {
  await expect(
    db.insert(users).values({ username: "demo-a", demoExpiresAt: BESOK, passwordHash: "x" }),
  ).rejects.toMatchObject({ cause: { code: "ER_CHECK_CONSTRAINT_VIOLATED" } });
});

it("angka biasa bukan UserId (diperiksa TypeScript)", () => {
  // @ts-expect-error id dari URL atau form tidak boleh dipakai sebagai UserId
  const dariUrl: UserId = 1;
  expect(dariUrl).toBe(1);
});
```

- [x] **Step 2: Tulis `src/db/migrations.db.test.ts`**

Tes ini menjalankan file SQL langsung lewat koneksi `mysql2` ke database sendiri, `${TEST_DATABASE_NAME}_migrasi`. Database itu dibuat ulang di `beforeEach` dan dihapus di `afterAll`. `mymoney_test` tidak bisa dipakai karena skemanya sudah versi terbaru.

```ts
const TAGS: string[] = JSON.parse(readFileSync("drizzle/meta/_journal.json", "utf8")).entries.map(
  (e: { tag: string }) => e.tag,
);

async function apply(tags: string[]) {
  for (const tag of tags) {
    const statements = readFileSync(`drizzle/${tag}.sql`, "utf8").split("--> statement-breakpoint");
    for (const statement of statements) await conn.query(statement);
  }
}
const rows = async (query: string) => (await conn.query<RowDataPacket[]>(query))[0];

it("instalasi baru: berisi satu user, yaitu pemilik tanpa password", async () => {
  await apply(TAGS);
  expect(await rows("SELECT username, password_hash, demo_expires_at FROM users")).toEqual([
    { username: "pemilik", password_hash: null, demo_expires_at: null },
  ]);
});
```

- [x] **Step 3: Pastikan kedua tes gagal**

Run: `npx vitest run --project db src/db`
Expected: FAIL, karena `./owner` belum ada dan tabel `users` belum dibuat.

- [x] **Step 4: Tambahkan `UserId` dan tabel `users` ke `src/db/schema.ts`, sebelum `accounts`**

| Properti | Kolom | Definisi |
| --- | --- | --- |
| `id` | `id` | `int` autoincrement, primary key, `.$type<UserId>()` |
| `username` | `username` | `varchar(50)` NOT NULL, `uniqueIndex("users_username_unique")` |
| `passwordHash` | `password_hash` | `varchar(255)`, boleh NULL |
| `demoExpiresAt` | `demo_expires_at` | `timestamp`, boleh NULL. Terisi hanya untuk user demo |

CHECK `users_demo_no_password`: `demo_expires_at IS NULL OR password_hash IS NULL`.

- [x] **Step 5: Buat migrasi `0002`**

Run: `npx drizzle-kit generate --name users` (lewat `npx` supaya nama filenya bisa ditentukan)
Expected: file baru `drizzle/0002_users.sql` yang hanya berisi satu `CREATE TABLE`.

Tambahkan di akhir file:

```sql
--> statement-breakpoint
INSERT INTO `users` (`username`) VALUES ('pemilik');
```

- [x] **Step 6: Tulis fungsinya**

- `src/db/owner.ts`, `getOwnerId`: user dengan `demo_expires_at IS NULL` dan id terkecil. Tanpa hasil, lempar `new Error("User pemilik tidak ditemukan di tabel users.")`. `db` dari `./index` diimpor sebagai tipe saja (`import type`), dan file ini tidak memakai `server-only`, karena seed dan `scripts/demo-db.ts` juga memakainya.
- `src/lib/auth.ts`, `requireAuth`: setelah pemeriksaan cookie yang sekarang, kembalikan `{ id: await getOwnerId(db), isDemo: false }`. Beri komentar bahwa mulai 9c user diambil dari sesi. `isAuthenticated()` tidak berubah.
- `src/test/db.ts`: `resetDb()` juga mengosongkan `users`, lalu mengembalikan `createTestUser("pemilik")`.

- [x] **Step 7: Pastikan semua lulus**

Run: `npx vitest run --project db src/db`
Expected: PASS, 5 tes (4 di `owner`, 1 di `migrations`).

Run: `npx tsc --noEmit`, `npm run lint`, dan `npm test`
Expected: tanpa error, 132 tes lulus.

---

### Task 2: `user_id` di semua data

**Files:**
- Modify: `src/db/schema.ts`, `src/db/seed.ts`, `scripts/demo-db.ts`
- Modify: `src/lib/services/accounts.ts`, `categories.ts`, `presets.ts`, `transactions.ts`
- Modify: `src/app/actions/accounts.ts`, `categories.ts`, `presets.ts`, `transactions.ts`
- Create: `drizzle/0003_user_id.sql`
- Test: `src/db/migrations.db.test.ts`, `src/db/ownership.db.test.ts` (baru), dan enam `src/lib/services/*.db.test.ts`

**Interfaces:**
- Consumes: semua yang dihasilkan Task 1.
- Produces (parameter lain dan nilai kembaliannya tetap):

```ts
createAccount(userId: UserId, input: AccountInput)
createCategory(userId: UserId, input: CategoryCreateInput)
createPreset(userId: UserId, input: PresetInput)
createIncomeExpense(userId: UserId, input: IncomeExpenseInput, options: Options)
createTransfer(userId: UserId, input: TransferInput, options: Options)
updateTransfer(userId: UserId, id: number, input: TransferInput, options: Options)
createAdjustment(userId: UserId, accountId: number, input: AdjustmentInput, options: Options)
```

- [x] **Step 1: Tambahkan tes data lama ke `migrations.db.test.ts`**

Data lama diisi dengan SQL biasa di skema `0000` dan `0001`:

- akun: satu bank, satu paylater bersaldo awal negatif yang diarsipkan
- pos: satu pemasukan, satu pengeluaran, dan Biaya admin dengan slug `admin_fee`
- satu preset
- transaksi: pemasukan, transfer, biaya admin dengan `parent_id` ke transfer itu, dan penyesuaian negatif, semuanya dengan `updated_at` di masa lalu

```ts
it("data lama utuh dan menjadi milik pemilik", async () => {
  await apply(TAGS.slice(0, 2)); // skema sebelum ada user
  await isiDataLama();
  const tables = ["accounts", "categories", "presets", "transactions"];
  const before = await Promise.all(tables.map((t) => rows(`SELECT * FROM ${t} ORDER BY id`)));

  await apply(TAGS.slice(2));

  const [{ id: ownerId }] = await rows("SELECT id FROM users WHERE username = 'pemilik'");
  for (const [i, table] of tables.entries()) {
    expect(await rows(`SELECT * FROM ${table} ORDER BY id`)).toEqual(
      before[i].map((row) => ({ ...row, user_id: ownerId })),
    );
  }
});
```

- [x] **Step 2: Tulis `src/db/ownership.db.test.ts`**

`fill(userId)` membuat akun BNI dan DANA, pos Harian, dan satu transfer dari BNI ke DANA tanpa biaya admin, lalu mengembalikan `{ userId, bni, dana, harian, transfer }`. Di `beforeEach`: `owner = await fill(await resetDb())` dan `other = await fill(await createTestUser("lain"))`. Nama yang sama di kedua user sekaligus membuktikan bahwa nama hanya unik per user.

`describe("rujukan ke data user lain ditolak")` berisi dua tes, "transaksi" dan "preset". Setiap insert memakai `other.userId`, dengan satu id diganti milik `owner`. Insert yang sama tanpa penggantian harus berhasil.

| Tes | Insert | Id yang diganti, satu per satu |
| --- | --- | --- |
| transaksi | Pengeluaran | `accountId`, `categoryId`, `parentId` |
| transaksi | Transfer | `toAccountId` |
| preset | Preset | `accountId`, `categoryId` |

Expected setiap penggantian: `rejects.toMatchObject({ cause: { code: "ER_NO_REFERENCED_ROW_2" } })`.

Tes lain:

- "nama kembar di user yang sama ditolak": akun BNI kedua milik `owner` menghasilkan `ER_DUP_ENTRY`.
- "user yang masih punya data tidak bisa dihapus": menghapus baris `users` milik `owner` menghasilkan `ER_ROW_IS_REFERENCED_2`.

```ts
it("tujuh fungsi penambah data menyimpan atas nama user yang diberikan", async () => {
  const today = "2026-12-18";
  const { userId } = other;
  const tables = [accounts, categories, presets, transactions];
  const rowsOf = (id: UserId) => Promise.all(tables.map((t) => db.select().from(t).where(eq(t.userId, id))));
  const before = await rowsOf(owner.userId);
  await db.insert(categories).values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG });

  const transfer = { amount: 5_000, fromAccountId: other.bni, toAccountId: other.dana, date: today, note: null };
  const results = [
    await createAccount(userId, { name: "Mandiri", type: "bank", openingBalance: 0, openingDate: "2026-12-01" }),
    await createCategory(userId, { name: "Hobi", kind: "expense" }),
    await createPreset(userId, { name: "Tahu", accountId: other.bni, categoryId: other.harian, amount: null }),
    await createIncomeExpense(
      userId,
      { type: "expense", amount: 2_000, accountId: other.bni, categoryId: other.harian, date: today, note: null },
      { today },
    ),
    await createTransfer(userId, { ...transfer, fee: 1_000 }, { today }),
    // Transfer lama tanpa biaya admin, lalu diberi biaya lewat halaman Ubah.
    await updateTransfer(userId, other.transfer, { ...transfer, fee: 500 }, { today }),
    await createAdjustment(userId, other.dana, { actualAmount: 99_000, note: null }, { today }),
  ];

  expect(results.map((r) => r.ok)).toEqual(Array(7).fill(true));
  // Akun, pos, preset, transaksi.
  expect((await rowsOf(userId)).map((r) => r.length)).toEqual([3, 3, 1, 6]);
  expect(await rowsOf(owner.userId)).toEqual(before);
});
```

- [x] **Step 3: Pastikan tes baru gagal**

Run: `npx vitest run --project db src/db`
Expected: FAIL di "data lama utuh" dan di semua tes `ownership.db.test.ts`.

- [x] **Step 4: Ubah `src/db/schema.ts`**

Keempat tabel mendapat `userId: int("user_id").$type<UserId>().notNull().references(() => users.id)`. Aturan unik, index, dan foreign key ke akun, pos, dan transfer induk yang lama diganti dengan daftar ini. Semua CHECK tetap.

| Tabel | Unik | Foreign key gabungan | Index |
| --- | --- | --- | --- |
| `accounts` | `accounts_user_id_name_unique` (user_id, name)<br>`accounts_user_id_id_unique` (user_id, id) | | |
| `categories` | `categories_user_id_name_kind_unique` (user_id, name, kind)<br>`categories_user_id_slug_unique` (user_id, slug)<br>`categories_user_id_id_unique` (user_id, id) | | |
| `presets` | `presets_user_id_name_unique` (user_id, name) | `presets_category_fk`, `presets_account_fk` | |
| `transactions` | `transactions_user_id_id_unique` (user_id, id) | `transactions_account_fk`, `transactions_to_account_fk`, `transactions_category_fk`, `transactions_parent_fk` (ON DELETE CASCADE) | `transactions_user_date_idx` (user_id, date)<br>`transactions_user_account_date_idx` (user_id, account_id, date)<br>`transactions_user_to_account_idx`, `transactions_user_category_idx`, `transactions_user_parent_idx` (user_id, kolomnya) |

Setiap foreign key gabungan memasangkan `(user_id, <kolom>)` dengan `(user_id, id)` di tabel tujuan. Unik `(user_id, id)` wajib ada, karena MySQL 8.4 hanya menerima foreign key ke kolom yang unik.

- [x] **Step 5: Buat migrasi `0003`**

Run: `npx drizzle-kit generate --name user_id`

Sisipkan di `drizzle/0003_user_id.sql`, tepat setelah baris ``ALTER TABLE `transactions` ADD `user_id` int NOT NULL;--> statement-breakpoint``:

```sql
UPDATE `accounts` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `categories` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `presets` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik');--> statement-breakpoint
UPDATE `transactions` SET `user_id` = (SELECT `id` FROM `users` WHERE `username` = 'pemilik'), `updated_at` = `updated_at`;--> statement-breakpoint
```

`updated_at = updated_at` mencegah waktu ubah semua transaksi lama ikut berganti. Dua index lama di `presets` tertinggal karena MySQL tidak menghapusnya bersama foreign key. Biarkan saja, tidak berpengaruh.

- [x] **Step 6: Ubah tujuh fungsi service sesuai blok Interfaces**

Setiap `insert` di fungsi itu mengisi `userId`, termasuk kedua tempat yang menambah baris biaya admin. Validasi dan pesan error tidak berubah.

- [x] **Step 7: Ubah semua pemanggilnya**

- Tujuh Server Action yang memanggilnya: `const user = await requireAuth();`, lalu `user.id` sebagai argumen pertama. Action lain tidak berubah.
- `src/db/seed.ts` (di dalam transaction) dan `scripts/demo-db.ts` (setelah `migrate`): ambil `userId` dari `getOwnerId()`, lalu isi di setiap insert.
- Enam `src/lib/services/*.db.test.ts`: simpan hasil `resetDb()` sebagai `userId` di `beforeEach`, lalu pakai di setiap insert dan panggilan ketujuh fungsi. Assertion yang sudah ada tidak diubah.

Run: `npx tsc --noEmit`
Expected: tanpa error. Setiap tempat yang terlewat muncul di sini.

- [x] **Step 8: Pastikan semua lulus**

Run: `npm run lint` dan `npm test`
Expected: tanpa error, 138 tes lulus (6 tes baru di Task 2).

---

### Task 3: Migrasi database development dan penutup

**Files:**
- Modify: `CLAUDE.md`, `docs/MULTI-USER.md` (baris Status)

**Interfaces:**
- Consumes: migrasi `0002` dan `0003`.
- Produces: tidak ada kode baru.

Perintah di bawah memakai Git Bash. File sementara disimpan di luar repo.

- [x] **Step 1: Backup `mymoney` dan buat salinannya**

```bash
B="$HOME/mymoney-sebelum-9a.sql"
docker exec mymoney-mysql mysqldump -uroot --single-transaction mymoney > "$B"; tail -1 "$B"
docker exec mymoney-mysql mysql -uroot -e "CREATE DATABASE mymoney_cek"
docker exec -i mymoney-mysql mysql -uroot mymoney_cek < "$B"
```

Expected: baris terakhir backup berbunyi `-- Dump completed on ...`. File ini berisi data keuangan, jadi jangan dipindahkan ke dalam repo.

- [x] **Step 2: Simpan query pembanding sebagai `cek.sql`**

```sql
SELECT 'akun', COUNT(*) FROM accounts UNION ALL SELECT 'pos', COUNT(*) FROM categories
  UNION ALL SELECT 'preset', COUNT(*) FROM presets UNION ALL SELECT 'transaksi', COUNT(*) FROM transactions;
SELECT a.id, a.name, a.opening_balance
  + COALESCE((SELECT SUM(IF(t.type IN ('income', 'adjustment'), t.amount, -t.amount)) FROM transactions t WHERE t.account_id = a.id), 0)
  + COALESCE((SELECT SUM(t.amount) FROM transactions t WHERE t.to_account_id = a.id), 0) AS saldo
FROM accounts a ORDER BY a.id;
SELECT id, date, type, amount, account_id, to_account_id, category_id, parent_id, note, created_at, updated_at
FROM transactions ORDER BY id;
```

- [x] **Step 3: Uji migrasi di salinan**

```bash
M="docker exec -i mymoney-mysql mysql -uroot -N"
$M mymoney_cek < cek.sql > sebelum.txt
DATABASE_URL=mysql://root@127.0.0.1:3306/mymoney_cek npm run db:migrate
$M mymoney_cek < cek.sql > sesudah.txt
cmp sebelum.txt sesudah.txt && echo SAMA
```

Expected: `SAMA`. Kalau tidak, berhenti di sini. Database `mymoney` belum tersentuh.

- [x] **Step 4: Migrasikan `mymoney`**

```bash
npm run db:migrate
$M mymoney < cek.sql | cmp - sebelum.txt && echo SAMA
```

Expected: `SAMA`.

- [x] **Step 5: Uji instalasi baru dan seed berulang**

Hapus `mymoney_cek`, buat lagi dalam keadaan kosong, lalu dengan `DATABASE_URL` ke database itu jalankan `npm run db:migrate` sekali dan `npm run db:seed` dua kali.
Expected: 1 user, 10 akun, 8 pos, 2 preset. Setelah itu hapus `mymoney_cek`.

Jangan menjalankan seed di `mymoney`. Akun bawaan yang sudah dihapus atau diganti namanya akan muncul lagi.

- [x] **Step 6: Buat ulang database demo**

Run: `npm run db:demo`
Expected: `mymoney_demo` berisi 1 user, 7 akun, 8 pos, 4 preset, dan 27 transaksi.

- [x] **Step 7: Coba di browser memakai database demo**

Run: `npm run build`, lalu `DATABASE_URL=mysql://root@127.0.0.1:3306/mymoney_demo npx next start -p 3100`

Di lebar 390 px, dengan cookie sesi seperti di `scripts/screenshots.ts`: tambah akun, tambah pos, tambah preset, catat pengeluaran, catat transfer dengan biaya admin, beri biaya admin pada transfer "Tarik tunai" lewat Ubah, lalu sesuaikan saldo satu akun.
Expected: ketujuhnya tersimpan dan tampil, saldo di Dasbor benar, dan tidak ada error di log server.

- [x] **Step 8: Perbarui dokumen**

- `docs/MULTI-USER.md`: baris Status ditambah "Selesai: 9a."
- `CLAUDE.md`: hapus `multi-user` dari "Di luar lingkup versi 1". Di paragraf Auth, tambahkan bahwa `requireAuth()` mengembalikan user yang login, dan fungsi service yang menambah data menerima `user.id` sebagai parameter pertama. Setelah rencana versi 1, tambahkan:

```md
## Rencana tahap 9: multi-user dan mode demo

Desain lengkap ada di `docs/MULTI-USER.md`.

- 9a. Tabel `users` dan `user_id` di semua data, beserta migrasi data lama. (selesai)
- 9b. Semua query disaring per user, dengan tes isolasi.
- 9c. Login dengan username dan password dari database.
- 9d. Mode demo: tombol "Coba demo", data contoh, dan pembersihan otomatis setelah 12 jam.
- 9e. Dokumentasi dan pembaruan server, lalu dibuka untuk umum.
```

- [x] **Step 9: Pemeriksaan akhir**

Run: `npm run lint`, `npm test`, dan `npm run build`
Expected: tanpa error, 138 tes lulus.

Laporkan ke pemilik: file yang berubah, letak backup, dan usulan pesan commit `feat: add users table and user ownership for all data (9a)`.
