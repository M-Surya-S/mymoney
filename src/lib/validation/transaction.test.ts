import { describe, expect, it } from "vitest";
import { IncomeExpenseSchema } from "./transaction";

const base = {
  type: "expense",
  amount: "25.000",
  accountId: "3",
  categoryId: "2",
  date: "2026-12-18",
  note: "",
};

describe("IncomeExpenseSchema", () => {
  it("mengubah isian form menjadi data transaksi", () => {
    expect(IncomeExpenseSchema.parse(base)).toEqual({
      type: "expense",
      amount: 25_000,
      accountId: 3,
      categoryId: 2,
      date: "2026-12-18",
      note: null,
    });
  });

  it("catatan di-trim; kosong menjadi null", () => {
    expect(IncomeExpenseSchema.parse({ ...base, note: "  tahu + tepung " }).note).toBe("tahu + tepung");
    expect(IncomeExpenseSchema.parse({ ...base, note: "   " }).note).toBeNull();
  });

  it("nominal harus lebih dari 0", () => {
    const result = IncomeExpenseSchema.safeParse({ ...base, amount: "0" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].message).toBe("Nominal harus lebih dari 0.");
  });

  it("menolak jenis selain pemasukan/pengeluaran", () => {
    for (const type of ["transfer", "adjustment", ""]) {
      expect(IncomeExpenseSchema.safeParse({ ...base, type }).success).toBe(false);
    }
  });

  it("akun dan pos wajib dipilih", () => {
    const result = IncomeExpenseSchema.safeParse({ ...base, accountId: "", categoryId: "abc" });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path[0]);
    expect(paths).toEqual(expect.arrayContaining(["accountId", "categoryId"]));
  });

  it("menolak tanggal tidak valid dan catatan lebih dari 255 karakter", () => {
    expect(IncomeExpenseSchema.safeParse({ ...base, date: "2026-02-30" }).success).toBe(false);
    expect(IncomeExpenseSchema.safeParse({ ...base, note: "x".repeat(256) }).success).toBe(false);
  });
});
