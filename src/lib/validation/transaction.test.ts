import { describe, expect, it } from "vitest";
import { AdjustmentSchema, IncomeExpenseSchema, TransferSchema } from "./transaction";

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

describe("TransferSchema", () => {
  const transfer = {
    amount: "850.000",
    fromAccountId: "1",
    toAccountId: "3",
    fee: "",
    date: "2026-12-18",
    note: "",
  };

  it("biaya admin kosong menjadi 0", () => {
    expect(TransferSchema.parse(transfer)).toEqual({
      amount: 850_000,
      fromAccountId: 1,
      toAccountId: 3,
      fee: 0,
      date: "2026-12-18",
      note: null,
    });
  });

  it("biaya admin diisi", () => {
    expect(TransferSchema.parse({ ...transfer, fee: "2.500" }).fee).toBe(2_500);
  });

  it("akun asal dan tujuan harus berbeda", () => {
    const result = TransferSchema.safeParse({ ...transfer, toAccountId: "1" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["toAccountId"],
      message: "Akun tujuan harus berbeda dari akun asal.",
    });
  });

  it("menolak nominal 0 dan biaya admin tidak valid", () => {
    expect(TransferSchema.safeParse({ ...transfer, amount: "0" }).success).toBe(false);
    expect(TransferSchema.safeParse({ ...transfer, fee: "abc" }).success).toBe(false);
  });
});

describe("AdjustmentSchema", () => {
  it("menerima saldo asli 0 dan catatan kosong", () => {
    expect(AdjustmentSchema.parse({ actualAmount: "0", note: "" })).toEqual({ actualAmount: 0, note: null });
    expect(AdjustmentSchema.parse({ actualAmount: "1.250.000", note: "cek m-banking" }).actualAmount).toBe(
      1_250_000,
    );
  });

  it("menolak isian yang bukan nominal", () => {
    expect(AdjustmentSchema.safeParse({ actualAmount: "", note: "" }).success).toBe(false);
    expect(AdjustmentSchema.safeParse({ actualAmount: "-5000", note: "" }).success).toBe(false);
  });
});
