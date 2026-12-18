import type { Metadata } from "next";
import { LogOut } from "lucide-react";
import { logout } from "@/app/actions/auth";
import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Pengaturan · MyMoney" };

export default function PengaturanPage() {
  return (
    <>
      <PageHeader title="Pengaturan" description="Akun, pos, dan tombol cepat akan diatur di sini (tahap 3)." />
      {/* Server Action dipakai langsung sebagai action form, tanpa JavaScript di client. */}
      <form action={logout}>
        <Button type="submit" variant="outline" className="w-full">
          <LogOut aria-hidden />
          Keluar
        </Button>
      </form>
    </>
  );
}
