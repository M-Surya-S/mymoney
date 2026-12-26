import "server-only";
import { asc, count, eq, max, or } from "drizzle-orm";
import { db } from "@/db";
import { accounts, presets, transactions, type UserId } from "@/db/schema";
import type { AccountInput } from "@/lib/validation/account";
import { isDuplicateKeyError, type ServiceResult } from "./result";

// Logika data akun tanpa urusan HTTP/form, jadi bisa dites langsung ke DB.
// Pemanggil (Server Action/halaman) wajib cek login dulu dengan requireAuth().

const DUPLICATE_NAME = { ok: false, field: "name", error: "Nama akun sudah dipakai." } as const;

export function listAccounts() {
  return db.select().from(accounts).orderBy(asc(accounts.sortOrder), asc(accounts.id));
}

export async function getAccount(id: number) {
  const [row] = await db.select().from(accounts).where(eq(accounts.id, id));
  return row ?? null;
}

export async function getAccountUsage(id: number) {
  const [[tx], [preset]] = await Promise.all([
    db
      .select({ n: count() })
      .from(transactions)
      .where(or(eq(transactions.accountId, id), eq(transactions.toAccountId, id))),
    db.select({ n: count() }).from(presets).where(eq(presets.accountId, id)),
  ]);
  return { transactions: tx.n, presets: preset.n };
}

export async function createAccount(userId: UserId, input: AccountInput): Promise<ServiceResult> {
  try {
    const [{ last }] = await db.select({ last: max(accounts.sortOrder) }).from(accounts);
    const [{ id }] = await db
      .insert(accounts)
      .values({ ...input, userId, sortOrder: (last ?? 0) + 1 })
      .$returningId();
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function updateAccount(id: number, input: AccountInput): Promise<ServiceResult> {
  if (!(await getAccount(id))) return { ok: false, error: "Akun tidak ditemukan." };
  try {
    await db.update(accounts).set(input).where(eq(accounts.id, id));
    return { ok: true, id };
  } catch (err) {
    if (isDuplicateKeyError(err)) return DUPLICATE_NAME;
    throw err;
  }
}

export async function setAccountArchived(id: number, archived: boolean): Promise<void> {
  await db
    .update(accounts)
    .set({ archivedAt: archived ? new Date() : null })
    .where(eq(accounts.id, id));
}

export async function deleteAccount(id: number): Promise<ServiceResult> {
  const usage = await getAccountUsage(id);
  if (usage.transactions > 0) {
    return { ok: false, error: "Akun ini sudah punya transaksi. Arsipkan saja." };
  }
  if (usage.presets > 0) {
    return { ok: false, error: "Akun ini dipakai tombol cepat. Ubah tombol cepatnya dulu." };
  }
  await db.delete(accounts).where(eq(accounts.id, id));
  return { ok: true, id };
}
