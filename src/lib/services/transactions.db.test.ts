import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { ADMIN_FEE_SLUG, accounts, categories, transactions, type UserId } from "@/db/schema";
import { calculateBalance } from "@/lib/balance";
import { resetDb } from "@/test/db";
import {
  createAdjustment,
  createIncomeExpense,
  createTransfer,
  deleteTransaction,
  updateIncomeExpense,
  updateTransfer,
} from "./transactions";
import { getAccountBalance } from "./dashboard";

const TODAY = "2026-12-18";

let userId: UserId;
let mandiri: number;
let harian: number;
let gaji: number;

async function insertAccount(name: string, openingDate = "2026-12-01", archived = false) {
  const [{ id }] = await db
    .insert(accounts)
    .values({ userId, name, type: "bank", openingDate, archivedAt: archived ? new Date() : null })
    .$returningId();
  return id;
}

async function insertCategory(name: string, kind: "income" | "expense", archived = false) {
  const [{ id }] = await db
    .insert(categories)
    .values({ userId, name, kind, archivedAt: archived ? new Date() : null })
    .$returningId();
  return id;
}

beforeEach(async () => {
  userId = await resetDb();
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
    const result = await createIncomeExpense(userId, expense(), { today: TODAY });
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
      userId,
      { ...expense(), type: "income", amount: 3_500_000, categoryId: gaji, note: null },
      { today: TODAY },
    );
    expect(result.ok).toBe(true);
  });

  it("menolak pos yang jenisnya tidak cocok", async () => {
    expect(
      await createIncomeExpense(userId, { ...expense(), categoryId: gaji }, { today: TODAY }),
    ).toEqual({ ok: false, field: "categoryId", error: "Pos ini bukan pos pengeluaran." });
    expect(
      await createIncomeExpense(userId, { ...expense(), type: "income" }, { today: TODAY }),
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
      const result = await createIncomeExpense(userId, { ...expense(), ...patch }, { today: TODAY });
      expect(result).toMatchObject({ ok: false, field });
    }
    expect(await db.select().from(transactions)).toHaveLength(0);
  });

  it("menolak tanggal sebelum tanggal saldo awal akun", async () => {
    const result = await createIncomeExpense(userId, { ...expense(), date: "2026-11-30" }, { today: TODAY });
    expect(result).toEqual({
      ok: false,
      field: "date",
      error: "Tanggal tidak boleh sebelum tanggal saldo awal akun (1 Des 2026).",
    });
  });

  it("menolak tanggal setelah hari ini", async () => {
    const result = await createIncomeExpense(userId, { ...expense(), date: "2026-12-19" }, { today: TODAY });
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
      .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();
    adminFee = id;
  });

  const transfer = () => ({
    amount: 600_000,
    fromAccountId: bni,
    toAccountId: mandiri,
    fee: 0,
    date: TODAY,
    note: "gajian",
  });

  const allRows = () => db.select().from(transactions).orderBy(asc(transactions.id));

  it("transfer tanpa biaya admin: satu baris transfer", async () => {
    const result = await createTransfer(userId, transfer(), { today: TODAY });
    expect(result.ok).toBe(true);

    const rows = await allRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      type: "transfer",
      amount: 600_000,
      accountId: bni,
      toAccountId: mandiri,
      categoryId: null,
      parentId: null,
      note: "gajian",
    });
  });

  it("transfer dengan biaya admin: biaya jadi pengeluaran dari akun asal, tertaut ke transfernya", async () => {
    const result = await createTransfer(userId, { ...transfer(), fee: 2_500 }, { today: TODAY });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const rows = await allRows();
    expect(rows).toHaveLength(2);
    const [parent, fee] = rows;
    expect(parent).toMatchObject({ id: result.id, type: "transfer", amount: 600_000 });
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
    expect(calculateBalance(bni, 1_000_000, rows)).toBe(1_000_000 - 600_000 - 2_500);
    expect(calculateBalance(mandiri, 0, rows)).toBe(600_000);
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
      await expect(createTransfer(userId, { ...transfer(), fee: 2_500 }, { today: TODAY })).rejects.toThrow();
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
      expect(await createTransfer(userId, { ...transfer(), ...patch }, { today: TODAY })).toMatchObject({
        ok: false,
        field,
      });
    }
    expect(await allRows()).toHaveLength(0);
  });

  it("menolak tanggal sebelum saldo awal salah satu akun atau setelah hari ini", async () => {
    const baru = await insertAccount("Baru", "2026-12-10");
    expect(
      await createTransfer(userId, { ...transfer(), toAccountId: baru, date: "2026-12-05" }, { today: TODAY }),
    ).toMatchObject({ ok: false, field: "date" });
    expect(
      await createTransfer(userId, { ...transfer(), date: "2026-12-19" }, { today: TODAY }),
    ).toMatchObject({ ok: false, field: "date" });
  });

  it("membuat pos Biaya admin kalau belum ada, misalnya tanpa db:seed", async () => {
    await db.delete(categories).where(eq(categories.id, adminFee));
    for (const fee of [2_500, 1_000]) {
      expect(await createTransfer(userId, { ...transfer(), fee }, { today: TODAY })).toMatchObject({ ok: true });
    }

    const pos = await db.select().from(categories).where(eq(categories.slug, ADMIN_FEE_SLUG));
    expect(pos).toMatchObject([{ userId, name: "Biaya admin", kind: "expense", archivedAt: null }]);
    const fees = (await allRows()).filter((row) => row.parentId !== null);
    expect(fees.map((row) => row.categoryId)).toEqual([pos[0].id, pos[0].id]);
  });

  it("memakai pos Biaya admin yang dibuat sendiri lewat Pengaturan, walaupun diarsipkan", async () => {
    await db.delete(categories).where(eq(categories.id, adminFee));
    const buatan = await insertCategory("Biaya admin", "expense", true);
    expect(await createTransfer(userId, { ...transfer(), fee: 2_500 }, { today: TODAY })).toMatchObject({ ok: true });

    const [pos] = await db.select().from(categories).where(eq(categories.id, buatan));
    expect(pos).toMatchObject({ slug: ADMIN_FEE_SLUG, archivedAt: null });
    expect((await allRows()).at(-1)).toMatchObject({ amount: 2_500, categoryId: buatan });
  });
});

