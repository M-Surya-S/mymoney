import "server-only";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";

/**
 * Pilihan akun dan pos untuk form preset. Yang diarsipkan hanya ditawarkan
 * kalau sedang dipakai preset yang diubah (keepAccountId/keepCategoryId).
 */
export async function presetFormOptions(keepAccountId?: number, keepCategoryId?: number) {
  const [accounts, categories] = await Promise.all([listAccounts(), listCategories()]);
  return {
    accounts: accounts
      .filter((a) => !a.archivedAt || a.id === keepAccountId)
      .map(({ id, name, type }) => ({ id, name, type })),
    categories: categories
      .filter((c) => !c.archivedAt || c.id === keepCategoryId)
      .map(({ id, name, kind }) => ({ id, name, kind })),
  };
}
