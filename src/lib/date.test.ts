import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  formatBulan,
  formatHari,
  formatSisaWaktu,
  formatTanggal,
  isValidIsoDate,
  monthRange,
  todayInWITA,
} from "./date";

describe("addDays", () => {
  it("menambah/mengurangi hari, termasuk lintas bulan dan tahun", () => {
    expect(addDays("2026-12-18", -1)).toBe("2026-12-17");
    expect(addDays("2027-01-01", -1)).toBe("2026-12-31");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });
});

describe("formatTanggal", () => {
  it("memakai format tanggal Indonesia", () => {
    expect(formatTanggal("2026-12-18")).toBe("18 Des 2026");
    expect(formatTanggal("2027-01-01")).toBe("1 Jan 2027");
  });
});

describe("isValidIsoDate", () => {
  it("hanya menerima tanggal YYYY-MM-DD yang benar-benar ada", () => {
    expect(isValidIsoDate("2026-12-18")).toBe(true);
    expect(isValidIsoDate("2028-02-29")).toBe(true);
    for (const bad of ["", "2026-13-01", "2026-02-30", "2027-02-29", "18-12-2026", "2026-1-5"]) {
      expect(isValidIsoDate(bad)).toBe(false);
    }
  });
});

describe("todayInWITA", () => {
  it("memakai tanggal WITA (UTC+8), bukan UTC", () => {
    // 15:59 UTC = 23:59 WITA, masih tanggal 18
    expect(todayInWITA(new Date("2026-12-18T15:59:00Z"))).toBe("2026-12-18");
    // 16:00 UTC = 00:00 WITA, sudah tanggal 19
    expect(todayInWITA(new Date("2026-12-18T16:00:00Z"))).toBe("2026-12-19");
  });
});

describe("monthRange", () => {
  it("awal bulan sampai awal bulan berikutnya, termasuk pergantian tahun", () => {
    expect(monthRange("2026-12-18")).toEqual({ start: "2026-12-01", end: "2027-01-01" });
    expect(monthRange("2026-02-28")).toEqual({ start: "2026-02-01", end: "2026-03-01" });
  });
});

describe("formatBulan", () => {
  it("nama bulan dalam bahasa Indonesia", () => {
    expect(formatBulan("2026-12-18")).toBe("Desember 2026");
  });
});

describe("addMonths", () => {
  it("menggeser bulan 'YYYY-MM', termasuk pergantian tahun", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2026-01", -1)).toBe("2025-12");
  });
});

describe("formatSisaWaktu", () => {
  const MENIT = 60_000;
  const JAM = 60 * MENIT;

  it.each([
    [12 * JAM, "12 jam"],
    [12 * JAM - 1_000, "12 jam"], // dibulatkan ke atas per menit
    [11 * JAM + 45 * MENIT, "11 jam 45 menit"],
    [59 * MENIT, "59 menit"],
    [1, "1 menit"],
    [0, null],
    [-5 * MENIT, null],
  ])("%i ms menjadi %s", (ms, teks) => {
    expect(formatSisaWaktu(ms)).toBe(teks);
  });
});

describe("formatHari", () => {
  it("nama hari + tanggal", () => {
    expect(formatHari("2026-12-18")).toBe("Jumat, 18 Des 2026");
  });
});
