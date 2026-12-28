# Rencana pengerjaan 9b: saring semua query per user

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Setiap fungsi service hanya membaca dan mengubah data milik user yang login, dan ada tes yang gagal kalau satu penyaring saja terlewat.

**Architecture:** Ke-34 fungsi service menerima `userId` sebagai parameter pertama dan menyaring dengannya di dalam SQL. Halaman, Server Action, dan ekspor CSV meneruskan `user.id` dari sesi. Satu file tes isolasi memanggil semua fungsi itu sebagai satu user, sementara database juga berisi data user lain, dan memeriksa setiap query yang dikirim.

**Tech Stack:** Next.js 16.5.3, React 19.3.1 (`cache`), TypeScript strict, Drizzle ORM 0.45.4, MySQL 8.4, Vitest 5.

**Spec:** `docs/MULTI-USER.md`, bagian "Penjaga isolasi data" dan "9b".

**Sudah dicoba di salinan kode, bukan di proyek:**

- Pada kode sekarang, 35 dari 36 tes isolasi gagal. Setelah semua query disaring, semuanya lulus.
- 49 penyaring dihapus satu per satu. Setiap penghapusan membuat tes gagal.
- Dengan 1.200 user demo dan 33.927 transaksi di tabel yang sama, setiap query memakai index yang diawali `user_id`. Jadi skema tidak perlu diubah dan tidak ada migrasi baru.

## Global Constraints

- Tidak ada library baru, perubahan skema, perubahan tampilan, atau perubahan login.
- `userId: UserId` menjadi parameter pertama. Parameter lain, urutannya, dan nilai kembaliannya tetap, kecuali `deleteAccount` dan `deleteCategory` (Task 1 Step 6).
- Penyaringan dilakukan di SQL, bukan dengan membandingkan pemilik setelah data diambil. Penyaringnya selalu ditulis `eq(<tabel>.userId, userId)`.
- Tanpa pengecualian: setiap SELECT, UPDATE, dan DELETE ke `accounts`, `categories`, `presets`, dan `transactions` disaring, termasuk yang id-nya sudah diperiksa query sebelumnya. Tabel yang di-join tidak perlu disaring lagi, karena foreign key gabungan dari 9a menjamin pemiliknya sama.
- Id milik user lain diperlakukan sama persis dengan id yang tidak ada. Tidak ada pesan baru seperti "bukan milik Anda".
- `UserId` hanya berasal dari `requireAuth()`, `getCurrentUser()`, atau `getOwnerId()`. Tidak ada `as UserId`.
- Assertion di tes lama tidak diubah. Yang bertambah hanya argumen `userId`.
- Komentar kode dan nama tes dalam bahasa Indonesia.
- Database `mymoney` dan `mymoney_demo` di MySQL development tidak disentuh.
- Jangan commit atau push. Perubahan dibiarkan di branch `feature/demo` untuk direview dan di-commit oleh pemilik.

## Review Focus

1. Nomor di URL diganti ke data user lain: halaman 404, sama seperti nomor yang tidak ada. (Task 2, `getTransactionDetail`; Task 4 Step 6)
2. Form di tab lama yang masih memuat akun user lain dikirim: pesan di kolomnya, bukan halaman error. Sekarang database menolaknya dengan error yang tidak tertangani. (Task 3, `createIncomeExpense`; Task 4 Step 6)
3. Riwayat atau ekspor CSV difilter dengan akun user lain: kosong, tanpa menampilkan nama akun itu. (Task 2, `listTransactions`; Task 4 Step 6)
4. User yang belum punya data sama sekali, sementara user lain punya: setiap halaman tampil kosong tanpa error. (Task 2 Step 1; Task 4 Step 6)
5. Tabel berisi puluhan ribu transaksi user lain: query hanya membaca baris milik user itu, jadi mencatat transaksi tidak melambat. (Task 4 Step 5)

---

### Task 1: User yang login, tes isolasi, akun, dan pos

