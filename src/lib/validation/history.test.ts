import { describe, expect, it } from "vitest";
import { parseHistoryFilters, toHistoryQuery } from "./history";

const TODAY = "2026-12-18";

describe("parseHistoryFilters", () => {
  it("tanpa parameter: bulan ini, tanpa filter lain", () => {
    expect(parseHistoryFilters({}, TODAY)).toEqual({
      month: "2026-12",
      accountId: null,
      categoryId: null,
      type: null,
    });
  });

  it("membaca semua filter yang valid", () => {
    expect(
      parseHistoryFilters({ bulan: "2026-11", akun: "3", pos: "2", jenis: "expense" }, TODAY),
    ).toEqual({ month: "2026-11", accountId: 3, categoryId: 2, type: "expense" });
  });

  it("parameter tidak valid diabaikan, bukan error", () => {
    expect(
      parseHistoryFilters({ bulan: "2026-13", akun: "abc", pos: "-1", jenis: "hapus" }, TODAY),
    ).toEqual({ month: "2026-12", accountId: null, categoryId: null, type: null });
  });

  it("bulan setelah bulan ini kembali ke bulan ini", () => {
    expect(parseHistoryFilters({ bulan: "2027-01" }, TODAY).month).toBe("2026-12");
  });

  it("parameter ganda (array) memakai yang pertama", () => {
    expect(parseHistoryFilters({ akun: ["4", "5"] }, TODAY).accountId).toBe(4);
  });
});

describe("toHistoryQuery", () => {
  it("hanya filter yang terisi yang masuk ke URL", () => {
    expect(toHistoryQuery({ month: "2026-11", accountId: 3, categoryId: null, type: null })).toBe(
      "bulan=2026-11&akun=3",
    );
  });
});
