import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, getSessionSecret, readSessionToken } from "@/lib/session-token";

// Proxy (dulu "middleware") berjalan sebelum setiap request dirender.
// Di sini hanya pemeriksaan cepat dari cookie, tanpa database.
export function proxy(request: NextRequest) {
  // POST adalah Server Action. Kalau dialihkan di sini, browser menerima halaman
  // login sebagai balasan action dan menampilkan halaman error. Karena itu
  // setiap action memeriksa sesinya sendiri lewat requireAuth().
  if (request.method === "POST") return NextResponse.next();

  const { pathname, searchParams } = request.nextUrl;
  const isLoginPage = pathname === "/login";
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const loggedIn = readSessionToken(token, getSessionSecret()) !== null;

  if (!loggedIn && !isLoginPage) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  // ?sesi=habis berasal dari requireAuth(): cookie-nya sah, tetapi user-nya tidak
  // ada lagi. Cookie itu tidak dihapus di sini. Kalau dihapus, menekan tombol
  // Kembali ke alamat ini setelah login ulang akan mengeluarkan user lagi.
  if (loggedIn && isLoginPage && searchParams.get("sesi") !== "habis") {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Semua halaman, kecuali aset statis supaya CSS/JS/gambar tetap termuat.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