**Files:**
- Modify: `src/test/config.ts`, `src/test/db.ts`, `src/test/global-setup.ts`
- Modify: `src/lib/auth.ts`, `src/app/ekspor/transaksi/route.ts`
- Modify: `src/lib/services/accounts.ts`, `src/lib/services/categories.ts`
- Modify: `src/app/actions/accounts.ts`, `src/app/actions/categories.ts`
- Modify, di `src/app/(app)/`: `page.tsx`, `catat/page.tsx`, `riwayat/page.tsx`, `riwayat/[id]/ubah/page.tsx`, `pengaturan/akun/page.tsx`, `pengaturan/akun/[id]/page.tsx`, `pengaturan/pos/page.tsx`, `pengaturan/pos/[id]/page.tsx`, `pengaturan/preset/data.ts`
- Test: `src/lib/services/isolation.db.test.ts` (baru), `accounts.db.test.ts`, `categories.db.test.ts`

**Interfaces:**
- Consumes: `UserId`, `getOwnerId()`, `createTestUser()`, dan `resetDb()` dari 9a.
- Produces:
  - `getCurrentUser: () => Promise<CurrentUser | null>` dari `@/lib/auth`. `requireAuth(): Promise<CurrentUser>` tetap. `isAuthenticated()` dihapus.
  - `userId` sebagai parameter pertama di 12 fungsi: `listAccounts`, `getAccount`, `getAccountUsage`, `updateAccount`, `setAccountArchived`, `deleteAccount`, `listCategories`, `getCategory`, `getCategoryUsage`, `renameCategory`, `setCategoryArchived`, `deleteCategory`.
  - Di `isolation.db.test.ts`: `CALLS` dan `MODULES`, yang ditambah di Task 2 dan Task 3.

- [ ] **Step 1: Percepat `resetDb()`**

Tes isolasi menambah 36 pengosongan database, dan `TRUNCATE` lambat di MySQL development. Dengan `DELETE`, 27 tes akun, pos, preset, dan dasbor turun dari 21,5 menjadi 10,4 detik.

- `src/test/config.ts`: `TABLES` dipindahkan ke sini dari `db.ts`.
- `src/test/db.ts`: `resetDb()` memakai `DELETE FROM`, bukan `TRUNCATE TABLE`.
- `src/test/global-setup.ts`: setelah migrasi, jalankan `SET FOREIGN_KEY_CHECKS = 0` lalu `TRUNCATE` setiap tabel di `TABLES`. `DELETE` tidak mengembalikan `AUTO_INCREMENT`, jadi tanpa ini id akan terus naik sampai menyentuh `99_999`, id yang dipakai tes sebagai "tidak ada".

Run: `npx vitest run --project db`
Expected: PASS, 75 tes.

- [ ] **Step 2: Tulis `src/lib/services/isolation.db.test.ts`**

Database yang dipakai tetap asli. Yang ditambahkan hanya logger Drizzle, supaya setiap query bisa diperiksa:

```ts
const { queries } = vi.hoisted(() => ({ queries: [] as { sql: string; params: unknown[] }[] }));

vi.mock("@/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/db")>();
  const { drizzle } = await import("drizzle-orm/mysql2");
  const schema = await import("@/db/schema");
  const logger = { logQuery: (text: string, params: unknown[]) => void queries.push({ sql: text, params }) };
  return { ...original, db: drizzle({ client: original.pool, schema, mode: "default", logger }) };
});
```

`fill(userId)` membuat data yang sama untuk setiap user dan mengembalikan id-nya (`type Ids`). Saldo awal per 1 Des 2026, transaksi bertanggal 10 Des 2026, dan `sortOrder` berurutan dari 1.

| Kunci | Isi |
| --- | --- |
| `bni`, `dana`, `emptyAccount` | Bank BNI bersaldo awal 100.000, e-wallet DANA, dan akun tunai "Kosong" yang tidak dipakai |
| `harian`, `emptyCategory` | Pos pengeluaran Harian dan "Kosong". Pos Biaya admin dengan slug `admin_fee` juga dibuat |
| `tahu`, `bensin` | Dua preset yang memakai BNI dan Harian |
| `expense`, `transfer` | Pengeluaran 25.000 dari BNI di Harian, dan transfer 50.000 dari BNI ke DANA dengan biaya admin 1.000 |

