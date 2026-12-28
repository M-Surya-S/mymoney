import "server-only";
import { and, asc, count, eq, max, or } from "drizzle-orm";
import { db } from "@/db";
import { accounts, presets, transactions, type UserId } from "@/db/schema";
import { demoLimitError } from "@/lib/demo-limit";
import type { AccountInput } from "@/lib/validation/account";
import { isDuplicateKeyError, type ServiceResult } from "./result";

// Logika data akun tanpa urusan HTTP/form, jadi bisa dites langsung ke DB.
// Pemanggil (Server Action/halaman) wajib cek login dulu dengan requireAuth(),
// lalu meneruskan id user-nya. Akun milik user lain dianggap tidak ada.

const DUPLICATE_NAME = { ok: false, field: "name", error: "Nama akun sudah dipakai." } as const;
const NOT_FOUND = { ok: false, error: "Akun tidak ditemukan." } as const;

/** Baris dengan id itu, hanya kalau milik user ini. */
const owned = (userId: UserId, id: number) => and(eq(accounts.userId, userId), eq(accounts.id, id));

export function listAccounts(userId: UserId) {
  return db
    .select()
    .from(accounts)
    .where(eq(accounts.userId, userId))
    .orderBy(asc(accounts.sortOrder), asc(accounts.id));
}

export async function getAccount(userId: UserId, id: number) {
  const [row] = await db.select().from(accounts).where(owned(userId, id));
  return row ?? null;
}

export async function getAccountUsage(userId: UserId, id: number) {
  const [[tx], [preset]] = await Promise.all([
    db
      .select({ n: count() })
      .from(transactions)
      .where(
        and(
          eq(transactions.userId, userId),
          or(eq(transactions.accountId, id), eq(transactions.toAccountId, id)),
        ),
      ),
    db
      .select({ n: count() })
      .from(presets)
      .where(and(eq(presets.userId, userId), eq(presets.accountId, id))),
  ]);
  return { transactions: tx.n, presets: preset.n };
}

export async function createAccount(userId: UserId, input: AccountInput): Promise<ServiceResult> {
  try {
    return await db.transaction(async (tx): Promise<ServiceResult> => {
      const full = await demoLimitError(tx, userId, "accounts");
      if (full) return full;

      const [{ last }] = await tx
        .select({ last: max(accounts.sortOrder) })
        .from(accounts)
        .where(eq(accounts.userId, userId));
      const [{ id }] = await tx
        .insert(accounts)
        .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
        .$returningId();
      return { ok: true, id };
    });
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function updateAccount(
  userId: UserId,
  id: number,
  input: AccountInput,
): Promise<ServiceResult> {
  if (!(await getAccount(userId, id))) return NOT_FOUND;
  try {
    await db.update(accounts).set(input).where(owned(userId, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function setAccountArchived(
  userId: UserId,
  id: number,
  archived: boolean,
): Promise<void> {
  await db
    .update(accounts)
    .set({ archivedAt: archived ? new Date() : null })
    .where(owned(userId, id));
}

export async function deleteAccount(userId: UserId, id: number): Promise<ServiceResult> {
  const usage = await getAccountUsage(userId, id);
  if (usage.transactions > 0) {
    return { ok: false, error: "Akun ini sudah punya transaksi. Arsipkan saja." };
  }
  if (usage.presets > 0) {
    return { ok: false, error: "Akun ini dipakai tombol cepat. Ubah tombol cepatnya dulu." };
  }
  const [result] = await db.delete(accounts).where(owned(userId, id));
  if (result.affectedRows === 0) return NOT_FOUND;
  return { ok: true, id };
}
