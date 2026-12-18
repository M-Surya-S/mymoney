import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, presets } from "@/db/schema";
import { resetDb } from "@/test/db";
import { listQuickPresets } from "./presets";

let mandiri: number;
let harian: number;

beforeEach(async () => {
  await resetDb();
  [{ id: mandiri }] = await db
    .insert(accounts)
    .values({ name: "Mandiri", type: "bank", openingDate: "2026-12-01" })
    .$returningId();
  [{ id: harian }] = await db.insert(categories).values({ name: "Harian", kind: "expense" }).$returningId();
});

describe("listQuickPresets", () => {
  it("urut sort_order, membawa jenis dari pos-nya", async () => {
    const [{ id: gaji }] = await db.insert(categories).values({ name: "Gaji", kind: "income" }).$returningId();
    await db.insert(presets).values([
      { name: "Bensin", categoryId: harian, accountId: mandiri, sortOrder: 2 },
      { name: "Tahu", categoryId: harian, accountId: mandiri, amount: 5_000, sortOrder: 1 },
      { name: "Gajian", categoryId: gaji, accountId: mandiri, sortOrder: 3 },
    ]);

    expect(await listQuickPresets()).toEqual([
      { id: expect.any(Number), name: "Tahu", kind: "expense", categoryId: harian, accountId: mandiri, amount: 5_000 },
      { id: expect.any(Number), name: "Bensin", kind: "expense", categoryId: harian, accountId: mandiri, amount: null },
      { id: expect.any(Number), name: "Gajian", kind: "income", categoryId: gaji, accountId: mandiri, amount: null },
    ]);
  });

  it("preset dengan akun atau pos yang diarsipkan tidak ditampilkan", async () => {
    const [{ id: lama }] = await db
      .insert(accounts)
      .values({ name: "Lama", type: "bank", openingDate: "2026-12-01", archivedAt: new Date() })
      .$returningId();
    const [{ id: hobi }] = await db
      .insert(categories)
      .values({ name: "Hobi", kind: "expense", archivedAt: new Date() })
      .$returningId();
    await db.insert(presets).values([
      { name: "Tahu", categoryId: harian, accountId: mandiri },
      { name: "Akun lama", categoryId: harian, accountId: lama },
      { name: "Pos lama", categoryId: hobi, accountId: mandiri },
    ]);

    expect((await listQuickPresets()).map((p) => p.name)).toEqual(["Tahu"]);
  });
});