`MISSING: Ids` berisi sembilan id berbeda yang tidak ada, `99_001` sampai `99_009`. `rowsOf(userId)` mengambil semua baris milik satu user dari keempat tabel.

Setiap fungsi service didaftarkan di `CALLS` dan selalu dipanggil sebagai `me`. Yang berganti adalah id di `x`: milik sendiri, milik user lain, atau tidak ada.

```ts
let me: UserId;
let mine: Ids;
const account = { name: "Baru", type: "bank", openingBalance: 0, openingDate: "2026-12-01" } as const;

const CALLS: Record<string, ((x: Ids) => PromiseLike<unknown>)[]> = {
  listAccounts: [() => listAccounts(me)],
  getAccount: [(x) => getAccount(me, x.bni)],
  getAccountUsage: [(x) => getAccountUsage(me, x.bni)],
  createAccount: [() => createAccount(me, account)],
  updateAccount: [(x) => updateAccount(me, x.bni, account)],
  setAccountArchived: [(x) => setAccountArchived(me, x.bni, true)],
  deleteAccount: [(x) => deleteAccount(me, x.emptyAccount)],

  listCategories: [() => listCategories(me)],
  getCategory: [(x) => getCategory(me, x.harian)],
  getCategoryUsage: [(x) => getCategoryUsage(me, x.harian)],
  createCategory: [() => createCategory(me, { name: "Baru", kind: "expense" })],
  renameCategory: [(x) => renameCategory(me, x.harian, { name: "Baru" })],
  setCategoryArchived: [(x) => setCategoryArchived(me, x.harian, true)],
  deleteCategory: [(x) => deleteCategory(me, x.emptyCategory)],
};

// Id user dibuat jauh dari id lain, supaya tidak tertukar dengan id akun atau
// transaksi saat isi query diperiksa.
beforeAll(() => db.execute(sql`ALTER TABLE users AUTO_INCREMENT = 7001`));

beforeEach(async () => {
  await resetDb();
  me = await createTestUser("saya");
  mine = await fill(me);
});

const MODULES = import.meta.glob<Record<string, unknown>>(["./accounts.ts", "./categories.ts"], { eager: true });

it("setiap fungsi service punya panggilan di tes ini", () => {
  const names = Object.values(MODULES).flatMap((m) => Object.keys(m).filter((name) => typeof m[name] === "function"));
  expect(Object.keys(CALLS).sort()).toEqual([...new Set(names)].sort());
});

it("hasil fungsi baca sama dengan atau tanpa data user lain", async () => {
  const readAll = async () => {
    const results: Record<string, unknown> = {};
    for (const [name, calls] of Object.entries(CALLS)) {
      if (/^(get|list)/.test(name)) results[name] = await Promise.all(calls.map((call) => call(mine)));
    }
    return results;
  };
  const before = await readAll();
  await fill(await createTestUser("lain"));
  expect(await readAll()).toEqual(before);
});

it.each(Object.entries(CALLS))("%s hanya menyentuh data pemanggil", async (_name, calls) => {
  const other = await createTestUser("lain");
  const theirs = await fill(other);
  const before = await rowsOf(other);

  // Id milik user lain diperlakukan sama dengan id yang tidak ada.
  // Panggilan yang tidak memakai id dilewati.
  for (const call of calls.filter((c) => c.length > 0)) {
    expect(await call(theirs)).toEqual(await call(MISSING));
  }

  // Dengan id sendiri berhasil, dan setiap query-nya disaring dengan id pemanggil.
  for (const call of calls) {
    queries.length = 0;
    const result = await call(mine);
    expect(result).not.toBeNull();
    expect(result ?? {}).not.toMatchObject({ ok: false });

    const toUserData = queries.filter((q) => /`(accounts|categories|presets|transactions)`/.test(q.sql));
    const isFiltered = (q: (typeof queries)[number]) =>
      q.params.includes(me) && (q.sql.startsWith("insert") || q.sql.includes("`user_id` = ?"));
    expect(toUserData.length).toBeGreaterThan(0);
    expect(toUserData.filter((q) => !isFiltered(q)).map((q) => q.sql)).toEqual([]);
  }

  expect(await rowsOf(other)).toEqual(before);
});
```

