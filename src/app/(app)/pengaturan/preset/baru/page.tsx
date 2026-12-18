import type { Metadata } from "next";
import { Suspense } from "react";
import { createPresetAction } from "@/app/actions/presets";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { presetFormOptions } from "../data";
import { PresetForm } from "../preset-form";

export const metadata: Metadata = { title: "Tambah tombol cepat · MyMoney" };

export default function TambahPresetPage() {
  return (
    <>
      <PageHeader title="Tambah tombol cepat" backHref="/pengaturan/preset" />
      <Suspense>
        <NewPreset />
      </Suspense>
    </>
  );
}

async function NewPreset() {
  await requireAuth();
  const options = await presetFormOptions();
  return (
    <PresetForm
      action={createPresetAction}
      initial={{ name: "", categoryId: "", accountId: "", amount: "" }}
      submitLabel="Simpan tombol"
      {...options}
    />
  );
}
