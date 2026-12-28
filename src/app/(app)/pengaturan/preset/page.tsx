import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronDown, ChevronUp, Plus } from "lucide-react";
import { movePresetAction } from "@/app/actions/presets";
import { ListSection, ListSkeleton } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requireAuth } from "@/lib/auth";
import { CATEGORY_KIND_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { listPresets } from "@/lib/services/presets";

export const metadata: Metadata = { title: "Tombol cepat · MyMoney" };

export default function PresetPage() {
  return (
    <>
      <PageHeader
        title="Tombol cepat"
        description="Tampil di halaman Catat. Sekali ketuk, akun dan pos langsung terisi."
        backHref="/pengaturan"
        action={
          <Link href="/pengaturan/preset/baru" className={buttonVariants({ size: "sm" })}>
            <Plus aria-hidden />
            Tambah
          </Link>
        }
      />
      <Suspense fallback={<ListSkeleton rows={3} />}>
        <PresetList />
      </Suspense>
    </>
  );
}

async function PresetList() {
  const user = await requireAuth();
  const rows = await listPresets(user.id);

  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">Belum ada tombol cepat.</p>;
  }

  return (
    <ListSection title="Urutan tampil">
      {rows.map((p, i) => {
        const hidden = p.categoryArchived || p.accountArchived;
        const detail = [
          `${CATEGORY_KIND_LABELS[p.categoryKind]} · ${p.categoryName}`,
          p.accountName,
          p.amount ? formatRupiah(p.amount) : null,
        ]
          .filter(Boolean)
          .join(" · ");

        return (
          <li key={p.id} className="flex items-center">
            <Link
              href={`/pengaturan/preset/${p.id}`}
              className="flex min-h-14 min-w-0 flex-1 flex-col justify-center px-4 py-3 active:bg-muted"
            >
              <span className="truncate font-medium">{p.name}</span>
              <span className="truncate text-xs text-muted-foreground">
                {hidden ? "Tidak tampil: akun atau pos diarsipkan" : detail}
              </span>
            </Link>
            {/* Server Action langsung sebagai action <form>: tidak perlu JavaScript di client. */}
            <div className="flex shrink-0 gap-1 pr-2">
              <MoveButton id={p.id} direction="up" name={p.name} disabled={i === 0} />
              <MoveButton id={p.id} direction="down" name={p.name} disabled={i === rows.length - 1} />
            </div>
          </li>
        );
      })}
    </ListSection>
  );
}

function MoveButton({
  id,
  direction,
  name,
  disabled,
}: {
  id: number;
  direction: "up" | "down";
  name: string;
  disabled: boolean;
}) {
  const Icon = direction === "up" ? ChevronUp : ChevronDown;
  return (
    <form action={movePresetAction.bind(null, id, direction)}>
      <button
        type="submit"
        disabled={disabled}
        aria-label={`Pindahkan ${name} ke ${direction === "up" ? "atas" : "bawah"}`}
        className={buttonVariants({ variant: "ghost", size: "icon", className: "size-10" })}
      >
        <Icon aria-hidden />
      </button>
    </form>
  );
}
