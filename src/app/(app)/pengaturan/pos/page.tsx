import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Plus } from "lucide-react";
import { ListLink, ListSection, ListSkeleton } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { CATEGORY_KINDS } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { CATEGORY_KIND_LABELS } from "@/lib/labels";
import { listCategories } from "@/lib/services/categories";

export const metadata: Metadata = { title: "Pos · MyMoney" };

export default function PosPage() {
  return (
    <>
      <PageHeader
        title="Pos"
        description="Tabungan bukan pos: menabung dicatat sebagai transfer ke SeaBank."
        backHref="/pengaturan"
        action={
          <Link href="/pengaturan/pos/baru" className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden />
            Tambah
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton rows={8} />}>
        <CategoryList />
      </Suspense>
    </>
  );
}

async function CategoryList() {
  const user = await requireAuth();
  const rows = await listCategories(user.id);
  const archived = rows.filter((c) => c.archivedAt);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada pos.</p>;
  }

  return (
    <>
      {CATEGORY_KINDS.map((kind) => {
        const group = rows.filter((c) => c.kind === kind && !c.archivedAt);
        if (group.length === 0) return null;
        return (
          <ListSection key={kind} title={CATEGORY_KIND_LABELS[kind]}>
            {group.map((c) => (
              <ListLink key={c.id} href={`/pengaturan/pos/${c.id}`} title={c.name} />
            ))}
          </ListSection>
        );
      })}

      {archived.length > 0 && (
        <ListSection title="Diarsipkan">
          {archived.map((c) => (
            <ListLink
              key={c.id}
              href={`/pengaturan/pos/${c.id}`}
              title={<span className="text-muted-foreground">{c.name}</span>}
              subtitle={CATEGORY_KIND_LABELS[c.kind]}
            />
          ))}
        </ListSection>
      )}
    </>
  );
}
