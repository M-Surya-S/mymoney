// Data awal dari PRD. Aman dijalankan berulang: data yang sudah ada
// (dicocokkan lewat nama) tidak ditimpa, jadi saldo awal yang sudah
// diubah tetap aman.
import "./load-env";
import { eq, sql } from "drizzle-orm";
import { todayInWITA } from "../lib/date";
import { db, pool } from "./index";
import { getOwnerId } from "./owner";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  presets,
  type AccountType,
  type CategoryKind,
} from "./schema";

const today = todayInWITA();

const ACCOUNTS: { name: string; type: AccountType; openingBalance: number }[] = [
  { name: "BNI", type: "bank", openingBalance: 0 },
  { name: "SeaBank", type: "bank", openingBalance: 0 },
  { name: "Mandiri", type: "bank", openingBalance: 0 },
  { name: "BRI", type: "bank", openingBalance: 0 },
  { name: "DANA", type: "ewallet", openingBalance: 0 },
  { name: "GoPay", type: "ewallet", openingBalance: 0 },
  { name: "Doomo", type: "ewallet", openingBalance: 0 },
  { name: "ShopeePay", type: "ewallet", openingBalance: 0 },
  // Sisa cicilan 2 × Rp141.000
  { name: "ShopeePay Later", type: "paylater", openingBalance: -282_000 },
  { name: "Tunai", type: "cash", openingBalance: 0 },
];

const CATEGORIES: { name: string; kind: CategoryKind; slug?: string }[] = [
  { name: "Kiriman Ibu", kind: "expense" },
  { name: "Harian", kind: "expense" },
  { name: "Motor & lain-lain", kind: "expense" },
  { name: "Hobi", kind: "expense" },
  { name: "Biaya admin", kind: "expense", slug: ADMIN_FEE_SLUG },
  { name: "Lain-lain", kind: "expense" },
  { name: "Gaji magang", kind: "income" },
  { name: "Pemasukan lain", kind: "income" },
];

const PRESETS = [
  { name: "Tahu", category: "Harian", account: "Mandiri" },
  { name: "Bensin", category: "Motor & lain-lain", account: "Mandiri" },
];

async function main() {
  await db.transaction(async (tx) => {
    const userId = await getOwnerId(tx);

    // ON DUPLICATE KEY UPDATE id = id → baris yang sudah ada dibiarkan.
    await tx
      .insert(accounts)
      .values(ACCOUNTS.map((a, i) => ({ ...a, userId, openingDate: today, sortOrder: i + 1 })))
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

    await tx
      .insert(categories)
      .values(CATEGORIES.map((c, i) => ({ ...c, userId, sortOrder: i + 1 })))
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });

    // Hanya akun dan pos milik user ini: user lain boleh punya nama yang sama.
    const accountRows = await tx
      .select({ id: accounts.id, name: accounts.name })
      .from(accounts)
      .where(eq(accounts.userId, userId));
    const categoryRows = await tx
      .select({ id: categories.id, name: categories.name, kind: categories.kind })
      .from(categories)
      .where(eq(categories.userId, userId));

    const accountId = (name: string) => {
      const row = accountRows.find((r) => r.name === name);
      if (!row) throw new Error(`Akun "${name}" tidak ditemukan`);
      return row.id;
    };
    const expenseCategoryId = (name: string) => {
      const row = categoryRows.find((r) => r.name === name && r.kind === "expense");
      if (!row) throw new Error(`Pos "${name}" tidak ditemukan`);
      return row.id;
    };

    await tx
      .insert(presets)
      .values(
        PRESETS.map((p, i) => ({
          userId,
          name: p.name,
          categoryId: expenseCategoryId(p.category),
          accountId: accountId(p.account),
          sortOrder: i + 1,
        })),
      )
      .onDuplicateKeyUpdate({ set: { id: sql`id` } });
  });

  console.log(
    `Seed selesai: ${ACCOUNTS.length} akun, ${CATEGORIES.length} pos, ${PRESETS.length} preset.`,
  );
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
