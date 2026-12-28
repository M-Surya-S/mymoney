import { RootDocument } from "@/components/root-document";

export { metadata, viewport } from "@/components/root-document";

// Halaman login dan halaman aplikasi sengaja punya root layout masing-masing
// (tidak ada src/app/layout.tsx). Next.js menyimpan beberapa halaman terakhir di
// browser beserta isi form-nya. Berpindah antar root layout memuat ulang seluruh
// halaman, jadi data dan isian user sebelumnya hilang setiap kali user masuk,
// keluar, atau sesinya habis. Jangan digabung menjadi satu root layout.
export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <RootDocument>{children}</RootDocument>;
}
