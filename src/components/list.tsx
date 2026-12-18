import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Grup daftar bergaya aplikasi HP: judul kecil + kotak berisi baris-baris. */
export function ListSection({
  title,
  action,
  children,
}: {
  title: string;
  /** Elemen kecil di kanan judul, misalnya tautan "Lihat semua". */
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="mb-6">
      <div className="mb-2 flex items-baseline justify-between px-1">
        <h2 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{title}</h2>
        {action}
      </div>
      <ul className="divide-y overflow-hidden rounded-xl border bg-background">{children}</ul>
    </section>
  );
}

type RowProps = {
  /** Ikon di kiri baris. */
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
};

function RowContent({ leading, title, subtitle, trailing }: RowProps) {
  return (
    <>
      {leading}
      <div className="min-w-0 flex-1">
        <div className="truncate font-medium">{title}</div>
        {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      {trailing && <div className="shrink-0 text-sm tabular-nums">{trailing}</div>}
    </>
  );
}

export function ListLink({ href, ...row }: RowProps & { href: string }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-muted">
        <RowContent {...row} />
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
    </li>
  );
}

/** Baris yang hanya ditampilkan, tanpa tautan. */
export function ListItem(row: RowProps) {
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-3">
      <RowContent {...row} />
    </li>
  );
}

export function ListSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="divide-y overflow-hidden rounded-xl border bg-background" aria-hidden>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-14 items-center px-4">
          <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
