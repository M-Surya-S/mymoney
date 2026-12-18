import Link from "next/link";
import { ChevronRight } from "lucide-react";

/** Grup daftar bergaya aplikasi HP: judul kecil + kotak berisi baris-baris. */
export function ListSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="mb-2 px-1 text-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h2>
      <ul className="divide-y overflow-hidden rounded-xl border bg-background">{children}</ul>
    </section>
  );
}

export function ListLink({
  href,
  title,
  subtitle,
  trailing,
}: {
  href: string;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
}) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-muted">
        <div className="min-w-0 flex-1">
          <div className="truncate font-medium">{title}</div>
          {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
        </div>
        {trailing && <div className="shrink-0 text-sm tabular-nums">{trailing}</div>}
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </Link>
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
