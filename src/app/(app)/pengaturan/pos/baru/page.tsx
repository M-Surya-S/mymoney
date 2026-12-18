import type { Metadata } from "next";
import { createCategoryAction } from "@/app/actions/categories";
import { PageHeader } from "@/components/page-header";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "Tambah pos · MyMoney" };

// Tidak membaca data apa pun, jadi halaman ini statis. Login tetap dicek
// oleh proxy.ts, dan Server Action-nya memanggil requireAuth() sendiri.
export default function TambahPosPage() {
  return (
    <>
      <PageHeader title="Tambah pos" backHref="/pengaturan/pos" />
      <CategoryForm
        action={createCategoryAction}
        initial={{ name: "", kind: "expense" }}
        kindEditable
        submitLabel="Simpan pos"
      />
    </>
  );
}
