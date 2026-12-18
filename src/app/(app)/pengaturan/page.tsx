import type { Metadata } from "next";
import { Download, LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { ListLink, ListSection } from "@/components/list";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pengaturan · MyMoney" };

export default function PengaturanPage() {
  return (
    <>
      <PageHeader title="Pengaturan" />
      <ListSection title="Data">
        <ListLink href="/pengaturan/akun" title="Akun" subtitle="Bank, e-wallet, paylater, tunai" />
        <ListLink href="/pengaturan/pos" title="Pos" subtitle="Kategori pemasukan dan pengeluaran" />
        <ListLink href="/pengaturan/preset" title="Tombol cepat" subtitle="Preset untuk mencatat sekali ketuk" />
      </ListSection>
      <ListSection title="Ekspor">
        <li>
          {/* <a download> biasa: tujuannya file CSV dari Route Handler, bukan halaman. */}
          <a
            href="/ekspor/transaksi?semua=1"
            download
            className="flex min-h-14 items-center gap-3 px-4 py-3 active:bg-muted"
          >
            <div className="min-w-0 flex-1">
              <div className="font-medium">Unduh semua transaksi (CSV)</div>
              <div className="text-xs text-muted-foreground">Bisa dibuka di Excel atau Google Sheets</div>
            </div>
            <Download className="size-4 shrink-0 text-muted-foreground" aria-hidden />
          </a>
        </li>
      </ListSection>
      {/* Server Action dipakai langsung sebagai action form, tanpa JavaScript di client. */}
      <form action={logout}>
        <Button type="submit" variant="outline" size="lg" className="h-11 w-full">
          <LogOut aria-hidden />
          Keluar
        </Button>
      </form>
    </>
  );
}
