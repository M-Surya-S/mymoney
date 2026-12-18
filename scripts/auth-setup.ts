// Membuat AUTH_PASSWORD_HASH dan SESSION_SECRET untuk .env.local.
// Pemakaian: npm run auth:setup  (password diketik tersembunyi)
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { hashPassword } from "../src/lib/password";

function askHidden(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  // Sembunyikan karakter yang diketik.
  const internal = rl as unknown as { _writeToOutput: (s: string) => void };
  let muted = false;
  internal._writeToOutput = (s) => {
    if (!muted) process.stdout.write(s);
  };
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const password = await askHidden("Password baru: ");
  if (password.length < 8) throw new Error("Password minimal 8 karakter.");
  const confirm = await askHidden("Ulangi password: ");
  if (password !== confirm) throw new Error("Password tidak sama.");

  const hash = await hashPassword(password);
  const secret = randomBytes(32).toString("base64url");

  console.log("\nSalin dua baris ini ke .env.local (ganti nilai lama):\n");
  console.log(`AUTH_PASSWORD_HASH=${hash}`);
  console.log(`SESSION_SECRET=${secret}`);
  console.log("\nMengganti SESSION_SECRET membuat semua sesi lama logout.");
}

main().catch((err: Error) => {
  console.error(err.message);
  process.exitCode = 1;
});
