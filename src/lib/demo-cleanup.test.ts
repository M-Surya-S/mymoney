import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { deleteExpiredDemos } from "./demo";
import { startDemoCleanup } from "./demo-cleanup";

vi.mock("./demo", () => ({ deleteExpiredDemos: vi.fn(async () => 0) }));

const MENIT = 60_000;

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.mocked(deleteExpiredDemos).mockClear();
});

it("membersihkan saat dinyalakan, lalu setiap 10 menit", async () => {
  startDemoCleanup();
  expect(deleteExpiredDemos).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(20 * MENIT);
  expect(deleteExpiredDemos).toHaveBeenCalledTimes(3);
  expect(console.log).not.toHaveBeenCalled();
});

it("mencatat jumlah demo yang dihapus", async () => {
  vi.mocked(deleteExpiredDemos).mockResolvedValueOnce(3);
  startDemoCleanup();
  await vi.advanceTimersByTimeAsync(0);
  expect(vi.mocked(console.log).mock.calls).toEqual([["3 demo kedaluwarsa dihapus."]]);
});

it("tetap mencoba lagi setelah gagal, dan mencatat sebabnya", async () => {
  // Drizzle membungkus error MySQL. Pesan luarnya hanya berisi query.
  vi.mocked(deleteExpiredDemos).mockRejectedValueOnce(
    new Error("Failed query: select ...", { cause: new Error("connect ECONNREFUSED") }),
  );
  startDemoCleanup();
  await vi.advanceTimersByTimeAsync(10 * MENIT);
  expect(deleteExpiredDemos).toHaveBeenCalledTimes(2);
  expect(vi.mocked(console.error).mock.calls).toEqual([
    ["Pembersihan demo gagal, dicoba lagi 10 menit kemudian: connect ECONNREFUSED"],
  ]);
});