- [ ] **Step 3: Tambahkan tes hapus ke `accounts.db.test.ts` dan `categories.db.test.ts`**

```ts
it("menolak akun yang tidak ada", async () => {
  expect(await deleteAccount(userId, 99_999)).toEqual({ ok: false, error: "Akun tidak ditemukan." });
});

it("menolak menghapus pos yang tidak ada", async () => {
  expect(await deleteCategory(userId, 99_999)).toEqual({ ok: false, error: "Pos tidak ditemukan." });
});
```

- [ ] **Step 4: Pastikan tes baru gagal**

Run: `npx vitest run --project db src/lib/services/isolation src/lib/services/accounts src/lib/services/categories`
Expected: 17 tes baru gagal. Dari tes baru, hanya "setiap fungsi service punya panggilan di tes ini" yang lulus.

- [ ] **Step 5: Ubah `src/lib/auth.ts`**

- `getCurrentUser`: isi `isAuthenticated()` dan pencarian pemilik digabung. Hasilnya `null` kalau cookie tidak sah, selain itu `{ id: await getOwnerId(db), isDemo: false }`. `await io()` tetap ada sebelum `verifySessionToken`. Seluruh fungsinya dibungkus `cache()` dari `react`.
- `requireAuth()`: memanggil `getCurrentUser()`, lalu `redirect("/login")` kalau hasilnya `null`.
- `src/app/ekspor/transaksi/route.ts`: memakai `getCurrentUser()` dan tetap menjawab 401 kalau hasilnya `null`.
- `src/app/(app)/pengaturan/preset/data.ts`: `presetFormOptions()` memanggil `requireAuth()` sendiri, jadi parameternya tidak berubah.

Jelaskan `cache()` di komentar: selama satu halaman dirender, user hanya dicari sekali walaupun `requireAuth()` dipanggil di beberapa tempat. Di Server Action dan Route Handler `cache()` tidak berpengaruh (`node_modules/next/dist/docs/app/guides/authentication.md`, "Creating a Data Access Layer").

- [ ] **Step 6: Saring `accounts.ts` dan `categories.ts`**

- Pencarian lewat id memakai satu helper per file, dengan tabelnya masing-masing:

```ts
/** Baris dengan id itu, hanya kalau milik user ini. */
const owned = (userId: UserId, id: number) => and(eq(accounts.userId, userId), eq(accounts.id, id));
```

- `max(sortOrder)` di `createAccount` dan `createCategory` juga disaring, sehingga urutan akun dan pos dihitung per user.
- `deleteAccount` dan `deleteCategory`: kalau `affectedRows` 0, kembalikan "Akun tidak ditemukan." atau "Pos tidak ditemukan.", seperti `deletePreset` dan `deleteTransaction`. Sekarang keduanya melaporkan berhasil walaupun tidak ada yang terhapus.

- [ ] **Step 7: Ubah semua pemanggilnya**

Di halaman dan Server Action: `const user = await requireAuth();`, lalu `user.id` sebagai argumen pertama. Di tes lama: `userId` sebagai argumen pertama.

Run: `npx tsc --noEmit`
Expected: tanpa error. Setiap pemanggil yang terlewat muncul di sini.

- [ ] **Step 8: Pastikan semua lulus**

Run: `npm run lint` dan `npm test`
Expected: tanpa error, 159 tes lulus.

---

### Task 2: Dasbor, Riwayat, dan ekspor CSV

**Files:**
- Modify: `src/lib/services/dashboard.ts`, `src/lib/services/transaction-list.ts`, `src/lib/services/transactions.ts` (satu panggilan)
- Modify: `src/app/ekspor/transaksi/route.ts`
- Modify, di `src/app/(app)/`: `page.tsx`, `riwayat/page.tsx`, `riwayat/[id]/page.tsx`, `riwayat/[id]/ubah/page.tsx`, `pengaturan/akun/[id]/page.tsx`
- Test: `isolation.db.test.ts`, `dashboard.db.test.ts`, `transaction-list.db.test.ts`, `transactions.db.test.ts`

