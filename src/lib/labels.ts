import type { AccountType, CategoryKind } from "@/db/schema";

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  bank: "Bank",
  ewallet: "E-wallet",
  paylater: "Paylater",
  cash: "Tunai",
};

export const CATEGORY_KIND_LABELS: Record<CategoryKind, string> = {
  expense: "Pengeluaran",
  income: "Pemasukan",
};
