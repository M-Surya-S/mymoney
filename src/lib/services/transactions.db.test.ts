import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { ADMIN_FEE_SLUG, accounts, categories, transactions } from "@/db/schema";
import { calculateBalance } from "@/lib/balance";
import { resetDb } from "@/test/db";
import { createIncomeExpense, createTransfer, deleteTransaction } from "./transactions";

const TODAY = "2026-12-18";

let mandiri: number;
let harian: number;
let gaji: number;

async function insertAccount(name: string, openingDate = "2026-12-01", archived = false) {
  const [{ id }] = await db
    .insert(accounts)
    .values({ name, type: "bank", openingDate, archivedAt: archived ? new Date() : null })
    .$returningId();
  return id;
}

async function insertCategory(name: string, kind: "income" | "expense", archived = false) {
  const [{ id }] = await db
    .insert(categories)
    .values({ name, kind, archivedAt: archived ? new Date() : null })
    .$returningId();
  return id;
}

beforeEach(async () => {
  await resetDb();
  mandiri = await insertAccount("Mandiri");
  harian = await insertCategory("Harian", "expense");
  gaji = await insertCategory("Gaji magang", "income");
});

const expense = () => ({
  type: "expense" as const,
  amount: 25_000,
  accountId: mandiri,
  categoryId: harian,
  date: TODAY,
  note: "tahu",
});

