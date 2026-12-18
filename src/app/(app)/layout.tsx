import { BottomNav } from "@/components/bottom-nav";

// Folder "(app)" adalah route group: tidak muncul di URL, hanya untuk berbagi
// layout ini (navigasi bawah) ke semua halaman setelah login.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 px-4 pt-6 pb-24">{children}</main>
      <BottomNav />
    </>
  );
}
