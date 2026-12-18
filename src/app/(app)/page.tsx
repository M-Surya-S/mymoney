import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  SlidersHorizontal,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { Collapsible } from "@/components/collapsible";
import { ListItem, ListSection } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { ACCOUNT_TYPES, type AccountType } from "@/db/schema";
import { requireAuth } from "@/lib/auth";
import { formatBulan, formatTanggal, todayInWITA } from "@/lib/date";
import { ACCOUNT_TYPE_LABELS } from "@/lib/labels";
import { formatRupiah } from "@/lib/money";
import { listCategories } from "@/lib/services/categories";
import {
  getAccountBalances,
  getMonthSummary,
  getRecentTransactions,
  summarizeBalances,
  type RecentTransaction,
} from "@/lib/services/dashboard";
import { cn } from "@/lib/utils";
import { ExpenseDonut, type DonutSegment } from "./expense-donut";

export const metadata: Metadata = { title: "Dasbor · MyMoney" };

export default function DashboardPage() {
  return (
    <>
      <PageHeader title="Dasbor" />
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

// Server Component async: data diambil langsung dari database di server,
// query berjalan bersamaan lewat Promise.all, dan hasilnya dikirim sebagai
// HTML. JavaScript di browser hanya untuk bagian interaktif (Collapsible, ExpenseDonut).
async function Dashboard() {
  await requireAuth();
  const today = todayInWITA();
  const [balances, month, recent, categories] = await Promise.all([
    getAccountBalances(),
    getMonthSummary(today),
    getRecentTransactions(5),
    listCategories(),
  ]);
  const totals = summarizeBalances(balances);
  // Urutan tetap pos pengeluaran (sort_order), dipakai untuk memberi warna.
  const expenseOrder = categories.filter((c) => c.kind === "expense").map((c) => c.id);

  return (
    <div className="flex flex-col gap-6">
      {/* 1. Kekayaan bersih */}
      <section className="rounded-2xl bg-linear-to-br from-emerald-700 to-teal-900 p-5 text-white shadow-sm">
        <p className="text-sm text-white/75">Kekayaan bersih</p>
        <p className="mt-1 text-3xl font-semibold">{formatRupiah(totals.netWorth)}</p>
        <dl className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <dt className="text-xs text-white/75">Total aset</dt>
            <dd className="font-semibold tabular-nums">{formatRupiah(totals.assets)}</dd>
          </div>
          <div className="rounded-xl bg-white/10 px-3 py-2">
            <dt className="text-xs text-white/75">Total utang</dt>
            <dd className="font-semibold tabular-nums">{formatRupiah(totals.debts)}</dd>
          </div>
        </dl>
      </section>

      {/* 2. Saldo per akun: grup per jenis dengan subtotal, diketuk untuk melihat isinya */}
      <section aria-labelledby="saldo-akun">
        <h2 id="saldo-akun" className="mb-2 px-1 text-sm font-medium">
          Saldo akun
        </h2>
        <div className="divide-y overflow-hidden rounded-2xl border bg-background">
          {ACCOUNT_TYPES.map((type) => {
            const group = balances.filter((a) => a.type === type);
            if (group.length === 0) return null;
            const subtotal = group.reduce((sum, a) => sum + a.balance, 0);
            return (
              // Collapsible adalah Client Component (punya state buka-tutup),
              // tapi isi yang dikirim lewat props tetap dirender di server.
              <Collapsible
                key={type}
                summary={
                  <>
                    <AccountTypeIcon type={type} />
                    <span className="flex-1 text-sm font-medium">
                      {ACCOUNT_TYPE_LABELS[type]}
                      <span className="ml-1.5 text-xs font-normal text-muted-foreground">{group.length} akun</span>
                    </span>
                    <span className={cn("text-sm font-semibold tabular-nums", subtotal < 0 && "text-red-600")}>
                      {formatRupiah(subtotal)}
                    </span>
                  </>
                }
              >
                <ul className="flex flex-col gap-1.5 pr-10.5 pb-3 pl-14.5 text-sm">
                  {group.map((a) => (
                    <li key={a.id} className="flex justify-between gap-3">
                      <span className="truncate text-muted-foreground">
                        {a.name}
                        {a.archived && " (arsip)"}
                      </span>
                      <span className={cn("shrink-0 tabular-nums", a.balance < 0 && "text-red-600")}>
                        {formatRupiah(a.balance)}
                      </span>
                    </li>
                  ))}
                </ul>
              </Collapsible>
            );
          })}
        </div>
      </section>

      {/* 3. Ringkasan bulan berjalan */}
      <section className="rounded-2xl border bg-background p-4">
        <h2 className="text-sm font-medium">{formatBulan(today)}</h2>
        <dl className="mt-3 grid grid-cols-2 gap-3">
          <MonthTile
            label="Pemasukan"
            value={month.income}
            icon={ArrowDownLeft}
            className="bg-emerald-50 text-emerald-800"
          />
          <MonthTile
            label="Pengeluaran"
            value={month.expense}
            icon={ArrowUpRight}
            className="bg-red-50 text-red-700"
          />
        </dl>

        {month.byCategory.length > 0 && (
          <ExpenseBreakdown items={month.byCategory} total={month.expense} order={expenseOrder} />
        )}
      </section>

      {/* 4. Transaksi terakhir */}
      <ListSection
        title="Transaksi terakhir"
        action={
          <Link
            href="/riwayat"
            className="text-xs font-medium text-muted-foreground underline-offset-4 hover:underline"
          >
            Lihat semua
          </Link>
        }
      >
        {recent.length === 0 ? (
          <li className="px-4 py-3 text-sm text-muted-foreground">Belum ada transaksi.</li>
        ) : (
          recent.map((t) => <RecentRow key={t.id} t={t} />)
        )}
      </ListSection>
    </div>
  );
}

const ACCOUNT_TYPE_STYLE: Record<AccountType, { icon: LucideIcon; className: string }> = {
  bank: { icon: Landmark, className: "bg-blue-100 text-blue-700" },
  ewallet: { icon: Wallet, className: "bg-violet-100 text-violet-700" },
  paylater: { icon: CreditCard, className: "bg-orange-100 text-orange-700" },
  cash: { icon: Banknote, className: "bg-emerald-100 text-emerald-700" },
};

function AccountTypeIcon({ type }: { type: AccountType }) {
  const { icon: Icon, className } = ACCOUNT_TYPE_STYLE[type];
  return (
    <span
      className={cn("flex size-8 items-center justify-center rounded-lg", className)}
      title={ACCOUNT_TYPE_LABELS[type]}
    >
      <Icon className="size-4" aria-hidden />
      <span className="sr-only">{ACCOUNT_TYPE_LABELS[type]}</span>
    </span>
  );
}

function MonthTile({
  label,
  value,
  icon: Icon,
  className,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  className: string;
}) {
  return (
    <div className={cn("rounded-xl px-3 py-2.5", className)}>
      <dt className="flex items-center gap-1 text-xs">
        <Icon className="size-3.5" aria-hidden />
        {label}
      </dt>
      <dd className="mt-0.5 font-semibold tabular-nums">{formatRupiah(value)}</dd>
    </div>
  );
}

// Palet kategorikal yang sudah diuji aman untuk buta warna. Urutannya
// bagian dari pengamanan itu, jadi jangan diacak. Warna mengikuti pos
// (urutan pos di Pengaturan), bukan peringkat, supaya stabil antar bulan.
const SERIES_COLORS = [
  "#257de0",
  "#f47230",
  "#00b894",
  "#f2a600",
  "#ee7fac",
  "#008a17",
  "#6a4ce2",
  "#ec4647",
];
const OTHER_COLOR = "#a3a3a3";
const MAX_SEGMENTS = 5;

function ExpenseBreakdown({
  items,
  total,
  order,
}: {
  items: { categoryId: number; name: string; total: number }[];
  total: number;
  order: number[];
}) {
  // 5 pos terbesar tampil sendiri; sisanya (dan pos tanpa slot warna) jadi "Pos lain".
  const shown: DonutSegment[] = [];
  let other = 0;
  for (const item of items) {
    const slot = order.indexOf(item.categoryId);
    if (shown.length < MAX_SEGMENTS && slot >= 0 && slot < SERIES_COLORS.length) {
      shown.push({ key: String(item.categoryId), name: item.name, total: item.total, color: SERIES_COLORS[slot] });
    } else {
      other += item.total;
    }
  }
  if (other > 0) shown.push({ key: "other", name: "Pos lain", total: other, color: OTHER_COLOR });

  return (
    <div className="mt-4 border-t pt-4">
      <h3 className="text-xs text-muted-foreground">Pengeluaran per pos</h3>
      {/* Client Component: hanya bagian interaktif ini yang mengirim JavaScript ke browser. */}
      <ExpenseDonut segments={shown} total={total} />
    </div>
  );
}

const TX_STYLE = {
  income: { icon: ArrowDownLeft, className: "bg-emerald-100 text-emerald-700" },
  expense: { icon: ArrowUpRight, className: "bg-red-100 text-red-600" },
  transfer: { icon: ArrowLeftRight, className: "bg-sky-100 text-sky-700" },
  adjustment: { icon: SlidersHorizontal, className: "bg-muted text-muted-foreground" },
} as const;

function RecentRow({ t }: { t: RecentTransaction }) {
  const title =
    t.type === "transfer" ? "Transfer" : t.type === "adjustment" ? "Penyesuaian saldo" : t.categoryName;
  const where = t.type === "transfer" ? `${t.accountName} → ${t.toAccountName}` : t.accountName;
  const subtitle = [where, formatTanggal(t.date), t.note].filter(Boolean).join(" · ");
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

  return (
    <ListItem
      leading={
        <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full", className)}>
          <Icon className="size-4" aria-hidden />
        </span>
      }
      title={title}
      subtitle={subtitle}
      trailing={amount}
    />
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden>
      <div className="h-40 animate-pulse rounded-2xl bg-muted" />
      <div className="h-64 animate-pulse rounded-2xl bg-muted" />
      <div className="h-48 animate-pulse rounded-2xl bg-muted" />
    </div>
  );
}
