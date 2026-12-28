// Membuat database demo `mymoney_demo` berisi data fiktif, untuk screenshot
// README dan mencoba aplikasi tanpa menyentuh data asli di `mymoney`.
//
//   npm run db:demo
//   DATABASE_URL=mysql://root@127.0.0.1:3306/mymoney_demo npm run dev
//
// Database demo dihapus dan dibuat ulang setiap kali script ini dijalankan.
import "../src/db/load-env";
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { migrate } from "drizzle-orm/mysql2/migrator";
import mysql from "mysql2/promise";
import { getOwnerId, setOwnerLogin } from "../src/db/owner";
import {
  ADMIN_FEE_SLUG,
  accounts,
  categories,
  presets,
  transactions,
  users,
} from "../src/db/schema";
import { addMonths, todayInWITA } from "../src/lib/date";
import { hashPassword } from "../src/lib/password";
import { DEMO_LOGIN } from "./demo-login";

const DEMO_DATABASE = "mymoney_demo";

// Pakai server MySQL yang sama dengan DATABASE_URL, tapi database lain.
const baseUrl = new URL(process.env.DATABASE_URL ?? "mysql://root@127.0.0.1:3306/mymoney");
const serverUrl = new URL(baseUrl);
serverUrl.pathname = "/";
const demoUrl = new URL(baseUrl);
demoUrl.pathname = `/${DEMO_DATABASE}`;

const today = todayInWITA();
const thisMonth = today.slice(0, 7);
const lastMonth = addMonths(thisMonth, -1);
const day = (month: string, d: number) => `${month}-${String(d).padStart(2, "0")}`;
// Hari di bulan ini, tapi tidak melewati hari ini.
const thisMonthDay = (d: number) => day(thisMonth, Math.min(d, Number(today.slice(8, 10))));

async function main() {
  const admin = await mysql.createConnection(serverUrl.toString());
  try {
    await admin.query(`DROP DATABASE IF EXISTS \`${DEMO_DATABASE}\``);
    await admin.query(
      `CREATE DATABASE \`${DEMO_DATABASE}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci`,
    );
  } finally {
    await admin.end();
  }

  const connection = await mysql.createConnection({ uri: demoUrl.toString(), timezone: "+08:00" });
  try {
    const db = drizzle({ client: connection });
    await migrate(db, { migrationsFolder: "./drizzle" });

    // Cookie sesi hanya berisi id user, dan SESSION_SECRET database demo sama
    // dengan aplikasi asli. Kalau id pemiliknya juga sama (1), login demo yang
    // password-nya tertulis di README ikut membuka data asli. Karena itu id di
    // sini dibuat sangat besar, sehingga tidak ada di database asli.
    await db.update(users).set({ id: sql`${users.id} + 1000000000` });
    const userId = await getOwnerId(db);
    await setOwnerLogin(db, {
      username: DEMO_LOGIN.username,
      passwordHash: await hashPassword(DEMO_LOGIN.password),
    });

    const openingDate = day(lastMonth, 1);
    const accountIds: Record<string, number> = {};
    const accountData = [
      { name: "BNI", type: "bank", openingBalance: 2_350_000 },
      { name: "SeaBank", type: "bank", openingBalance: 4_800_000 },
      { name: "Mandiri", type: "bank", openingBalance: 615_000 },
      { name: "DANA", type: "ewallet", openingBalance: 85_000 },
      { name: "GoPay", type: "ewallet", openingBalance: 42_000 },
      { name: "ShopeePay Later", type: "paylater", openingBalance: -282_000 },
      { name: "Tunai", type: "cash", openingBalance: 150_000 },
    ] as const;
    for (const [i, a] of accountData.entries()) {
      const [{ id }] = await db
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
      const [{ id }] = await db
        .insert(categories)
        .values({ ...c, userId, sortOrder: i + 1 })
        .$returningId();
      categoryIds[c.name] = id;
    }

    await db.insert(presets).values([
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
      await db.insert(transactions).values([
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
      const [{ id: transferId }] = await db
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
      await db.insert(transactions).values({
        userId,
        date: d(2),
        type: "expense",
        amount: 2_500,
        accountId: accountIds["BNI"],
        categoryId: categoryIds["Biaya admin"],
        parentId: transferId,
        note: "Biaya admin transfer ke SeaBank",
      });
      await db.insert(transactions).values({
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
    await db.insert(transactions).values({
      userId,
      date: day(lastMonth, 28),
      type: "adjustment",
      amount: -7_000,
      accountId: accountIds["Tunai"],
      note: "Lupa catat parkir",
    });
  } finally {
    await connection.end();
  }

  console.log(`Database demo "${DEMO_DATABASE}" siap (data fiktif, bulan ${lastMonth} dan ${thisMonth}).`);
  console.log(`Login: ${DEMO_LOGIN.username} / ${DEMO_LOGIN.password}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
