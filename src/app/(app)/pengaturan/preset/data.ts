import "server-only";
import { requireAuth } from "@/lib/auth";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";

/**
 * Pilihan akun dan pos untuk form preset. Yang diarsipkan hanya ditawarkan
 * kalau sedang dipakai preset yang diubah (keepAccountId/keepCategoryId).
 *
 * Halamannya juga memanggil requireAuth(). Berkat cache() di lib/auth.ts,
 * user tetap hanya dicari sekali.
 */
export async function presetFormOptions(keepAccountId?: number, keepCategoryId?: number) {
  const user = await requireAuth();
  const [accounts, categories] = await Promise.all([
    listAccounts(user.id),
    listCategories(user.id),
  ]);
  return {
    accounts: accounts
      .filter((a) => !a.archivedAt || a.id === keepAccountId)
      .map(({ id, name, type }) => ({ id, name, type })),
    categories: categories
      .filter((c) => !c.archivedAt || c.id === keepCategoryId)
      .map(({ id, name, kind }) => ({ id, name, kind })),
  };
}
