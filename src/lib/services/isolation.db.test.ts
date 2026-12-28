// Penjaga isolasi data antar-user. Setiap fungsi service dipanggil sebagai satu
// user, sementara database juga berisi data user lain dengan isi yang sama.
// Fungsi service baru wajib didaftarkan di CALLS.
import { asc, eq, sql } from "drizzle-orm";
import { beforeAll, beforeEach, expect, it, vi } from "vitest";
import { db } from "@/db";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  presets,
  transactions,
  type UserId,
} from "@/db/schema";
import { createTestUser, resetDb } from "@/test/db";
import {
  createAccount,
  deleteAccount,
  getAccount,
  getAccountUsage,
  listAccounts,
  setAccountArchived,
  updateAccount,
} from "./accounts";
import {
  createCategory,
  deleteCategory,
  getCategory,
  getCategoryUsage,
  listCategories,
  renameCategory,
  setCategoryArchived,
} from "./categories";
import { getAccountBalance, getAccountBalances, getMonthSummary } from "./dashboard";
import {
  createPreset,
  deletePreset,
  getPreset,
  listPresets,
  listQuickPresets,
  movePreset,
  updatePreset,
} from "./presets";
import {
  getRecentTransactions,
  getTransactionDetail,
  listAllTransactions,
  listTransactions,
} from "./transaction-list";
import {
  createAdjustment,
  createIncomeExpense,
  createTransfer,
  deleteTransaction,
  updateIncomeExpense,
  updateTransfer,
} from "./transactions";

// Database-nya tetap asli. Yang ditambahkan hanya logger, supaya setiap query
// yang dikirim bisa diperiksa. vi.mock dijalankan sebelum import di atas, jadi
// semua yang dipakainya diimpor di dalam fungsi ini.
const { queries } = vi.hoisted(() => ({ queries: [] as { sql: string; params: unknown[] }[] }));

vi.mock("@/db", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/db")>();
  const { drizzle } = await import("drizzle-orm/mysql2");
  const schema = await import("@/db/schema");
  const logger = {
    logQuery: (text: string, params: unknown[]) => void queries.push({ sql: text, params }),
  };
  return { ...original, db: drizzle({ client: original.pool, schema, mode: "default", logger }) };
});

/** Isi data yang sama untuk setiap user. Yang berbeda hanya id-nya. */
async function fill(userId: UserId) {
  const accountIds = await db
    .insert(accounts)
    .values([
      { userId, name: "BNI", type: "bank", openingBalance: 100_000, openingDate: "2026-12-01", sortOrder: 1 },
      { userId, name: "DANA", type: "ewallet", openingDate: "2026-12-01", sortOrder: 2 },
      { userId, name: "Kosong", type: "cash", openingDate: "2026-12-01", sortOrder: 3 },
    ])
    .$returningId();
  const [bni, dana, emptyAccount] = accountIds.map((row) => row.id);

  const categoryIds = await db
    .insert(categories)
    .values([
      { userId, name: "Harian", kind: "expense", sortOrder: 1 },
      { userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG, sortOrder: 2 },
      { userId, name: "Kosong", kind: "expense", sortOrder: 3 },
    ])
    .$returningId();
  const [harian, adminFee, emptyCategory] = categoryIds.map((row) => row.id);

  const presetIds = await db
    .insert(presets)
    .values([
      { userId, name: "Tahu", categoryId: harian, accountId: bni, sortOrder: 1 },
      { userId, name: "Bensin", categoryId: harian, accountId: bni, sortOrder: 2 },
    ])
    .$returningId();
  const [tahu, bensin] = presetIds.map((row) => row.id);

  const date = "2026-12-10";
  const [{ id: expense }] = await db
    .insert(transactions)
    .values({ userId, type: "expense", amount: 25_000, accountId: bni, categoryId: harian, date })
    .$returningId();
  const [{ id: transfer }] = await db
    .insert(transactions)
    .values({ userId, type: "transfer", amount: 50_000, accountId: bni, toAccountId: dana, date })
    .$returningId();
  await db.insert(transactions).values({
    userId, type: "expense", amount: 1_000, accountId: bni, categoryId: adminFee, parentId: transfer, date,
  });

  return { bni, dana, emptyAccount, harian, emptyCategory, tahu, bensin, expense, transfer };
}

