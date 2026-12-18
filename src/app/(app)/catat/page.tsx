import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";

export const metadata: Metadata = { title: "Catat · MyMoney" };

export default function CatatPage() {
  return <PageHeader title="Catat" description="Form transaksi akan tampil di sini (tahap 4)." />;
}
