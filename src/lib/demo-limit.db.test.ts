import { and, count, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { insertDemoData } from "@/db/demo-data";
import { accounts, categories, presets, transactions, type UserId } from "@/db/schema";
import { resetDb } from "@/test/db";
import { createDemo } from "./demo";
import { RateLimiter } from "./rate-limiter";
import { createAccount } from "./services/accounts";
import { createCategory } from "./services/categories";
import { createPreset } from "./services/presets";
import {
  createAdjustment,
  createIncomeExpense,
  createTransfer,
  deleteTransaction,
  updateTransfer,
} from "./services/transactions";

const HARI_INI = "2026-12-28";
const OPSI = { today: HARI_INI };
const PENUH = { ok: false, error: "Batas data demo tercapai. Hapus sebagian untuk menambah lagi." };
const BERHASIL = expect.objectContaining({ ok: true });

let pemilik: UserId;
let demo: UserId;

beforeEach(async () => {
  pemilik = await resetDb();
  const hasil = await createDemo(new RateLimiter(100, 60_000), new Date(`${HARI_INI}T04:00:00Z`));
  if (!hasil.ok) throw new Error(hasil.error);
  demo = hasil.userId;
});

const akun = async (userId: UserId, name: string) => {
  const [row] = await db
    .select()
    .from(accounts)
    .where(and(eq(accounts.userId, userId), eq(accounts.name, name)));
  return row.id;
};
const pos = async (userId: UserId, name: string) => {
  const [row] = await db
    .select()
    .from(categories)
    .where(and(eq(categories.userId, userId), eq(categories.name, name)));
  return row.id;
};
const jumlahTransaksi = async (userId: UserId) => {
  const [{ n }] = await db
    .select({ n: count() })
    .from(transactions)
    .where(eq(transactions.userId, userId));
  return n;
};

/** Tambah transaksi langsung ke tabel sampai jumlahnya `target`. */
async function isiTransaksi(userId: UserId, target: number) {
  const baris = {
    userId,
    date: HARI_INI,
    type: "expense" as const,
    amount: 1_000,
    accountId: await akun(userId, "Tunai"),
    categoryId: await pos(userId, "Harian"),
  };
  const kurang = target - (await jumlahTransaksi(userId));
  await db.insert(transactions).values(Array.from({ length: kurang }, () => baris));
}

const pengeluaran = async (userId: UserId) => ({
  type: "expense" as const,
  amount: 5_000,
  accountId: await akun(userId, "Tunai"),
  categoryId: await pos(userId, "Harian"),
  date: HARI_INI,
  note: null,
});
const transfer = async (fee: number) => ({
  amount: 50_000,
  fee,
  fromAccountId: await akun(demo, "BNI"),
  toAccountId: await akun(demo, "SeaBank"),
  date: HARI_INI,
  note: null,
});
const akunBaru = (name: string) => ({
  name,
  type: "bank" as const,
  openingBalance: 0,
  openingDate: HARI_INI,
});

describe("batas isi demo", () => {
  it("akun ke-51 ditolak", async () => {
    const isi = Array.from({ length: 42 }, (_, i) => ({ ...akunBaru(`Akun ${i}`), userId: demo }));
    await db.insert(accounts).values(isi);
    expect(await createAccount(demo, akunBaru("Ke-50"))).toEqual(BERHASIL);
    expect(await createAccount(demo, akunBaru("Ke-51"))).toEqual(PENUH);
  });

  it("pos ke-51 ditolak", async () => {
    const posBaru = (name: string) => ({ name, kind: "expense" as const });
    const isi = Array.from({ length: 41 }, (_, i) => ({ ...posBaru(`Pos ${i}`), userId: demo }));
    await db.insert(categories).values(isi);
    expect(await createCategory(demo, posBaru("Ke-50"))).toEqual(BERHASIL);
    expect(await createCategory(demo, posBaru("Ke-51"))).toEqual(PENUH);
  });

  it("preset ke-51 ditolak", async () => {
    const [accountId, categoryId] = [await akun(demo, "Tunai"), await pos(demo, "Harian")];
    const preset = (name: string) => ({ name, accountId, categoryId, amount: null });
    const isi = Array.from({ length: 45 }, (_, i) => ({ ...preset(`Preset ${i}`), userId: demo }));
    await db.insert(presets).values(isi);
    expect(await createPreset(demo, preset("Ke-50"))).toEqual(BERHASIL);
    expect(await createPreset(demo, preset("Ke-51"))).toEqual(PENUH);
  });

  it("transaksi ke-501 ditolak, dan diterima lagi setelah satu dihapus", async () => {
    await isiTransaksi(demo, 499);
    const ke500 = await createIncomeExpense(demo, await pengeluaran(demo), OPSI);
    if (!ke500.ok) throw new Error(ke500.error);

    const tunai = await akun(demo, "Tunai");
    const penyesuaian = { actualAmount: 1, note: null };
    expect(await createIncomeExpense(demo, await pengeluaran(demo), OPSI)).toEqual(PENUH);
    expect(await createAdjustment(demo, tunai, penyesuaian, OPSI)).toEqual(PENUH);
    expect(await jumlahTransaksi(demo)).toBe(500);

    await deleteTransaction(demo, ke500.id);
    expect(await createAdjustment(demo, tunai, penyesuaian, OPSI)).toEqual(BERHASIL);
  });

  it("transfer dengan biaya admin dihitung dua transaksi", async () => {
    await isiTransaksi(demo, 499);
    expect(await createTransfer(demo, await transfer(2_500), OPSI)).toEqual(PENUH);
    expect(await jumlahTransaksi(demo)).toBe(499);
    expect(await createTransfer(demo, await transfer(0), OPSI)).toEqual(BERHASIL);
  });

  it("biaya admin yang ditambahkan lewat ubah transfer ikut dihitung", async () => {
    const dibuat = await createTransfer(demo, await transfer(0), OPSI);
    if (!dibuat.ok) throw new Error(dibuat.error);
    const isiTransfer = () => db.select().from(transactions).where(eq(transactions.id, dibuat.id));
    await isiTransaksi(demo, 500);

    const sebelum = await isiTransfer();
    const denganBiaya = { ...(await transfer(2_500)), amount: 75_000 };
    expect(await updateTransfer(demo, dibuat.id, denganBiaya, OPSI)).toEqual(PENUH);
    expect(await isiTransfer()).toEqual(sebelum);

    const tanpaBiaya = { ...denganBiaya, fee: 0 };
    expect(await updateTransfer(demo, dibuat.id, tanpaBiaya, OPSI)).toEqual(BERHASIL);
  });

  it("permintaan serentak tidak melewati batas", async () => {
    // Sisa 5, lebih kecil dari ukuran pool (10). Kalau sisanya 10, tes ini lulus
    // walaupun tidak ada kunci, karena hanya 10 yang bisa berjalan bersamaan.
    await isiTransaksi(demo, 495);
    const input = await pengeluaran(demo);
    const hasil = await Promise.all(
      Array.from({ length: 20 }, () => createIncomeExpense(demo, input, OPSI)),
    );
    expect(hasil.filter((r) => r.ok)).toHaveLength(5);
    expect(hasil.filter((r) => !r.ok)).toEqual(Array(15).fill(PENUH));
    expect(await jumlahTransaksi(demo)).toBe(500);
  });

  it("biaya admin yang ditambahkan serentak ke beberapa transfer tidak melewati batas", async () => {
    const input = await transfer(0);
    const ids = await Promise.all(
      Array.from({ length: 8 }, async () => {
        const dibuat = await createTransfer(demo, input, OPSI);
        if (!dibuat.ok) throw new Error(dibuat.error);
        return dibuat.id;
      }),
    );
    await isiTransaksi(demo, 498);
    const hasil = await Promise.all(
      ids.map((id) => updateTransfer(demo, id, { ...input, fee: 2_500 }, OPSI)),
    );
    expect(hasil.filter((r) => r.ok)).toHaveLength(2);
    expect(await jumlahTransaksi(demo)).toBe(500);
  });

  it("user tetap tidak dibatasi", async () => {
    await insertDemoData(db, pemilik, HARI_INI);
    await isiTransaksi(pemilik, 500);
    const isi = Array.from({ length: 43 }, (_, i) => ({ ...akunBaru(`Akun ${i}`), userId: pemilik }));
    await db.insert(accounts).values(isi);
    expect(await createIncomeExpense(pemilik, await pengeluaran(pemilik), OPSI)).toEqual(BERHASIL);
    expect(await createAccount(pemilik, akunBaru("Ke-51"))).toEqual(BERHASIL);
  });
});
