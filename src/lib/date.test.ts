import { describe, expect, it } from "vitest";
import { todayInWITA } from "./date";

describe("todayInWITA", () => {
  it("memakai tanggal WITA (UTC+8), bukan UTC", () => {
    // 15:59 UTC = 23:59 WITA, masih tanggal 18
    expect(todayInWITA(new Date("2026-12-18T15:59:00Z"))).toBe("2026-12-18");
    // 16:00 UTC = 00:00 WITA, sudah tanggal 19
    expect(todayInWITA(new Date("2026-12-18T16:00:00Z"))).toBe("2026-12-19");
  });
});
