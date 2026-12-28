import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deletePresetAction, updatePresetAction } from "@/app/actions/presets";
import { DeleteButton } from "@/components/delete-button";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { getPreset } from "@/lib/services/presets";
import { presetFormOptions } from "../data";
import { PresetForm } from "../preset-form";

export const metadata: Metadata = { title: "Ubah tombol cepat · MyMoney" };

export default function UbahPresetPage({ params }: PageProps<"/pengaturan/preset/[id]">) {
  return (
    <>
      <PageHeader title="Ubah tombol cepat" backHref="/pengaturan/preset" />
      <Suspense>
        <EditPreset params={params} />
      </Suspense>
    </>
  );
}

async function EditPreset({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAuth();
  const id = Number((await params).id);
  if (!Number.isSafeInteger(id) || id <= 0) notFound();

  const preset = await getPreset(user.id, id);
  if (!preset) notFound();
  const options = await presetFormOptions(preset.accountId, preset.categoryId);

  return (
    <div className="flex flex-col gap-8">
      <PresetForm
        action={updatePresetAction.bind(null, id)}
        initial={{
          name: preset.name,
          categoryId: String(preset.categoryId),
          accountId: String(preset.accountId),
          amount: preset.amount ? String(preset.amount) : "",
        }}
        submitLabel="Simpan perubahan"
        {...options}
      />
      <div className="border-t pt-6">
        <DeleteButton
          action={deletePresetAction.bind(null, id)}
          label="Hapus tombol"
          confirmMessage={`Hapus tombol cepat "${preset.name}"? Transaksi yang sudah tercatat tidak ikut terhapus.`}
        />
      </div>
    </div>
  );
}
