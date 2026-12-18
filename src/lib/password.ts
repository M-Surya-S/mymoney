import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// Hash password dengan scrypt bawaan Node.js (tanpa library tambahan).
// Format: "scrypt:N:r:p:<salt>:<hash>" (base64url). Sengaja tanpa "$" karena
// file .env diproses dotenv-expand, yang menganggap "$..." sebagai variabel.

const KEY_LENGTH = 64;
// Rekomendasi OWASP untuk scrypt: N=2^17, r=8, p=1 (~128 MiB memori per hash).
const DEFAULTS = { N: 2 ** 17, r: 8, p: 1 };

function deriveKey(password: string, salt: Buffer, opts: { N: number; r: number; p: number }) {
  const options: ScryptOptions = { ...opts, maxmem: 256 * 1024 * 1024 };
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, KEY_LENGTH, options, (err, key) => (err ? reject(err) : resolve(key))),
  );
}

export async function hashPassword(
  password: string,
  params: Partial<typeof DEFAULTS> = {},
): Promise<string> {
  const { N, r, p } = { ...DEFAULTS, ...params };
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt, { N, r, p });
  return ["scrypt", N, r, p, salt.toString("base64url"), key.toString("base64url")].join(":");
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const parts = stored.split(":");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [N, r, p] = parts.slice(1, 4).map(Number);
  if (![N, r, p].every((n) => Number.isInteger(n) && n > 0)) return false;

  const salt = Buffer.from(parts[4], "base64url");
  const expected = Buffer.from(parts[5], "base64url");
  if (salt.length === 0 || expected.length !== KEY_LENGTH) return false;

  try {
    const actual = await deriveKey(password, salt, { N, r, p });
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}
