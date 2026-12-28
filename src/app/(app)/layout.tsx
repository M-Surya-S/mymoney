import { Suspense } from "react";
import { BottomNav } from "@/components/bottom-nav";
import { DemoBanner } from "@/components/demo-banner";
import { RootDocument } from "@/components/root-document";

export { metadata, viewport } from "@/components/root-document";

// Folder "(app)" adalah route group: tidak muncul di URL, hanya untuk berbagi
// layout ini (navigasi bawah) ke semua halaman setelah login. Karena tidak ada
// layout.tsx di atasnya, layout ini juga menjadi root layout; alasannya ada di
// (login)/layout.tsx.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument>
      {/* Label ini perlu tahu siapa yang login, jadi baru bisa dirender saat ada
          request. Di dalam <Suspense>, bagian lain layout tetap statis dan
          langsung terkirim tanpa menunggu database. */}
      <Suspense fallback={null}>
        <DemoBanner />
      </Suspense>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </RootDocument>
  );
}
