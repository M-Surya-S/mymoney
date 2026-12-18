import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password";

// N kecil supaya tes cepat; produksi memakai default yang lebih berat.
const FAST = { N: 2 ** 10 };

describe("password hash (scrypt)", () => {
  it("password yang benar lolos, yang salah ditolak", async () => {
    const hash = await hashPassword("rahasia-123", FAST);
    expect(await verifyPassword("rahasia-123", hash)).toBe(true);
    expect(await verifyPassword("rahasia-124", hash)).toBe(false);
  });

  it("hash tidak berisi password dan tidak memakai karakter $", async () => {
    // .env diproses dotenv-expand: tanda $ akan dianggap variabel.
    const hash = await hashPassword("rahasia-123", FAST);
    expect(hash).not.toContain("rahasia");
    expect(hash).not.toContain("$");
    expect(hash.startsWith("scrypt:")).toBe(true);
  });

  it("salt acak: hash dua kali berbeda", async () => {
    const a = await hashPassword("sama", FAST);
    const b = await hashPassword("sama", FAST);
    expect(a).not.toBe(b);
  });

  it("hash rusak dianggap tidak cocok, bukan error", async () => {
    for (const bad of ["", "scrypt", "bcrypt:1:2:3:x:y", "scrypt:abc:8:1:x:y"]) {
      expect(await verifyPassword("apa saja", bad)).toBe(false);
    }
  });
});