describe("createIncomeExpense", () => {
  it("menyimpan pengeluaran", async () => {
    const result = await createIncomeExpense(expense(), { today: TODAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const [row] = await db.select().from(transactions).where(eq(transactions.id, result.id));
    expect(row).toMatchObject({
      type: "expense",
      amount: 25_000,
      accountId: mandiri,
      categoryId: harian,
      toAccountId: null,
      parentId: null,
      date: TODAY,
      note: "tahu",
    });
  });

  it("menyimpan pemasukan dengan pos pemasukan", async () => {
    const result = await createIncomeExpense(
      { ...expense(), type: "income", amount: 4_300_000, categoryId: gaji, note: null },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
  });

  it("menolak pos yang jenisnya tidak cocok", async () => {
    expect(
      await createIncomeExpense({ ...expense(), categoryId: gaji }, { today: TODAY }),
    ).toEqual({ ok: false, field: "categoryId", error: "Pos ini bukan pos pengeluaran." });
    expect(
      await createIncomeExpense({ ...expense(), type: "income" }, { today: TODAY }),
    ).toEqual({ ok: false, field: "categoryId", error: "Pos ini bukan pos pemasukan." });
  });

  it("menolak akun atau pos yang diarsipkan atau tidak ada", async () => {
    const oldAccount = await insertAccount("Akun lama", "2026-12-01", true);
    const oldCategory = await insertCategory("Pos lama", "expense", true);

    for (const [patch, field] of [
      [{ accountId: oldAccount }, "accountId"],
      [{ accountId: 99_999 }, "accountId"],
      [{ categoryId: oldCategory }, "categoryId"],
      [{ categoryId: 99_999 }, "categoryId"],
    ] as const) {
      const result = await createIncomeExpense({ ...expense(), ...patch }, { today: TODAY });
      expect(result).toMatchObject({ ok: false, field });
    }
    expect(await db.select().from(transactions)).toHaveLength(0);
  });

  it("menolak tanggal sebelum tanggal saldo awal akun", async () => {
    const result = await createIncomeExpense({ ...expense(), date: "2026-11-30" }, { today: TODAY });
    expect(result).toEqual({
      ok: false,
      field: "date",
      error: "Tanggal tidak boleh sebelum tanggal saldo awal akun (1 Des 2026).",
    });
  });

  it("menolak tanggal setelah hari ini", async () => {
    const result = await createIncomeExpense({ ...expense(), date: "2026-12-19" }, { today: TODAY });
    expect(result).toEqual({ ok: false, field: "date", error: "Tanggal tidak boleh setelah hari ini." });
  });
});

describe("createTransfer", () => {
  let bni: number;
  let adminFee: number;

  beforeEach(async () => {
    bni = await insertAccount("BNI");
    const [{ id }] = await db
      .insert(categories)
      .values({ name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();
    adminFee = id;
  });

  const transfer = () => ({
    amount: 850_000,
    fromAccountId: bni,
    toAccountId: mandiri,
    fee: 0,
    date: TODAY,
    note: "gajian",
  });

  const allRows = () => db.select().from(transactions).orderBy(asc(transactions.id));

  it("transfer tanpa biaya admin: satu baris transfer", async () => {
    const result = await createTransfer(transfer(), { today: TODAY });
    expect(result.ok).toBe(true);

    const rows = await allRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "transfer",
      amount: 850_000,
      accountId: bni,
      toAccountId: mandiri,
      categoryId: null,
      parentId: null,
      note: "gajian",
    });
  });

  it("transfer dengan biaya admin: biaya jadi pengeluaran dari akun asal, tertaut ke transfernya", async () => {
    const result = await createTransfer({ ...transfer(), fee: 2_500 }, { today: TODAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const rows = await allRows();
    expect(rows).toHaveLength(2);
    const [parent, fee] = rows;
    expect(parent).toMatchObject({ id: result.id, type: "transfer", amount: 850_000 });
    expect(fee).toMatchObject({
      type: "expense",
      amount: 2_500,
      accountId: bni,
      toAccountId: null,
      categoryId: adminFee,
      parentId: result.id,
      date: TODAY,
    });

    // Saldo: asal berkurang nominal + biaya, tujuan bertambah nominal saja.
    expect(calculateBalance(bni, 1_000_000, rows)).toBe(1_000_000 - 850_000 - 2_500);
    expect(calculateBalance(mandiri, 0, rows)).toBe(850_000);
  });

  it("gagal bersama: kalau biaya admin gagal disimpan, transfer juga batal", async () => {
    // Trigger di database tes yang menolak setiap baris biaya admin (parent_id terisi).
    await db.execute(sql.raw("DROP TRIGGER IF EXISTS fail_fee"));
    await db.execute(
      sql.raw(`CREATE TRIGGER fail_fee BEFORE INSERT ON transactions FOR EACH ROW
        BEGIN
          IF NEW.parent_id IS NOT NULL THEN
            SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'gagal disengaja';
          END IF;
        END`),
    );
    try {
      await expect(createTransfer({ ...transfer(), fee: 2_500 }, { today: TODAY })).rejects.toThrow();
      expect(await allRows()).toHaveLength(0);
    } finally {
      await db.execute(sql.raw("DROP TRIGGER IF EXISTS fail_fee"));
    }
  });

  it("menolak akun yang sama, diarsipkan, atau tidak ada", async () => {
    const old = await insertAccount("Lama", "2026-12-01", true);
    for (const [patch, field] of [
      [{ toAccountId: bni }, "toAccountId"],
      [{ fromAccountId: old }, "fromAccountId"],
      [{ toAccountId: old }, "toAccountId"],
      [{ toAccountId: 99_999 }, "toAccountId"],
    ] as const) {
      expect(await createTransfer({ ...transfer(), ...patch }, { today: TODAY })).toMatchObject({
        ok: false,
        field,
      });
    }
    expect(await allRows()).toHaveLength(0);
  });

  it("menolak tanggal sebelum saldo awal salah satu akun atau setelah hari ini", async () => {
    const baru = await insertAccount("Baru", "2026-12-10");
    expect(
      await createTransfer({ ...transfer(), toAccountId: baru, date: "2026-12-05" }, { today: TODAY }),
    ).toMatchObject({ ok: false, field: "date" });
    expect(
      await createTransfer({ ...transfer(), date: "2026-12-19" }, { today: TODAY }),
    ).toMatchObject({ ok: false, field: "date" });
  });

  it("menolak biaya admin kalau pos Biaya admin tidak ada", async () => {
    await db.delete(categories).where(eq(categories.id, adminFee));
    expect(await createTransfer({ ...transfer(), fee: 2_500 }, { today: TODAY })).toMatchObject({
      ok: false,
      field: "fee",
    });
    expect(await allRows()).toHaveLength(0);
  });
});

describe("deleteTransaction", () => {
  let bni: number;
  let adminFee: number;

  beforeEach(async () => {
    bni = await insertAccount("BNI");
    const [{ id }] = await db
      .insert(categories)
      .values({ name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();
    adminFee = id;
  });

  const transferWithFee = () =>
    createTransfer(
      { amount: 850_000, fromAccountId: bni, toAccountId: mandiri, fee: 2_500, date: TODAY, note: null },
      { today: TODAY },
    );
  const count = async () => (await db.select().from(transactions)).length;

  it("menghapus pemasukan/pengeluaran", async () => {
    const created = await createIncomeExpense(expense(), { today: TODAY });
    if (!created.ok) throw new Error("gagal membuat data tes");
    expect(await deleteTransaction(created.id)).toEqual({ ok: true, id: created.id });
    expect(await count()).toBe(0);
  });

  it("menghapus transfer ikut menghapus biaya admin yang tertaut", async () => {
    const created = await transferWithFee();
    if (!created.ok) throw new Error("gagal membuat data tes");
    expect(await count()).toBe(2);
    expect((await deleteTransaction(created.id)).ok).toBe(true);
    expect(await count()).toBe(0);
  });

  it("menghapus biaya admin saja tidak menghapus transfernya", async () => {
    const created = await transferWithFee();
    if (!created.ok) throw new Error("gagal membuat data tes");
    const [fee] = await db.select().from(transactions).where(eq(transactions.categoryId, adminFee));
    expect((await deleteTransaction(fee.id)).ok).toBe(true);
    const rest = await db.select().from(transactions);
    expect(rest).toHaveLength(1);
    expect(rest[0]).toMatchObject({ id: created.id, type: "transfer" });
  });

  it("transaksi yang tidak ada", async () => {
    expect(await deleteTransaction(99_999)).toEqual({ ok: false, error: "Transaksi tidak ditemukan." });
  });
});