describe("deleteTransaction", () => {
  let bni: number;
  let adminFee: number;

  beforeEach(async () => {
    bni = await insertAccount("BNI");
    const [{ id }] = await db
      .insert(categories)
      .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();
    adminFee = id;
  });

  const transferWithFee = () =>
    createTransfer(
      userId,
      { amount: 600_000, fromAccountId: bni, toAccountId: mandiri, fee: 2_500, date: TODAY, note: null },
      { today: TODAY },
    );
  const count = async () => (await db.select().from(transactions)).length;

  it("menghapus pemasukan/pengeluaran", async () => {
    const created = await createIncomeExpense(userId, expense(), { today: TODAY });
    if (!created.ok) throw new Error("gagal membuat data tes");
    expect(await deleteTransaction(userId, created.id)).toEqual({ ok: true, id: created.id });
    expect(await count()).toBe(0);
  });

  it("menghapus transfer ikut menghapus biaya admin yang tertaut", async () => {
    const created = await transferWithFee();
    if (!created.ok) throw new Error("gagal membuat data tes");
    expect(await count()).toBe(2);
    expect((await deleteTransaction(userId, created.id)).ok).toBe(true);
    expect(await count()).toBe(0);
  });

  it("menghapus biaya admin saja tidak menghapus transfernya", async () => {
    const created = await transferWithFee();
    if (!created.ok) throw new Error("gagal membuat data tes");
    const [fee] = await db.select().from(transactions).where(eq(transactions.categoryId, adminFee));
    expect((await deleteTransaction(userId, fee.id)).ok).toBe(true);
    const rest = await db.select().from(transactions);
    expect(rest).toHaveLength(1);
    expect(rest[0]).toMatchObject({ id: created.id, type: "transfer" });
  });

  it("transaksi yang tidak ada", async () => {
    expect(await deleteTransaction(userId, 99_999)).toEqual({ ok: false, error: "Transaksi tidak ditemukan." });
  });
});

