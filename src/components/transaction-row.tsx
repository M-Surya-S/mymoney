import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, SlidersHorizontal } from "lucide-react";
import { ListItem, ListLink } from "@/components/list";
import { formatTanggal } from "@/lib/date";
import { formatRupiah } from "@/lib/money";
import type { TransactionRow as Row } from "@/lib/services/transaction-list";
import { cn } from "@/lib/utils";

const TX_STYLE = {
  income: { icon: ArrowDownLeft, className: "bg-emerald-100 text-emerald-700" },
  expense: { icon: ArrowUpRight, className: "bg-red-100 text-red-600" },
  transfer: { icon: ArrowLeftRight, className: "bg-sky-100 text-sky-700" },
  adjustment: { icon: SlidersHorizontal, className: "bg-muted text-muted-foreground" },
} as const;

/** Satu baris transaksi: ikon jenis, pos/jenis, akun, catatan, dan nominal bertanda. */
export function TransactionRow({
  t,
  showDate = true,
  href,
}: {
  t: Row;
  showDate?: boolean;
  /** Kalau diisi, baris bisa diketuk (misalnya ke halaman detail). */
  href?: string;
}) {
  const title =
    t.type === "transfer" ? "Transfer" : t.type === "adjustment" ? "Penyesuaian saldo" : t.categoryName;
  const where = t.type === "transfer" ? `${t.accountName} → ${t.toAccountName}` : t.accountName;
  const subtitle = [where, showDate && formatTanggal(t.date), t.note].filter(Boolean).join(" · ");
  const { icon: Icon, className } = TX_STYLE[t.type];

  // Tanda nominal: pemasukan +, pengeluaran −, transfer tanpa tanda (hanya pindah akun).
  const amount =
    t.type === "income" ? (
      <span className="font-medium text-emerald-700">+{formatRupiah(t.amount)}</span>
    ) : t.type === "expense" ? (
      <span className="font-medium">{formatRupiah(-t.amount)}</span>
    ) : t.type === "adjustment" ? (
      <span className="text-muted-foreground">
        {t.amount > 0 ? "+" : ""}
        {formatRupiah(t.amount)}
      </span>
    ) : (
      <span className="text-muted-foreground">{formatRupiah(t.amount)}</span>
    );

  const row = {
    leading: (
      <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", className)}>
        <Icon className="size-4" aria-hidden />
      </span>
    ),
    title,
    subtitle,
    trailing: amount,
  };
  return href ? <ListLink href={href} {...row} /> : <ListItem {...row} />;
}
