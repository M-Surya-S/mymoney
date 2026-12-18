import { describe, expect, it } from "vitest";
import { calculateBalance, type BalanceTransaction } from "./balance";

const BNI = 1;
const MANDIRI = 2;
const PAYLATER = 3;

function tx(t: BalanceTransaction): BalanceTransaction {
  return t;
}

describe("calculateBalance", () => {
  it("tanpa transaksi, saldo = saldo awal", () => {
    expect(calculateBalance(BNI, 500_000, [])).toBe(500_000);
  });

  it("pemasukan menambah dan pengeluaran mengurangi saldo", () => {
    const txs = [
      tx({ type: "income", amount: 4_300_000, accountId: BNI, toAccountId: null }),
      tx({ type: "expense", amount: 25_000, accountId: BNI, toAccountId: null }),
    ];
    expect(calculateBalance(BNI, 0, txs)).toBe(4_275_000);
  });

  it("mengabaikan transaksi milik akun lain", () => {
    const txs = [tx({ type: "income", amount: 100_000, accountId: MANDIRI, toAccountId: null })];
    expect(calculateBalance(BNI, 10_000, txs)).toBe(10_000);
  });

  it("transfer mengurangi akun asal dan menambah akun tujuan", () => {
    const txs = [tx({ type: "transfer", amount: 850_000, accountId: BNI, toAccountId: MANDIRI })];
    expect(calculateBalance(BNI, 1_000_000, txs)).toBe(150_000);
    expect(calculateBalance(MANDIRI, 0, txs)).toBe(850_000);
  });

  it("transfer dengan biaya admin: total saldo hanya berkurang sebesar biaya admin", () => {
    const txs = [
      tx({ type: "transfer", amount: 850_000, accountId: BNI, toAccountId: MANDIRI }),
      // biaya admin = expense terpisah dari akun asal
      tx({ type: "expense", amount: 2_500, accountId: BNI, toAccountId: null }),
    ];
    const bni = calculateBalance(BNI, 1_000_000, txs);
    const mandiri = calculateBalance(MANDIRI, 0, txs);
    expect(bni).toBe(147_500);
    expect(mandiri).toBe(850_000);
    expect(bni + mandiri).toBe(1_000_000 - 2_500);
  });

  it("penyesuaian saldo bisa positif atau negatif", () => {
    const txs = [
      tx({ type: "adjustment", amount: 1_000, accountId: BNI, toAccountId: null }),
      tx({ type: "adjustment", amount: -3_000, accountId: BNI, toAccountId: null }),
    ];
    expect(calculateBalance(BNI, 10_000, txs)).toBe(8_000);
  });

  it("paylater: bayar cicilan mengurangi utang, belanja menambah utang", () => {
    const txs = [
      tx({ type: "transfer", amount: 141_000, accountId: BNI, toAccountId: PAYLATER }),
      tx({ type: "expense", amount: 50_000, accountId: PAYLATER, toAccountId: null }),
    ];
    expect(calculateBalance(PAYLATER, -282_000, txs)).toBe(-191_000);
  });
});
