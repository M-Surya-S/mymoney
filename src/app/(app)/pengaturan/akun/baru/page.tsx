import type { Metadata } from "next";
import { Suspense } from "react";
import { createAccountAction } from "@/app/actions/accounts";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { AccountForm } from "../account-form";

export const metadata: Metadata = { title: "Tambah akun · MyMoney" };

export default function TambahAkunPage() {
  return (
    <>
      <PageHeader title="Tambah akun" backHref="/pengaturan/akun" />
      <Suspense>
        <NewAccountForm />
      </Suspense>
    </>
  );
}

async function NewAccountForm() {
  // requireAuth() membaca cookie, jadi bagian ini dirender per request.
  // Karena itu "hari ini" dihitung saat dibuka, bukan saat build.
  await requireAuth();
  return (
    <AccountForm
      action={createAccountAction}
      initial={{ name: "", type: "bank", openingAmount: "0", openingDate: todayInWITA() }}
      today={todayInWITA()}
      submitLabel="Simpan akun"
    />
  );
}
