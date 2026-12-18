import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/db";
import { accounts, categories, presets } from "@/db/schema";
import { resetDb } from "@/test/db";
import type { PresetInput } from "@/lib/validation/preset";
import {
  createPreset,
  deletePreset,
  getPreset,
  listPresets,
  listQuickPresets,
  movePreset,
  updatePreset,
} from "./presets";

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

describe("kelola preset", () => {
  const input = (over: Partial<PresetInput> = {}): PresetInput => ({
    name: "Tahu",
    categoryId: harian,
    accountId: mandiri,
    amount: null,
    ...over,
  });
  const names = async () => (await listPresets()).map((p) => p.name);

  it("membuat preset di urutan terakhir dan menolak nama ganda", async () => {
    expect((await createPreset(input())).ok).toBe(true);
    expect((await createPreset(input({ name: "Bensin", amount: 20_000 }))).ok).toBe(true);
    expect(await names()).toEqual(["Tahu", "Bensin"]);
    expect(await createPreset(input())).toMatchObject({ ok: false, field: "name" });
  });

  it("menolak akun/pos yang diarsipkan untuk preset baru, tapi boleh dipertahankan saat diubah", async () => {
    const created = await createPreset(input());
    if (!created.ok) throw new Error("gagal membuat data tes");
    await db.update(accounts).set({ archivedAt: new Date() }).where(eq(accounts.id, mandiri));

    expect(await createPreset(input({ name: "Lain" }))).toMatchObject({ ok: false, field: "accountId" });
    expect(await updatePreset(created.id, input({ name: "Tahu goreng" }))).toEqual({ ok: true, id: created.id });
    expect((await getPreset(created.id))?.name).toBe("Tahu goreng");
  });

  it("mengubah, menghapus, dan memindah urutan", async () => {
    for (const name of ["A", "B", "C"]) await createPreset(input({ name }));
    const [a, b, c] = await listPresets();

    await movePreset(c.id, "up");
    expect(await names()).toEqual(["A", "C", "B"]);
    await movePreset(a.id, "up"); // sudah paling atas: tidak berubah
    await movePreset(a.id, "down");
    expect(await names()).toEqual(["C", "A", "B"]);

    expect(await updatePreset(b.id, input({ name: "B2", amount: 1_000 }))).toEqual({ ok: true, id: b.id });
    expect(await getPreset(b.id)).toMatchObject({ name: "B2", amount: 1_000 });

    expect(await deletePreset(b.id)).toEqual({ ok: true, id: b.id });
    expect(await deletePreset(b.id)).toMatchObject({ ok: false });
    expect(await names()).toEqual(["C", "A"]);
  });
});
