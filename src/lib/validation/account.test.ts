import { describe, expect, it } from "vitest";
import { AccountInputSchema } from "./account";

const base = { name: "BNI", type: "bank", openingAmount: "1.500.000", openingDate: "2026-12-18" };

describe("AccountInputSchema", () => {
  it("mengubah nominal teks menjadi angka", () => {
    const result = AccountInputSchema.parse(base);
    expect(result).toEqual({
      name: "BNI",
      type: "bank",
      openingBalance: 1_500_000,
      openingDate: "2026-12-18",
    });
  });

  it("paylater: sisa utang diisi positif, disimpan negatif", () => {
    const result = AccountInputSchema.parse({ ...base, type: "paylater", openingAmount: "282.000" });
    expect(result.openingBalance).toBe(-282_000);
  });

  it("paylater dengan utang 0 disimpan sebagai 0, bukan -0", () => {
    const result = AccountInputSchema.parse({ ...base, type: "paylater", openingAmount: "0" });
    expect(Object.is(result.openingBalance, 0)).toBe(true);
  });

  it("nama di-trim dan wajib diisi", () => {
    expect(AccountInputSchema.parse({ ...base, name: "  Mandiri " }).name).toBe("Mandiri");
    expect(AccountInputSchema.safeParse({ ...base, name: "   " }).success).toBe(false);
  });

  it("menolak jenis, nominal, dan tanggal yang tidak valid", () => {
    expect(AccountInputSchema.safeParse({ ...base, type: "kripto" }).success).toBe(false);
    expect(AccountInputSchema.safeParse({ ...base, openingAmount: "abc" }).success).toBe(false);
    expect(AccountInputSchema.safeParse({ ...base, openingDate: "2026-02-30" }).success).toBe(false);
  });
});