**Interfaces:**
- Consumes: `getCurrentUser()`, `CALLS`, dan `MODULES` dari Task 1.
- Produces: `userId` sebagai parameter pertama di `getAccountBalances`, `getAccountBalance`, `getMonthSummary`, `getRecentTransactions`, `listTransactions`, `getTransactionDetail`, dan `listAllTransactions`.

- [ ] **Step 1: Tambahkan ketujuh fungsi ke `isolation.db.test.ts`, dan satu tes ke `dashboard.db.test.ts`**

`./dashboard.ts` dan `./transaction-list.ts` masuk ke `MODULES`. `PURE = ["summarizeBalances"]` berisi fungsi hitungan yang tidak membaca database, dan dikecualikan di tes pertama.

```ts
const TODAY = "2026-12-18";
const december = { month: "2026-12", accountId: null, categoryId: null, type: null };

// Tambahan di CALLS:
  getAccountBalances: [() => getAccountBalances(me)],
  getAccountBalance: [(x) => getAccountBalance(me, x.bni)],
  getMonthSummary: [() => getMonthSummary(me, TODAY)],
  getRecentTransactions: [() => getRecentTransactions(me, 5)],
  listTransactions: [
    () => listTransactions(me, december),
    (x) => listTransactions(me, { ...december, accountId: x.bni }),
    (x) => listTransactions(me, { ...december, categoryId: x.harian }),
  ],
  getTransactionDetail: [(x) => getTransactionDetail(me, x.transfer)],
  listAllTransactions: [() => listAllTransactions(me)],
```

Di `dashboard.db.test.ts`:

```ts
it("user tanpa data mendapat ringkasan kosong, walaupun user lain punya data", async () => {
  const empty = await createTestUser("kosong");
  expect(await getAccountBalances(empty)).toEqual([]);
  expect(await getMonthSummary(empty, TODAY)).toEqual({ income: 0, expense: 0, byCategory: [] });
  expect(await getRecentTransactions(empty, 5)).toEqual([]);
});
```

- [ ] **Step 2: Pastikan tes baru gagal**

Run: `npx vitest run --project db src/lib/services/isolation src/lib/services/dashboard`
Expected: 9 tes gagal, yaitu ketujuh fungsi baru, "hasil fungsi baca sama dengan atau tanpa data user lain", dan "user tanpa data mendapat ringkasan kosong, walaupun user lain punya data".

- [ ] **Step 3: Saring `dashboard.ts` dan `transaction-list.ts`**

- `selectTransactionRows(userId: UserId, where?: SQL)` menggabungkan penyaring user dengan `where`. Keempat fungsi di `transaction-list.ts` memakainya, jadi penyaringnya cukup di satu tempat.
- `getAccountBalances`: ketiga query disaring, termasuk dua yang menjumlahkan transaksi. Kalau salah satunya terlewat, angkanya tetap benar, tetapi transaksi semua user ikut dibaca.
- `getAccountBalance`: query akun dan query transaksi sama-sama disaring.

- [ ] **Step 4: Ubah semua pemanggilnya**

Termasuk `createAdjustment` di `transactions.ts` yang memanggil `getAccountBalance`, dan kedua cabang di Route Handler ekspor.

Run: `npx tsc --noEmit`
Expected: tanpa error.

- [ ] **Step 5: Pastikan semua lulus**

Run: `npm run lint` dan `npm test`
Expected: tanpa error, 167 tes lulus.

---

### Task 3: Transaksi dan preset

**Files:**
- Modify: `src/lib/services/transactions.ts`, `src/lib/services/presets.ts`
- Modify: `src/app/actions/transactions.ts`, `src/app/actions/presets.ts`
- Modify, di `src/app/(app)/`: `catat/page.tsx`, `pengaturan/preset/page.tsx`, `pengaturan/preset/[id]/page.tsx`
- Test: `isolation.db.test.ts`, `transactions.db.test.ts`, `presets.db.test.ts`

**Interfaces:**
- Consumes: `CALLS`, `MODULES`, `PURE`, `TODAY`, dan `Ids` dari Task 1 dan Task 2.
- Produces: `userId` sebagai parameter pertama di `updateIncomeExpense`, `deleteTransaction`, `listQuickPresets`, `listPresets`, `getPreset`, `updatePreset`, `deletePreset`, dan `movePreset`. Lima fungsi lain di kedua file sudah menerimanya sejak 9a, tetapi belum menyaring semua query-nya.

