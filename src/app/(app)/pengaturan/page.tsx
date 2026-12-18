import type { Metadata } from "next";
import { LogOut } from "lucide-react";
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
