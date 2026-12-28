import { asc, eq, isNull } from "drizzle-orm";
import type { db } from "./index";
import { users, type UserId } from "./schema";

/**
 * Id user tetap (bukan demo), yaitu pemilik aplikasi. User ini dibuat oleh
 * migrasi 0002. Koneksi dikirim dari luar supaya fungsi ini bisa dipakai di
 * dalam database transaction dan di script yang punya koneksi sendiri.
 */
export async function getOwnerId(client: Pick<typeof db, "select">): Promise<UserId> {
  const [owner] = await client
    .select({ id: users.id })
    .from(users)
    .where(isNull(users.demoExpiresAt))
    .orderBy(asc(users.id))
    .limit(1);
  if (!owner) throw new Error("User pemilik tidak ditemukan di tabel users.");
  return owner.id;
}

/** Ganti username dan password pemilik. User lain tidak tersentuh. */
export async function setOwnerLogin(
  client: Pick<typeof db, "select" | "update">,
  login: { username: string; passwordHash: string },
): Promise<void> {
  const ownerId = await getOwnerId(client);
  await client.update(users).set(login).where(eq(users.id, ownerId));
}
