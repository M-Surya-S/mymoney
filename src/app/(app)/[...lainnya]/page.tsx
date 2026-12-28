import { notFound } from "next/navigation";

// [...lainnya] menangkap semua alamat yang tidak punya halaman sendiri. Tanpa
// ini, alamat yang salah ketik menampilkan halaman 404 bawaan Next.js berbahasa
// Inggris, karena not-found.tsx hanya dipakai kalau notFound() dipanggil.
export default function UnknownPage() {
  notFound();
}
