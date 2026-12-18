import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Riwayat · MyMoney" };

export default function RiwayatPage() {
  return <PageHeader title="Riwayat" description="Daftar transaksi akan tampil di sini (tahap 6)." />;
}
