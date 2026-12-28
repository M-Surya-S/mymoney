import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  deleteCategoryAction,
  renameCategoryAction,
  setCategoryArchivedAction,
} from "@/app/actions/categories";
import { ArchiveButton } from "@/components/archive-button";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { getCategory, getCategoryUsage } from "@/lib/services/categories";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "Ubah pos · MyMoney" };

export default function UbahPosPage({ params }: PageProps<"/pengaturan/pos/[id]">) {
  return (
    <>
      <PageHeader title="Ubah pos" backHref="/pengaturan/pos" />
      <Suspense>
        <EditCategory params={params} />
      </Suspense>
    </>
  );
}

async function EditCategory({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const [category, usage] = await Promise.all([getCategory(user.id, id), getCategoryUsage(user.id, id)]);
  if (!category) notFound();
  const archived = category.archivedAt !== null;
  const canDelete = usage.transactions === 0 && usage.presets === 0;

  return (
    <div className="flex flex-col gap-8">
      <CategoryForm
        action={renameCategoryAction.bind(null, id)}
        initial={{ name: category.name, kind: category.kind }}
        kindEditable={false}
        submitLabel="Simpan perubahan"
      />
      {category.slug ? (
        <p className="border-t pt-6 text-xs text-muted-foreground">
          Pos sistem: dipakai otomatis untuk biaya admin transfer. Namanya boleh diubah, tapi pos ini
          tidak bisa diarsipkan atau dihapus.
        </p>
      ) : (
        <div className="flex flex-col gap-4 border-t pt-6">
          <ArchiveButton
            archived={archived}
            action={setCategoryArchivedAction.bind(null, id, !archived)}
            hint={
              archived
                ? "Pos akan muncul lagi di pilihan saat mencatat transaksi."
                : "Pos disembunyikan dari pilihan saat mencatat. Transaksi lamanya tetap ada."
            }
          />
          {canDelete ? (
            <DeleteButton
              action={deleteCategoryAction.bind(null, id)}
              label="Hapus pos"
              confirmMessage={`Hapus pos "${category.name}"? Tindakan ini tidak bisa dibatalkan.`}
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              {usage.transactions > 0
                ? `Pos ini punya ${usage.transactions} transaksi, jadi tidak bisa dihapus. Arsipkan saja.`
                : "Pos ini dipakai tombol cepat, jadi belum bisa dihapus."}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
