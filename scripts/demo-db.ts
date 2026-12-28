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
import { insertDemoData } from "../src/db/demo-data";
import { getOwnerId, setOwnerLogin } from "../src/db/owner";
import { users } from "../src/db/schema";
import { todayInWITA } from "../src/lib/date";
import { hashPassword } from "../src/lib/password";
import { DEMO_LOGIN } from "./demo-login";

const DEMO_DATABASE = "mymoney_demo";

// Pakai server MySQL yang sama dengan DATABASE_URL, tapi database lain.
const baseUrl = new URL(process.env.DATABASE_URL ?? "mysql://root@127.0.0.1:3306/mymoney");
const serverUrl = new URL(baseUrl);
serverUrl.pathname = "/";
const demoUrl = new URL(baseUrl);
demoUrl.pathname = `/${DEMO_DATABASE}`;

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

    await insertDemoData(db, userId, todayInWITA());
  } finally {
    await connection.end();
  }

  console.log(`Database demo "${DEMO_DATABASE}" siap (data fiktif, bulan lalu dan bulan ini).`);
  console.log(`Login: ${DEMO_LOGIN.username} / ${DEMO_LOGIN.password}`);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
