import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "@/app/globals.css";

// Isi root layout. Dipakai bersama oleh (app)/layout.tsx dan (login)/layout.tsx;
// alasan root layout-nya dua ada di (login)/layout.tsx.

const geistSans = Geist({
  // globals.css memakai --font-sans sebagai font utama (konvensi shadcn).
  variable: "--font-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "MyMoney",
  description: "Catatan pemasukan, pengeluaran, dan transfer pribadi",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-muted/40">{children}</body>
    </html>
  );
}