- [ ] **Step 1: Tambahkan ketiga belas fungsi ke `isolation.db.test.ts`**

`MODULES` menjadi `["./*.ts", "!./*.test.ts"]`, sehingga file service baru ikut terperiksa. `isDuplicateKeyError` ditambahkan ke `PURE`.

Setiap rujukan diuji sendiri: satu id diganti dengan `x`, sisanya milik sendiri.

```ts
const today = { today: TODAY };
const preset = (x: Ids) => ({ name: "Baru", categoryId: x.harian, accountId: x.bni, amount: null });
const spending = (x: Ids) =>
  ({ type: "expense", amount: 2_000, accountId: x.bni, categoryId: x.harian, date: TODAY, note: null }) as const;
const moving = (x: Ids, fee: number) => ({
  amount: 5_000, fromAccountId: x.bni, toAccountId: x.dana, fee, date: TODAY, note: null,
});

// Tambahan di CALLS:
  createIncomeExpense: [
    (x) => createIncomeExpense(me, { ...spending(mine), accountId: x.bni }, today),
    (x) => createIncomeExpense(me, { ...spending(mine), categoryId: x.harian }, today),
  ],
  updateIncomeExpense: [
    (x) => updateIncomeExpense(me, x.expense, spending(mine), today),
    (x) => updateIncomeExpense(me, mine.expense, { ...spending(mine), accountId: x.bni }, today),
    (x) => updateIncomeExpense(me, mine.expense, { ...spending(mine), categoryId: x.harian }, today),
  ],
  createTransfer: [
    (x) => createTransfer(me, { ...moving(mine, 500), fromAccountId: x.bni }, today),
    (x) => createTransfer(me, { ...moving(mine, 500), toAccountId: x.dana }, today),
  ],
  // Biaya admin diperbarui, dihapus, lalu ditambah lagi.
  updateTransfer: [
    (x) => updateTransfer(me, x.transfer, moving(mine, 500), today),
    (x) => updateTransfer(me, mine.transfer, { ...moving(mine, 0), fromAccountId: x.bni }, today),
    (x) => updateTransfer(me, mine.transfer, { ...moving(mine, 700), toAccountId: x.dana }, today),
  ],
  deleteTransaction: [(x) => deleteTransaction(me, x.transfer)],
  createAdjustment: [(x) => createAdjustment(me, x.bni, { actualAmount: 1, note: null }, today)],

  listQuickPresets: [() => listQuickPresets(me)],
  listPresets: [() => listPresets(me)],
  getPreset: [(x) => getPreset(me, x.tahu)],
  createPreset: [
    (x) => createPreset(me, { ...preset(mine), accountId: x.bni }),
    (x) => createPreset(me, { ...preset(mine), name: "Baru 2", categoryId: x.harian }),
  ],
  updatePreset: [
    (x) => updatePreset(me, x.tahu, preset(mine)),
    (x) => updatePreset(me, mine.tahu, { ...preset(mine), accountId: x.bni }),
    (x) => updatePreset(me, mine.tahu, { ...preset(mine), categoryId: x.harian }),
  ],
  movePreset: [(x) => movePreset(me, x.bensin, "up")],
  deletePreset: [(x) => deletePreset(me, x.tahu)],
```

- [ ] **Step 2: Pastikan tes baru gagal**

Run: `npx vitest run --project db src/lib/services/isolation`
Expected: 14 tes gagal, yaitu ketiga belas fungsi baru dan "hasil fungsi baca sama dengan atau tanpa data user lain".

- [ ] **Step 3: Saring `transactions.ts` dan `presets.ts`**

- Kedua file mendapat helper `owned` seperti di Task 1.
- `getTransaction`, `validateIncomeExpense`, dan `validateTransfer` di `transactions.ts`, serta `validate` di `presets.ts`, juga menerima `userId` sebagai parameter pertama.
- Pos Biaya admin dicari lewat slug **dan** `userId`. User yang tidak punya pos itu mendapat pesan "Pos Biaya admin tidak ditemukan. Jalankan seed ulang.", bukan memakai pos user lain.
- `updateTransfer`: keempat query di dalam transaction disaring, termasuk yang mencari, mengubah, dan menghapus baris biaya admin.
- `movePreset` hanya mengurutkan ulang preset milik user itu, dan `max(sortOrder)` di `createPreset` dihitung per user.

