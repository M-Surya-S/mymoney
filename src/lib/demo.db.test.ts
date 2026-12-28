import { eq, isNotNull, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { db } from "@/db";
import { insertDemoData } from "@/db/demo-data";
import { accounts, categories, presets, transactions, users, type UserId } from "@/db/schema";
import { resetDb } from "@/test/db";
import { createDemo, deleteExpiredDemos } from "./demo";
import { RateLimiter } from "./rate-limiter";
import { listAccounts } from "./services/accounts";

// insertDemoData tetap yang asli; vi.fn hanya memungkinkan satu kegagalan buatan.
vi.mock("@/db/demo-data", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/db/demo-data")>();
  return { insertDemoData: vi.fn(original.insertDemoData) };
});

const SEKARANG = new Date("2026-12-28T04:00:00.750Z");

let pemilik: UserId;
let limiter: RateLimiter<"demo">;

beforeEach(async () => {
  pemilik = await resetDb();
  limiter = new RateLimiter(100, 60 * 60_000);
});

const demos = () => db.select().from(users).where(isNotNull(users.demoExpiresAt));

describe("createDemo", () => {
  it("membuat user demo 12 jam beserta data contohnya", async () => {
    const hasil = await createDemo(limiter, SEKARANG);
    const [demo] = await demos();
    expect(demo.username).toMatch(/^demo-[0-9a-f]{16}$/);
    expect(demo.passwordHash).toBeNull();
    expect(demo.demoExpiresAt).toEqual(new Date("2026-12-28T16:00:00Z"));
    expect(hasil).toEqual({ ok: true, userId: demo.id, expiresAt: demo.demoExpiresAt });
    expect(await listAccounts(demo.id)).toHaveLength(7);
  });

  it("tidak menyisakan user kalau pengisian data gagal", async () => {
    vi.mocked(insertDemoData).mockRejectedValueOnce(new Error("uji"));
    await expect(createDemo(limiter, SEKARANG)).rejects.toThrow("uji");
    expect(await demos()).toEqual([]);
  });

  it("demo ke-101 dalam satu jam ditolak, juga kalau dikirim serentak", async () => {
    for (let i = 0; i < 99; i++) limiter.attempt("demo", SEKARANG.getTime());
    const hasil = await Promise.all([1, 2, 3].map(() => createDemo(limiter, SEKARANG)));
    const ramai = { ok: false, error: "Demo sedang ramai. Coba lagi dalam 60 menit." };
    expect(hasil).toEqual([expect.objectContaining({ ok: true }), ramai, ramai]);
    expect(await demos()).toHaveLength(1);
  });
});

describe("deleteExpiredDemos", () => {
  const JAUH = new Date("2037-01-01");
  let lama: UserId;
  let baru: UserId;

  const buatDemo = async (now: Date) => {
    const demo = await createDemo(limiter, now);
    if (!demo.ok) throw new Error(demo.error);
    return demo.userId;
  };

  const semuaBaris = async (userId: UserId) => ({
    users: await db.select().from(users).where(eq(users.id, userId)),
    accounts: await db.select().from(accounts).where(eq(accounts.userId, userId)),
    categories: await db.select().from(categories).where(eq(categories.userId, userId)),
    presets: await db.select().from(presets).where(eq(presets.userId, userId)),
    transactions: await db.select().from(transactions).where(eq(transactions.userId, userId)),
  });

  beforeEach(async () => {
    await insertDemoData(db, pemilik, "2026-12-28");
    lama = await buatDemo(SEKARANG);
    baru = await buatDemo(new Date(SEKARANG.getTime() + 1_000));
  });

  it("menghapus demo yang waktunya habis beserta semua datanya, dan hanya itu", async () => {
    const milikPemilik = await semuaBaris(pemilik);
    const milikBaru = await semuaBaris(baru);

    expect(await deleteExpiredDemos(new Date(SEKARANG.getTime() + 12 * 3_600_000))).toBe(1);
    expect(await semuaBaris(lama)).toEqual({
      users: [],
      accounts: [],
      categories: [],
      presets: [],
      transactions: [],
    });
    expect(await semuaBaris(pemilik)).toEqual(milikPemilik);
    expect(await semuaBaris(baru)).toEqual(milikBaru);
  });

  it("pemilik tidak pernah terhapus", async () => {
    expect(await deleteExpiredDemos(JAUH)).toBe(2);
    const milikPemilik = await semuaBaris(pemilik);
    expect(milikPemilik.users).toHaveLength(1);
    expect(milikPemilik.transactions).toHaveLength(27);
  });

  it("dua pembersihan bersamaan tidak saling mengganggu", async () => {
    const jumlah = await Promise.all([deleteExpiredDemos(JAUH), deleteExpiredDemos(JAUH)]);
    expect(jumlah[0] + jumlah[1]).toBe(2);
    expect(await demos()).toEqual([]);
  });

  it("semua tabel yang punya user_id ikut dibersihkan", async () => {
    const [rows] = await db.execute(
      sql`SELECT table_name AS name FROM information_schema.columns
          WHERE table_schema = DATABASE() AND column_name = 'user_id' ORDER BY table_name`,
    );
    const names = (rows as unknown as { name: string }[]).map((row) => row.name);
    // Gagal kalau ada tabel baru: tambahkan ke deleteExpiredDemos(), lalu ke daftar ini.
    expect(names).toEqual(["accounts", "categories", "presets", "transactions"]);
  });
});
