import { describe, expect, it } from "vitest";
import { CategoryCreateSchema, CategoryUpdateSchema } from "./category";

describe("CategoryCreateSchema", () => {
  it("menerima nama dan jenis pos", () => {
    expect(CategoryCreateSchema.parse({ name: " Pulsa ", kind: "expense" })).toEqual({
      name: "Pulsa",
      kind: "expense",
    });
  });

  it("menolak nama kosong dan jenis yang tidak dikenal", () => {
    expect(CategoryCreateSchema.safeParse({ name: "", kind: "expense" }).success).toBe(false);
    expect(CategoryCreateSchema.safeParse({ name: "Pulsa", kind: "transfer" }).success).toBe(false);
  });
});

describe("CategoryUpdateSchema", () => {
  it("hanya nama yang bisa diubah", () => {
    expect(CategoryUpdateSchema.parse({ name: "Pulsa & data", kind: "income" })).toEqual({
      name: "Pulsa & data",
    });
  });
});
