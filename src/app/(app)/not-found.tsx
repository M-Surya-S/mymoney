import Link from "next/link";
import { PageHeader } from "@/components/page-header";

// Tampil setiap kali notFound() dipanggil di halaman dalam folder (app). Data
// milik user lain juga berakhir di sini, sama seperti data yang tidak ada.
export default function NotFound() {
  return (
    <>
      <PageHeader title="Tidak ditemukan" />
      <p className="text-sm text-muted-foreground">Halaman atau data ini tidak ada.</p>
      <Link href="/" className="mt-4 inline-block text-sm font-medium underline">
        Ke Dasbor
      </Link>
    </>
  );
}
