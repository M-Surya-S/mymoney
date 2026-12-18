import { describe, expect, it } from "vitest";
import { formatRupiah, formatThousands, parseRupiah } from "./money";

describe("parseRupiah", () => {
  it("menerima angka dengan atau tanpa pemisah ribuan", () => {
    expect(parseRupiah("1.500.000")).toBe(1_500_000);
    expect(parseRupiah("1500000")).toBe(1_500_000);
    expect(parseRupiah(" Rp 25.000 ")).toBe(25_000);
    expect(parseRupiah("0")).toBe(0);
  });

  it("menolak input yang bukan nominal rupiah bulat", () => {
    for (const bad of ["", "  ", "abc", "1,5", "1.500,50", "-5.000", "12a", "1234567890123456"]) {
      expect(parseRupiah(bad)).toBeNull();
    }
  });
});

describe("formatRupiah", () => {
  it("memakai titik sebagai pemisah ribuan tanpa spasi setelah Rp", () => {
    expect(formatRupiah(1_500_000)).toBe("Rp1.500.000");
    expect(formatRupiah(0)).toBe("Rp0");
  });

  it("nominal negatif diberi tanda minus di depan", () => {
    expect(formatRupiah(-282_000)).toBe("-Rp282.000");
  });
});

describe("formatThousands", () => {
  it("memformat digit untuk kolom input", () => {
    expect(formatThousands("1500000")).toBe("1.500.000");
    expect(formatThousands("")).toBe("");
  });
});
