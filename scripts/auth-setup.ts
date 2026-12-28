// Menyimpan username dan password pemilik ke database, dan membuat
// SESSION_SECRET kalau belum ada. Tabelnya dibuat dulu dengan `npm run db:migrate`.
// Pemakaian: npm run auth:setup  (password diketik tersembunyi)
import "../src/db/load-env";
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { drizzle } from "drizzle-orm/mysql2";
import mysql from "mysql2/promise";
import type * as z from "zod";
import { getOwnerId, setOwnerLogin } from "../src/db/owner";
import { hashPassword } from "../src/lib/password";
import { OwnerLoginSchema } from "../src/lib/validation/login";

function ask(question: string, { hidden = false } = {}): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let muted = false;
  if (hidden) {
    // Sembunyikan karakter yang diketik.
    const internal = rl as unknown as { _writeToOutput: (s: string) => void };
    internal._writeToOutput = (s) => {
      if (!muted) process.stdout.write(s);
    };
  }
  return new Promise((resolve, reject) => {
    rl.question(question, (answer) => {
      resolve(answer);
      rl.close();
      if (hidden) process.stdout.write("\n");
    });
    // Ctrl+C atau Ctrl+D menutup readline tanpa jawaban. Setelah resolve(),
    // reject() ini tidak berpengaruh.
    rl.on("close", () => reject(new Error("\nDibatalkan. Tidak ada yang disimpan.")));
    muted = true;
  });
}

/** Isian yang sudah diperiksa, atau error dengan pesan pertamanya. */
function check(schema: z.ZodType<string>, value: string): string {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new Error(parsed.error.issues[0].message);
  return parsed.data;
}

/**
 * Pesan error yang aman ditampilkan. Pesan dari Drizzle berisi query beserta
 * parameternya, termasuk hash password, jadi yang dipakai pesan MySQL-nya.
 */
function describeError(err: Error): string {
  const { cause } = err;
  if (!(cause instanceof Error)) return err.message;
  const noTable = "code" in cause && cause.code === "ER_NO_SUCH_TABLE";
  const hint = noTable ? " Jalankan `npm run db:migrate` dulu." : "";
  return `Database menolak: ${cause.message}.${hint}`;
}

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL belum diisi. Salin .env.example ke .env.local.");
  const { host, pathname } = new URL(databaseUrl);
  console.log(`Database: ${pathname.slice(1)} di ${host}\n`);

  const connection = await mysql.createConnection({ uri: databaseUrl, timezone: "+08:00" });
  try {
    const db = drizzle({ client: connection });
    // Pastikan tabelnya siap sebelum pemilik repot mengetik password.
    await getOwnerId(db);

    const username = check(OwnerLoginSchema.shape.username, await ask("Username: "));
    const password = check(
      OwnerLoginSchema.shape.password,
      await ask("Password baru: ", { hidden: true }),
    );
    const confirm = await ask("Ulangi password: ", { hidden: true });
    if (password !== confirm) throw new Error("Password tidak sama.");

    await setOwnerLogin(db, { username, passwordHash: await hashPassword(password) });
    console.log(`\nTersimpan. Login dengan username "${username}" dan password baru.`);
  } finally {
    await connection.end();
  }

  if ((process.env.SESSION_SECRET ?? "").length >= 32) {
    console.log(
      "Sesi yang sedang aktif tidak ikut keluar. Untuk mengeluarkan semua perangkat, ganti SESSION_SECRET di .env.local.",
    );
  } else {
    console.log("\nSalin baris ini ke .env.local:\n");
    console.log(`SESSION_SECRET=${randomBytes(32).toString("base64url")}`);
  }
}

main().catch((err: Error) => {
  console.error(describeError(err));
  process.exitCode = 1;
});