describe("updateIncomeExpense", () => {
  const create = async () => {
    const result = await createIncomeExpense(userId, expense(), { today: TODAY });
    if (!result.ok) throw new Error("gagal membuat data tes");
    return result.id;
  };
  const row = async (id: number) => (await db.select().from(transactions).where(eq(transactions.id, id)))[0];

  it("mengubah nominal, akun, pos, tanggal, dan catatan", async () => {
    const id = await create();
    const bri = await insertAccount("BRI");
    const motor = await insertCategory("Motor", "expense");
    const result = await updateIncomeExpense(
      userId,
      id,
      { ...expense(), amount: 40_000, accountId: bri, categoryId: motor, date: "2026-12-10", note: "bensin" },
      { today: TODAY },
    );
    expect(result).toEqual({ ok: true, id });
    expect(await row(id)).toMatchObject({
      amount: 40_000,
      accountId: bri,
      categoryId: motor,
      date: "2026-12-10",
      note: "bensin",
    });
  });

  it("jenis tidak bisa diganti", async () => {
    const id = await create();
    expect(
      await updateIncomeExpense(userId, id, { ...expense(), type: "income", categoryId: gaji }, { today: TODAY }),
    ).toMatchObject({ ok: false });
  });

  it("akun/pos yang diarsipkan boleh dipertahankan, tapi tidak boleh dipilih baru", async () => {
    const id = await create();
    await db.update(accounts).set({ archivedAt: new Date() }).where(eq(accounts.id, mandiri));
    await db.update(categories).set({ archivedAt: new Date() }).where(eq(categories.id, harian));
    expect((await updateIncomeExpense(userId, id, { ...expense(), amount: 30_000 }, { today: TODAY })).ok).toBe(true);

    const old = await insertAccount("Lama", "2026-12-01", true);
    expect(await updateIncomeExpense(userId, id, { ...expense(), accountId: old }, { today: TODAY })).toMatchObject({
      ok: false,
      field: "accountId",
    });
  });

  it("menolak transaksi yang tidak ada dan biaya admin (diubah lewat transfernya)", async () => {
    expect(await updateIncomeExpense(userId, 99_999, expense(), { today: TODAY })).toMatchObject({ ok: false });

    const bni = await insertAccount("BNI");
    const [{ id: adminFee }] = await db
      .insert(categories)
      .values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG })
      .$returningId();
    const tf = await createTransfer(
      userId,
      { amount: 10_000, fromAccountId: bni, toAccountId: mandiri, fee: 1_000, date: TODAY, note: null },
      { today: TODAY },
    );
    if (!tf.ok) throw new Error("gagal membuat data tes");
    const [fee] = await db.select().from(transactions).where(eq(transactions.parentId, tf.id));
    expect(
      await updateIncomeExpense(userId, fee.id, { ...expense(), accountId: bni, categoryId: adminFee }, { today: TODAY }),
    ).toMatchObject({ ok: false });
  });
});

describe("updateTransfer", () => {
  let bni: number;
  let bri: number;

  beforeEach(async () => {
    bni = await insertAccount("BNI");
    bri = await insertAccount("BRI");
    await db.insert(categories).values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG });
  });

  const transfer = (fee: number) => ({
    amount: 100_000,
    fromAccountId: bni,
    toAccountId: mandiri,
    fee,
    date: TODAY,
    note: null,
  });
  const create = async (fee: number) => {
    const result = await createTransfer(userId, transfer(fee), { today: TODAY });
    if (!result.ok) throw new Error("gagal membuat data tes");
    return result.id;
  };
  const feeOf = async (id: number) =>
    (await db.select().from(transactions).where(eq(transactions.parentId, id)))[0] ?? null;

  it("mengubah transfer dan memperbarui biaya admin (akun asal, tanggal, catatan ikut)", async () => {
    const id = await create(2_500);
    const result = await updateTransfer(
      userId,
      id,
      { ...transfer(5_000), fromAccountId: bri, toAccountId: bni, amount: 200_000, date: "2026-12-10" },
      { today: TODAY },
    );
    expect(result).toEqual({ ok: true, id });

    const [tf] = await db.select().from(transactions).where(eq(transactions.id, id));
    expect(tf).toMatchObject({ amount: 200_000, accountId: bri, toAccountId: bni, date: "2026-12-10" });
    expect(await feeOf(id)).toMatchObject({
      amount: 5_000,
      accountId: bri,
      date: "2026-12-10",
      note: "Biaya admin transfer ke BNI",
    });
  });

  it("biaya admin ditambah kalau sebelumnya tidak ada, dan dihapus kalau dikosongkan", async () => {
    const id = await create(0);
    expect(await feeOf(id)).toBeNull();

    await updateTransfer(userId, id, transfer(1_000), { today: TODAY });
    expect(await feeOf(id)).toMatchObject({ amount: 1_000 });

    await updateTransfer(userId, id, transfer(0), { today: TODAY });
    expect(await feeOf(id)).toBeNull();
    expect(await db.select().from(transactions)).toHaveLength(1);
  });

  it("biaya admin bisa ditambah walaupun pos Biaya admin belum ada", async () => {
    await db.delete(categories).where(eq(categories.slug, ADMIN_FEE_SLUG));
    const id = await create(0);
    expect(await updateTransfer(userId, id, transfer(1_000), { today: TODAY })).toEqual({ ok: true, id });
    expect(await feeOf(id)).toMatchObject({ amount: 1_000 });
  });

  it("diubah dari dua tab bersamaan: hasilnya salah satu isian, bukan campuran", async () => {
    for (let i = 0; i < 20; i++) {
      const id = await create(2_500);
      await Promise.all([
        updateTransfer(userId, id, { ...transfer(0), amount: 100_000 }, { today: TODAY }),
        updateTransfer(userId, id, { ...transfer(999), amount: 200_000 }, { today: TODAY }),
      ]);
      const [tf] = await db.select().from(transactions).where(eq(transactions.id, id));
      const hasil = { amount: tf.amount, fee: (await feeOf(id))?.amount ?? 0 };
      expect([
        { amount: 100_000, fee: 0 },
        { amount: 200_000, fee: 999 },
      ]).toContainEqual(hasil);
    }
  });

  it("menolak akun sama dan transaksi yang bukan transfer", async () => {
    const id = await create(0);
    expect(await updateTransfer(userId, id, { ...transfer(0), toAccountId: bni }, { today: TODAY })).toMatchObject({
      ok: false,
      field: "toAccountId",
    });

    const other = await createIncomeExpense(userId, expense(), { today: TODAY });
    if (!other.ok) throw new Error("gagal membuat data tes");
    expect(await updateTransfer(userId, other.id, transfer(0), { today: TODAY })).toMatchObject({ ok: false });
  });
});

