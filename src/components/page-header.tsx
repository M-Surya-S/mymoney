import Link from "next/link";
import { ChevronLeft } from "lucide-react";

type Props = {
  title: string;
  description?: string;
  /** Tautan kembali, misalnya ke halaman daftar. */
  backHref?: string;
  /** Tombol di kanan judul, misalnya "Tambah". */
  action?: React.ReactNode;
};

export function PageHeader({ title, description, backHref, action }: Props) {
  return (
    <header className="mb-6">
      {backHref && (
        <Link
          href={backHref}
          className="mb-2 -ml-1 inline-flex items-center gap-1 text-sm text-muted-foreground"
        >
          <ChevronLeft className="size-4" aria-hidden />
          Kembali
        </Link>
      )}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {action}
      </div>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </header>
  );
}
