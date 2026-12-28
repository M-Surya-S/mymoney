import { addMonths } from "@/lib/date";
import type { db } from "./index";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  presets,
  transactions,
  type UserId,
} from "./schema";

const day = (month: string, d: number) => `${month}-${String(d).padStart(2, "0")}`;

/**
 * Isi data fiktif milik satu user: akun, pos, preset, dan transaksi bulan lalu
 * sampai `today` (YYYY-MM-DD). Dipakai tombol "Coba demo" dan `npm run db:demo`.
 * Koneksi dikirim dari luar supaya bisa berjalan di dalam database transaction.
 * Angkanya tidak boleh diambil dari data asli pemilik.
 */
export async function insertDemoData(
  client: Pick<typeof db, "insert">,
  userId: UserId,
  today: string,
): Promise<void> {
  const thisMonth = today.slice(0, 7);
  const lastMonth = addMonths(thisMonth, -1);
  // Hari di bulan ini, tapi tidak melewati hari ini.
  const thisMonthDay = (d: number) => day(thisMonth, Math.min(d, Number(today.slice(8, 10))));

  const openingDate = day(lastMonth, 1);
  const accountIds: Record<string, number> = {};
  const accountData = [
    { name: "BNI", type: "bank", openingBalance: 2_350_000 },
    { name: "SeaBank", type: "bank", openingBalance: 4_800_000 },
    { name: "Mandiri", type: "bank", openingBalance: 615_000 },
    { name: "DANA", type: "ewallet", openingBalance: 85_000 },
    { name: "GoPay", type: "ewallet", openingBalance: 42_000 },
    { name: "ShopeePay Later", type: "paylater", openingBalance: -360_000 },
    { name: "Tunai", type: "cash", openingBalance: 150_000 },
  ] as const;
  for (const [i, a] of accountData.entries()) {
    const [{ id }] = await client
      .insert(accounts)
      .values({ ...a, userId, openingDate, sortOrder: i + 1 })
      .$returningId();
    accountIds[a.name] = id;
  }

  const categoryIds: Record<string, number> = {};
  const categoryData = [
    { name: "Harian", kind: "expense" },
    { name: "Kiriman keluarga", kind: "expense" },
    { name: "Motor & lain-lain", kind: "expense" },
    { name: "Hobi", kind: "expense" },
    { name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG },
    { name: "Lain-lain", kind: "expense" },
    { name: "Gaji", kind: "income" },
    { name: "Pemasukan lain", kind: "income" },
  ] as const;
  for (const [i, c] of categoryData.entries()) {
    const [{ id }] = await client
      .insert(categories)
      .values({ ...c, userId, sortOrder: i + 1 })
      .$returningId();
    categoryIds[c.name] = id;
  }

  await client.insert(presets).values([
    { userId, name: "Makan siang", categoryId: categoryIds["Harian"], accountId: accountIds["Tunai"], sortOrder: 1 },
    { userId, name: "Bensin", categoryId: categoryIds["Motor & lain-lain"], accountId: accountIds["Tunai"], sortOrder: 2 },
    { userId, name: "Parkir", categoryId: categoryIds["Motor & lain-lain"], accountId: accountIds["Tunai"], amount: 2_000, sortOrder: 3 },
    { userId, name: "Kopi", categoryId: categoryIds["Harian"], accountId: accountIds["GoPay"], sortOrder: 4 },
  ]);

  type Kind = "income" | "expense";
  const entry = (date: string, type: Kind, amount: number, account: string, category: string, note: string | null) => ({
    userId,
    date,
    type,
    amount,
    accountId: accountIds[account],
    categoryId: categoryIds[category],
    note,
  });

  // Bulan lalu dan bulan ini, supaya dasbor dan riwayat sama-sama berisi.
  for (const month of [lastMonth, thisMonth]) {
    const d = month === thisMonth ? thisMonthDay : (n: number) => day(month, n);
    await client.insert(transactions).values([
      entry(d(1), "income", 3_500_000, "BNI", "Gaji", "Gaji bulanan"),
      entry(d(1), "expense", 750_000, "BNI", "Kiriman keluarga", null),
      entry(d(2), "expense", 25_000, "Tunai", "Harian", "Makan siang"),
      entry(d(3), "expense", 30_000, "Tunai", "Motor & lain-lain", "Bensin"),
      entry(d(4), "expense", 18_000, "GoPay", "Harian", "Kopi"),
      entry(d(5), "expense", 120_000, "Mandiri", "Hobi", "Buku"),
      entry(d(6), "income", 150_000, "DANA", "Pemasukan lain", "Jual barang bekas"),
      entry(d(7), "expense", 45_000, "Tunai", "Lain-lain", "Potong rambut"),
      entry(d(8), "expense", 22_000, "Tunai", "Harian", "Makan siang"),
      entry(d(9), "expense", 2_000, "Tunai", "Motor & lain-lain", "Parkir"),
    ]);

    // Transfer dengan biaya admin: dua baris yang tertaut lewat parent_id.
    const [{ id: transferId }] = await client
      .insert(transactions)
      .values({
        userId,
        date: d(2),
        type: "transfer",
        amount: 1_000_000,
        accountId: accountIds["BNI"],
        toAccountId: accountIds["SeaBank"],
        note: "Menabung",
      })
      .$returningId();
    await client.insert(transactions).values({
      userId,
      date: d(2),
      type: "expense",
      amount: 2_500,
      accountId: accountIds["BNI"],
      categoryId: categoryIds["Biaya admin"],
      parentId: transferId,
      note: "Biaya admin transfer ke SeaBank",
    });
    await client.insert(transactions).values({
      userId,
      date: d(5),
      type: "transfer",
      amount: 200_000,
      accountId: accountIds["SeaBank"],
      toAccountId: accountIds["Tunai"],
      note: "Tarik tunai",
    });
  }

  // Satu penyesuaian saldo di bulan lalu.
  await client.insert(transactions).values({
    userId,
    date: day(lastMonth, 28),
    type: "adjustment",
    amount: -7_000,
    accountId: accountIds["Tunai"],
    note: "Lupa catat parkir",
  });
}
