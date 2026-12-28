import type { Metadata } from "next";
import { Suspense } from "react";
import { PageHeader } from "@/components/page-header";
import { requireAuth } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { listAccounts } from "@/lib/services/accounts";
import { listCategories } from "@/lib/services/categories";
import { listQuickPresets } from "@/lib/services/presets";
import { CatatForms } from "./catat-forms";

export const metadata: Metadata = { title: "Catat · MyMoney" };

export default function CatatPage() {
  return (
    <>
      <PageHeader title="Catat" />
      <Suspense fallback={<FormSkeleton />}>
        <CatatForm />
      </Suspense>
    </>
  );
}

async function CatatForm() {
  const user = await requireAuth();
  const [accounts, categories, presets] = await Promise.all([
    listAccounts(user.id),
    listCategories(user.id),
    listQuickPresets(user.id),
  ]);

  // Hanya data yang dibutuhkan form yang dikirim ke Client Component,
  // dan akun/pos yang diarsipkan tidak ditampilkan. `key` membuat React memasang
  // ulang form kalau user-nya berganti lewat tab lain, jadi isian user
  // sebelumnya tidak terbawa.
  return (
    <CatatForms
      key={user.id}
      accounts={accounts
        .filter((a) => !a.archivedAt)
        .map(({ id, name, type }) => ({ id, name, type }))}
      categories={categories
        .filter((c) => !c.archivedAt)
        .map(({ id, name, kind }) => ({ id, name, kind }))}
      presets={presets}
      today={todayInWITA()}
    />
  );
}

function FormSkeleton() {
  return (
    <div className="flex flex-col gap-5" aria-hidden>
      {[40, 48, 44, 44, 44].map((h, i) => (
        <div key={i} className="animate-pulse rounded-lg bg-muted" style={{ height: h }} />
      ))}
    </div>
  );
}