- [ ] **Step 4: Ubah semua pemanggilnya**

Run: `npx tsc --noEmit`
Expected: tanpa error.

- [ ] **Step 5: Pastikan semua lulus**

Run: `npm run lint` dan `npm test`
Expected: tanpa error, 180 tes lulus.

---

### Task 4: Seed, pembuktian, dan penutup

**Files:**
- Modify: `src/db/seed.ts`, `CLAUDE.md`, `docs/MULTI-USER.md`

**Interfaces:**
- Consumes: semua fungsi dari Task 1 sampai Task 3.
- Produces: tidak ada fungsi baru.

Step 1 sampai Step 6 memakai MySQL uji sekali pakai, yang datanya hilang saat dimatikan:

```bash
docker run -d --rm --name mymoney-uji -p 127.0.0.1:33384:3306 --tmpfs /var/lib/mysql \
  -e MYSQL_ALLOW_EMPTY_PASSWORD=yes -e TZ=Asia/Makassar mysql:8.4 \
  --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --default-time-zone=+08:00
```

- [ ] **Step 1: Buktikan bahwa seed bisa salah memilih akun**

Buat database `mymoney_seed`, jalankan `npm run db:migrate`, lalu isi seperti ini. User demo sengaja mendapat id yang lebih kecil daripada pemilik, dengan nama akun dan pos yang sama.

```sql
DELETE FROM users;
ALTER TABLE users AUTO_INCREMENT = 1;
INSERT INTO users (username, demo_expires_at) VALUES ('demo-a', NOW() + INTERVAL 1 DAY);
SET @demo = LAST_INSERT_ID();
INSERT INTO users (username) VALUES ('pemilik');
INSERT INTO accounts (user_id, name, type, opening_date) VALUES (@demo, 'Mandiri', 'bank', '2026-12-01');
INSERT INTO categories (user_id, name, kind) VALUES (@demo, 'Harian', 'expense'), (@demo, 'Motor & lain-lain', 'expense');
```

Run: `DATABASE_URL=mysql://root@127.0.0.1:33384/mymoney_seed npm run db:seed`
Expected: FAIL, `ER_NO_REFERENCED_ROW_2` di `presets_category_fk`.

- [ ] **Step 2: Saring pencarian akun dan pos di `src/db/seed.ts`**

`accountRows` dan `categoryRows` masing-masing mendapat `.where(eq(<tabel>.userId, userId))`.

Run: perintah Step 1, dua kali.
Expected: keduanya `Seed selesai: 10 akun, 8 pos, 2 preset.`, dan kedua preset memakai akun milik `pemilik`.

- [ ] **Step 3: Hapus penyaring satu per satu**

Di salinan kode (folder sementara di `.superpowers/`, yang diabaikan git), ganti satu `eq(<tabel>.userId, userId)` dengan `undefined`, atau satu pemakaian `owned(userId, id)` dengan `eq(<tabel>.id, id)`. Jalankan `isolation.db.test.ts`, kembalikan, lalu lanjut ke penyaring berikutnya di keenam file service.

Expected: setiap penghapusan membuat minimal satu tes gagal.

- [ ] **Step 4: Tambahkan fungsi service yang belum terdaftar**

Masih di salinan itu, tambahkan `src/lib/services/baru.ts` yang mengekspor satu fungsi kosong.
Expected: "setiap fungsi service punya panggilan di tes ini" gagal dan menyebut nama fungsinya.

- [ ] **Step 5: Periksa index dengan banyak user**

Isi database uji dengan 1.200 user demo (masing-masing 7 akun, 8 pos, 4 preset, dan 27 transaksi) dan seorang pemilik dengan 1.500 transaksi. Jalankan `EXPLAIN` untuk setiap SELECT dari ke-16 fungsi `get...` dan `list...`, sebagai pemilik dan sebagai satu user demo.

