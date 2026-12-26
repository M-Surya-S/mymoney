// Database menolak data yang merujuk milik user lain, dan setiap data baru
// tersimpan atas nama user yang diberikan.
import { eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  presets,
  transactions,
  users,
  type UserId,
} from "@/db/schema";
import { createAccount } from "@/lib/services/accounts";
import { createCategory } from "@/lib/services/categories";
import { createPreset } from "@/lib/services/presets";
import {
  createAdjustment,
  createIncomeExpense,
  createTransfer,
  updateTransfer,
} from "@/lib/services/transactions";
import { createTestUser, resetDb } from "@/test/db";

/** Nama akun dan pos sengaja sama untuk setiap user: nama hanya unik per user. */
async function fill(userId: UserId) {
  const [bni, dana] = await db
    .insert(accounts)
    .values([
      { userId, name: "BNI", type: "bank", openingBalance: 100_000, openingDate: "2026-12-01" },
      { userId, name: "DANA", type: "ewallet", openingBalance: 0, openingDate: "2026-12-01" },
    ])
    .$returningId();
  const [harian] = await db
    .insert(categories)
    .values({ userId, name: "Harian", kind: "expense" })
    .$returningId();
  const [transfer] = await db
    .insert(transactions)
    .values({
      userId,
      type: "transfer",
      amount: 5_000,
      accountId: bni.id,
      toAccountId: dana.id,
      date: "2026-12-10",
    })
    .$returningId();
  return { userId, bni: bni.id, dana: dana.id, harian: harian.id, transfer: transfer.id };
}

let owner: Awaited<ReturnType<typeof fill>>;
let other: Awaited<ReturnType<typeof fill>>;

beforeEach(async () => {
  owner = await fill(await resetDb());
  other = await fill(await createTestUser("lain"));
});

describe("rujukan ke data user lain ditolak", () => {
  const DITOLAK = { cause: { code: "ER_NO_REFERENCED_ROW_2" } };

  it("transaksi", async () => {
    const insert = (values: typeof transactions.$inferInsert) => db.insert(transactions).values(values);
    const expense = {
      userId: other.userId,
      type: "expense",
      amount: 1_000,
      accountId: other.bni,
      categoryId: other.harian,
      parentId: other.transfer,
      date: "2026-12-10",
    } as const;
    const transfer = {
      userId: other.userId,
      type: "transfer",
      amount: 1_000,
      accountId: other.bni,
      toAccountId: other.dana,
      date: "2026-12-10",
    } as const;

    await expect(insert({ ...expense, accountId: owner.bni })).rejects.toMatchObject(DITOLAK);
    await expect(insert({ ...expense, categoryId: owner.harian })).rejects.toMatchObject(DITOLAK);
    await expect(insert({ ...expense, parentId: owner.transfer })).rejects.toMatchObject(DITOLAK);
    await expect(insert({ ...transfer, toAccountId: owner.dana })).rejects.toMatchObject(DITOLAK);
    // Baris yang sama dengan rujukan milik sendiri diterima.
    await insert(expense);
    await insert(transfer);
  });

  it("preset", async () => {
    const insert = (values: typeof presets.$inferInsert) => db.insert(presets).values(values);
    const preset = {
      userId: other.userId,
      name: "Makan",
      accountId: other.bni,
      categoryId: other.harian,
    };

    await expect(insert({ ...preset, accountId: owner.bni })).rejects.toMatchObject(DITOLAK);
    await expect(insert({ ...preset, categoryId: owner.harian })).rejects.toMatchObject(DITOLAK);
    await insert(preset);
  });
});

it("nama kembar di user yang sama ditolak", async () => {
  await expect(
    db
      .insert(accounts)
      .values({ userId: owner.userId, name: "BNI", type: "bank", openingDate: "2026-12-01" }),
  ).rejects.toMatchObject({ cause: { code: "ER_DUP_ENTRY" } });
});

it("slug pos dan nama preset hanya unik per user", async () => {
  const insertAdminFee = (userId: UserId, name: string) =>
    db.insert(categories).values({ userId, name, kind: "expense", slug: ADMIN_FEE_SLUG });

  for (const { userId, bni, harian } of [owner, other]) {
    await insertAdminFee(userId, "Biaya admin");
    await db.insert(presets).values({ userId, name: "Makan", accountId: bni, categoryId: harian });
  }
  await expect(insertAdminFee(owner.userId, "Nama lain")).rejects.toMatchObject({
    cause: { code: "ER_DUP_ENTRY" },
  });
});

it("yang ikut terhapus otomatis hanya biaya admin bersama transfernya", async () => {
  // Dibaca dari database, supaya foreign key yang ditambahkan nanti juga terperiksa.
  const [cascading] = await db.execute(sql`
    SELECT CONSTRAINT_NAME AS name FROM information_schema.REFERENTIAL_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND DELETE_RULE NOT IN ('NO ACTION', 'RESTRICT')`);
  expect(cascading).toEqual([{ name: "transactions_parent_fk" }]);
});

it("user yang masih punya data tidak bisa dihapus", async () => {
  await expect(db.delete(users).where(eq(users.id, owner.userId))).rejects.toMatchObject({
    cause: { code: "ER_ROW_IS_REFERENCED_2" },
  });
});

it("tujuh fungsi penambah data menyimpan atas nama user yang diberikan", async () => {
  const today = "2026-12-18";
  const { userId } = other;
  const tables = [accounts, categories, presets, transactions];
  const rowsOf = (id: UserId) =>
    Promise.all(tables.map((t) => db.select().from(t).where(eq(t.userId, id))));
  const before = await rowsOf(owner.userId);
  await db
    .insert(categories)
    .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG });

  const transfer = {
    amount: 5_000,
    fromAccountId: other.bni,
    toAccountId: other.dana,
    date: today,
    note: null,
  };
  const results = [
    await createAccount(userId, {
      name: "Mandiri",
      type: "bank",
      openingBalance: 0,
      openingDate: "2026-12-01",
    }),
    await createCategory(userId, { name: "Hobi", kind: "expense" }),
    await createPreset(userId, {
      name: "Tahu",
      accountId: other.bni,
      categoryId: other.harian,
      amount: null,
    }),
    await createIncomeExpense(
      userId,
      {
        type: "expense",
        amount: 2_000,
        accountId: other.bni,
        categoryId: other.harian,
        date: today,
        note: null,
      },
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
