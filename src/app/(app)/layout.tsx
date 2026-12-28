import { BottomNav } from "@/components/bottom-nav";
import { RootDocument } from "@/components/root-document";

export { metadata, viewport } from "@/components/root-document";

// Folder "(app)" adalah route group: tidak muncul di URL, hanya untuk berbagi
// layout ini (navigasi bawah) ke semua halaman setelah login. Karena tidak ada
// layout.tsx di atasnya, layout ini juga menjadi root layout; alasannya ada di
// (login)/layout.tsx.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <RootDocument>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </RootDocument>
  );
}
