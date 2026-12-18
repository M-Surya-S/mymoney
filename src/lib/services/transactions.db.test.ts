import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, transactions } from "@/db/schema";
import { resetDb } from "@/test/db";
import { createIncomeExpense } from "./transactions";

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
