import { describe, expect, it } from "vitest";
import { PresetSchema } from "./preset";

const valid = { name: " Tahu ", categoryId: "2", accountId: "10", amount: "" };

describe("PresetSchema", () => {
  it("nominal kosong menjadi null", () => {
    expect(PresetSchema.parse(valid)).toEqual({ name: "Tahu", categoryId: 2, accountId: 10, amount: null });
  });

  it("nominal diisi dibaca sebagai rupiah", () => {
    expect(PresetSchema.parse({ ...valid, amount: "5.000" }).amount).toBe(5_000);
  });

  it("menolak nama kosong, nominal 0, dan pos/akun yang belum dipilih", () => {
    expect(PresetSchema.safeParse({ ...valid, name: " " }).success).toBe(false);
    expect(PresetSchema.safeParse({ ...valid, amount: "0" }).success).toBe(false);
    expect(PresetSchema.safeParse({ ...valid, categoryId: "" }).success).toBe(false);
    expect(PresetSchema.safeParse({ ...valid, accountId: "" }).success).toBe(false);
  });
});
