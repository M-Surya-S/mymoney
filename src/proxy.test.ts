import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UserId } from "@/db/schema";
import { SESSION_COOKIE, createSessionToken } from "@/lib/session-token";
import { proxy } from "./proxy";

const SECRET = "s".repeat(40);
const TOKEN = createSessionToken(7 as UserId, SECRET, new Date(Date.now() + 60_000));
const DITERUSKAN = { tujuan: null, setCookie: null };

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", SECRET);
});

function kirim(path: string, { token, method }: { token?: string; method?: string } = {}) {
  const headers = token ? { cookie: `${SESSION_COOKIE}=${token}` } : undefined;
  const response = proxy(new NextRequest(`http://localhost${path}`, { method, headers }));
  return {
    tujuan: response.headers.get("location")?.replace("http://localhost", "") ?? null,
    setCookie: response.headers.get("set-cookie"),
  };
}

describe("proxy", () => {
  it("tanpa sesi, halaman dialihkan ke login dan halaman login terbuka", () => {
    expect(kirim("/riwayat").tujuan).toBe("/login");
    expect(kirim("/riwayat", { token: `${TOKEN}x` }).tujuan).toBe("/login");
    expect(kirim("/login")).toEqual(DITERUSKAN);
  });

  it("dengan sesi, halaman terbuka dan halaman login dialihkan ke Dasbor", () => {
    expect(kirim("/riwayat", { token: TOKEN })).toEqual(DITERUSKAN);
    expect(kirim("/login", { token: TOKEN }).tujuan).toBe("/");
  });

  it("/login?sesi=habis selalu terbuka dan tidak menghapus cookie", () => {
    expect(kirim("/login?sesi=habis", { token: TOKEN })).toEqual(DITERUSKAN);
  });

  it("Server Action (POST) diteruskan supaya requireAuth() yang mengalihkan", () => {
    expect(kirim("/catat", { method: "POST" })).toEqual(DITERUSKAN);
    expect(kirim("/login", { method: "POST", token: TOKEN })).toEqual(DITERUSKAN);
  });
});
