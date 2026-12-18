import { describe, expect, it } from "vitest";
import { transactionsToCsv } from "./transactions-csv";

const base = { note: null, parentId: null, toAccountName: null, categoryName: null };

describe("transactionsToCsv", () => {
  it("header, urutan terlama di atas, dan kolom kosong untuk nilai null", () => {
    const csv = transactionsToCsv([
      { ...base, id: 3, date: "2026-12-18", type: "expense", amount: 400, accountName: "SeaBank", categoryName: "Biaya admin", parentId: 2 },
      { ...base, id: 2, date: "2026-12-18", type: "transfer", amount: 10_000, accountName: "SeaBank", toAccountName: "DANA" },
      { ...base, id: 1, date: "2026-12-01", type: "adjustment", amount: -600, accountName: "DANA", note: "cek saldo" },
    ]);

    expect(csv.split("\r\n")).toEqual([
      "\uFEFFTanggal;Jenis;Nominal;Akun;Akun tujuan;Pos;Catatan;ID;ID transfer induk",
      "2026-12-01;Penyesuaian saldo;-600;DANA;;;cek saldo;1;",
      "2026-12-18;Transfer;10000;SeaBank;DANA;;;2;",
      "2026-12-18;Pengeluaran;400;SeaBank;;Biaya admin;;3;2",
      "",
    ]);
  });
});