describe("createAdjustment", () => {
  const balance = async (id: number) => (await getAccountBalance(userId, id))!;

  it("mencatat selisih saldo asli dan saldo aplikasi, bertanggal hari ini", async () => {
    await db.update(accounts).set({ openingBalance: 100_000 }).where(eq(accounts.id, mandiri));
    await createIncomeExpense(userId, expense(), { today: TODAY }); // −25.000 → 75.000

    const result = await createAdjustment(userId, mandiri, { actualAmount: 70_000, note: null }, { today: TODAY });
    expect(result).toMatchObject({ ok: true, delta: -5_000 });
    expect(await balance(mandiri)).toBe(70_000);

    const [row] = await db.select().from(transactions).where(eq(transactions.type, "adjustment"));
    expect(row).toMatchObject({ amount: -5_000, accountId: mandiri, categoryId: null, date: TODAY });
  });

  it("paylater: isian adalah sisa utang, jadi saldonya negatif", async () => {
    const [{ id: spay }] = await db
      .insert(accounts)
      .values({ userId, name: "SPayLater", type: "paylater", openingBalance: -200_000, openingDate: "2026-12-01" })
      .$returningId();

    expect(await createAdjustment(userId, spay, { actualAmount: 150_000, note: null }, { today: TODAY })).toMatchObject({
      ok: true,
      delta: 50_000,
    });
    expect(await balance(spay)).toBe(-150_000);
  });

  it("menolak kalau saldo sudah sama atau akun tidak ada", async () => {
    expect(await createAdjustment(userId, mandiri, { actualAmount: 0, note: null }, { today: TODAY })).toMatchObject({
      ok: false,
      field: "actualAmount",
    });
    expect(await createAdjustment(userId, 99_999, { actualAmount: 1, note: null }, { today: TODAY })).toMatchObject({
      ok: false,
    });
    expect(await db.select().from(transactions)).toHaveLength(0);
  });

  it("saldo akun memperhitungkan transfer masuk dan keluar", async () => {
    const bni = await insertAccount("BNI");
    await db.insert(categories).values({ userId, name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG });
    await createTransfer(
      userId,
      { amount: 30_000, fromAccountId: bni, toAccountId: mandiri, fee: 1_000, date: TODAY, note: null },
      { today: TODAY },
    );
    expect(await balance(mandiri)).toBe(30_000);
    expect(await balance(bni)).toBe(-31_000);
    expect(await getAccountBalance(userId, 99_999)).toBeNull();
  });
});