type Ids = Awaited<ReturnType<typeof fill>>;

/** Id yang tidak dimiliki siapa pun. */
const MISSING: Ids = {
  bni: 99_001,
  dana: 99_002,
  emptyAccount: 99_003,
  harian: 99_004,
  emptyCategory: 99_005,
  tahu: 99_006,
  bensin: 99_007,
  expense: 99_008,
  transfer: 99_009,
};

/** Semua baris milik satu user, untuk memastikan tidak ada yang berubah. */
const rowsOf = (userId: UserId) =>
  Promise.all([
    db.select().from(accounts).where(eq(accounts.userId, userId)).orderBy(asc(accounts.id)),
    db.select().from(categories).where(eq(categories.userId, userId)).orderBy(asc(categories.id)),
    db.select().from(presets).where(eq(presets.userId, userId)).orderBy(asc(presets.id)),
    db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(asc(transactions.id)),
  ]);

let me: UserId;
let mine: Ids;

const TODAY = "2026-12-18";
const today = { today: TODAY };
const december = { month: "2026-12", accountId: null, categoryId: null, type: null };
const account = { name: "Baru", type: "bank", openingBalance: 0, openingDate: "2026-12-01" } as const;
const preset = (x: Ids) => ({ name: "Baru", categoryId: x.harian, accountId: x.bni, amount: null });
const spending = (x: Ids) =>
  ({ type: "expense", amount: 2_000, accountId: x.bni, categoryId: x.harian, date: TODAY, note: null }) as const;
const moving = (x: Ids, fee: number) => ({
  amount: 5_000, fromAccountId: x.bni, toAccountId: x.dana, fee, date: TODAY, note: null,
});

/**
 * Cara memanggil setiap fungsi service, selalu sebagai `me`. Yang berganti
 * adalah id di `x`: milik sendiri, milik user lain, atau tidak ada. Setiap
 * rujukan diuji sendiri: satu id dari `x`, sisanya milik sendiri.
 */
const CALLS: Record<string, ((x: Ids) => PromiseLike<unknown>)[]> = {
  listAccounts: [() => listAccounts(me)],
  getAccount: [(x) => getAccount(me, x.bni)],
  // BNI akun asal transfer, DANA akun tujuannya: keduanya kolom yang berbeda.
  getAccountUsage: [(x) => getAccountUsage(me, x.bni), (x) => getAccountUsage(me, x.dana)],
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

  getAccountBalances: [() => getAccountBalances(me)],
  getAccountBalance: [(x) => getAccountBalance(me, x.bni)],
  getMonthSummary: [() => getMonthSummary(me, TODAY)],
  getRecentTransactions: [() => getRecentTransactions(me, 5)],
  listTransactions: [
    () => listTransactions(me, december),
    (x) => listTransactions(me, { ...december, accountId: x.bni }),
    (x) => listTransactions(me, { ...december, accountId: x.dana }),
    (x) => listTransactions(me, { ...december, categoryId: x.harian }),
  ],
  getTransactionDetail: [(x) => getTransactionDetail(me, x.transfer)],
  listAllTransactions: [() => listAllTransactions(me)],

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
};

// Id user dibuat jauh dari id lain, supaya tidak tertukar dengan id akun atau
// transaksi saat isi query diperiksa.
beforeAll(() => db.execute(sql`ALTER TABLE users AUTO_INCREMENT = 7001`));

beforeEach(async () => {
  await resetDb();
  me = await createTestUser("saya");
  mine = await fill(me);
});

// Semua file service, termasuk yang baru dibuat nanti.
const MODULES = import.meta.glob<Record<string, unknown>>(["./*.ts", "!./*.test.ts"], { eager: true });
/** Fungsi yang tidak memakai database, jadi tidak perlu id user. */
const PURE = ["summarizeBalances", "isDuplicateKeyError"];

it("setiap fungsi service punya panggilan di tes ini", () => {
  const names = Object.values(MODULES).flatMap((m) =>
    Object.keys(m).filter((name) => typeof m[name] === "function" && !PURE.includes(name)),
  );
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
