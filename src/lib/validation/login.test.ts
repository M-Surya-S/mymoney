import { describe, expect, it } from "vitest";
import * as z from "zod";
import { LoginSchema, OwnerLoginSchema } from "./login";

describe("OwnerLoginSchema", () => {
  const cek = (username: string, password = "kuda-baterai") =>
    OwnerLoginSchema.safeParse({ username, password }).success;

  it("menerima username 3–30 karakter yang diizinkan", () => {
    for (const nama of ["abc", "surya.s_9-x", "Demo", "a".repeat(30)]) expect(cek(nama)).toBe(true);
  });

  it("menolak username yang terlalu pendek, terlalu panjang, atau memakai karakter lain", () => {
    for (const nama of ["", "ab", "a".repeat(31), "dua kata", "surya@x", "é-surya"]) {
      expect(cek(nama)).toBe(false);
    }
  });

  it("menolak awalan demo- karena dipakai user demo", () => {
    for (const nama of ["demo-saya", "DEMO-saya"]) expect(cek(nama)).toBe(false);
  });

  it("password minimal 12 karakter", () => {
    expect(cek("surya", "a".repeat(11))).toBe(false);
    expect(cek("surya", "a".repeat(12))).toBe(true);
  });
});

describe("LoginSchema", () => {
  it("membuang spasi di sekitar username, tetapi tidak di password", () => {
    expect(LoginSchema.parse({ username: " Surya ", password: " rahasia " })).toEqual({
      username: "Surya",
      password: " rahasia ",
    });
  });

  it("memberi pesan per kolom yang kosong", () => {
    const { error } = LoginSchema.safeParse({ username: " ", password: "" });
    expect(z.flattenError(error!).fieldErrors).toEqual({
      username: ["Username wajib diisi."],
      password: ["Password wajib diisi."],
    });
  });
});
