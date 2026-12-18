"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import { History, LayoutDashboard, PlusCircle, Settings, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const ITEMS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/", label: "Dasbor", icon: LayoutDashboard },
  { href: "/catat", label: "Catat", icon: PlusCircle },
  { href: "/riwayat", label: "Riwayat", icon: History },
  { href: "/pengaturan", label: "Pengaturan", icon: Settings },
];

/**
 * Di halaman dengan URL dinamis (mis. /pengaturan/akun/[id]) path baru
 * diketahui saat request. Karena itu bagian yang membaca usePathname()
 * dibungkus <Suspense>: fallback-nya (menu tanpa penanda aktif) ikut
 * prerender, lalu diganti versi aktif begitu path tersedia.
 */
export function BottomNav() {
  return (
    <Suspense fallback={<NavLinks pathname={null} />}>
      <ActiveNavLinks />
    </Suspense>
  );
}

function ActiveNavLinks() {
  return <NavLinks pathname={usePathname()} />;
}

function NavLinks({ pathname }: { pathname: string | null }) {
  return (
    <nav
      aria-label="Navigasi utama"
      className="fixed inset-x-0 bottom-0 z-10 border-t bg-background pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {ITEMS.map(({ href, label, icon: Icon }) => {
          const active =
            pathname !== null && (href === "/" ? pathname === "/" : pathname.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs text-muted-foreground",
                  active && "font-medium text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