Expected: tidak ada `type: ALL`, dan `key` untuk tabel `transactions` selalu `PRIMARY` atau diawali `transactions_user_`.

- [ ] **Step 6: Coba di browser dengan tiga user**

Run: `DATABASE_URL=mysql://root@127.0.0.1:33384/mymoney npm run db:demo`. Perintah ini membuat `mymoney_demo` di MySQL uji.

Tambahkan user `kosong` tanpa data, lalu user `lain` dengan dua akun, satu pos, satu preset, satu pengeluaran, dan satu transfer. Semua nama dan catatan milik `lain` diawali `RAHASIA`.

`getOwnerId()` memilih user tetap dengan id terkecil. Jadi user yang dianggap login bisa diganti dengan mengisi `demo_expires_at` milik user sebelumnya.

Run: `npm run build`, lalu `DATABASE_URL=mysql://root@127.0.0.1:33384/mymoney_demo npx next start -p 3100`. Coba di lebar 390 px, dengan cookie sesi seperti di `scripts/screenshots.ts`.

| Yang dicoba | Expected |
| --- | --- |
| Sebagai `pemilik`: tambah akun, pos, dan preset, catat pengeluaran, catat transfer dengan biaya admin, beri biaya admin pada transfer "Tarik tunai" lewat Ubah, lalu sesuaikan saldo | Semua tersimpan, dan saldo di Dasbor sama dengan hitungan SQL untuk `pemilik` |
| Semua halaman dan ekspor CSV sebagai `pemilik`, termasuk `/riwayat?akun=<id>` dan `/ekspor/transaksi?akun=<id>` dengan akun milik `lain` | HTML dan CSV tidak memuat `RAHASIA` |
| `/riwayat/<id>`, `/riwayat/<id>/ubah`, `/pengaturan/akun/<id>`, `/pengaturan/pos/<id>`, dan `/pengaturan/preset/<id>` dengan id milik `lain` | Halaman 404, sama seperti id 99999 |
| `/catat` dibuka dan diisi sebagai `lain`, lalu user yang login diganti ke `pemilik` sebelum disimpan | Pesan "Akun tidak ditemukan atau sudah diarsipkan." di kolom akun, dan tidak ada transaksi baru |
| Semua halaman sebagai `kosong` | Tampil tanpa error dan tanpa data user lain |
| `/pengaturan/preset/<id>` dengan `general_log` MySQL uji menyala | Tabel `users` dibaca satu kali. Tanpa `cache()`, dua kali |

Expected untuk semuanya: tidak ada error di browser maupun di log server.

- [ ] **Step 7: Perbarui dokumen**

- `docs/MULTI-USER.md`: baris Status menjadi "Selesai: 9a, 9b."
- `CLAUDE.md`: 9b ditandai "(selesai)". Di paragraf Auth, kalimat "Fungsi service yang menambah data menerima `user.id` sebagai parameter pertama." diganti dengan:

```md
Route Handler memakai `getCurrentUser()` dan menjawab 401 kalau hasilnya `null`. Setiap fungsi service yang memakai database menerima `user.id` sebagai parameter pertama dan menyaring semua query-nya dengan `eq(<tabel>.userId, userId)`. Fungsi service baru didaftarkan di `src/lib/services/isolation.db.test.ts`; tes itu gagal kalau ada yang terlewat.
```

- [ ] **Step 8: Pemeriksaan akhir**

Run: `npm run lint`, `npx tsc --noEmit`, `npm test`, dan `npm run build`
Expected: tanpa error, 180 tes lulus.

Run: `npx drizzle-kit generate`
Expected: `No schema changes, nothing to migrate`, dan tidak ada file baru di `drizzle/`.

Matikan `mymoney-uji` dan hapus folder sementara. Laporkan ke pemilik: file yang berubah, hasil Step 3 sampai Step 6, dan usulan pesan commit `feat: filter all queries by user (9b)`.

## Untuk 9d

- `cache()` baru sering terpakai di 9d, saat layout ikut memanggil `requireAuth()` untuk menampilkan label demo.
- Halaman 404 masih teks bahasa Inggris bawaan Next.js. Versi bahasa Indonesia dibuat di 9d, karena pengunjung demo bisa menemukannya.
