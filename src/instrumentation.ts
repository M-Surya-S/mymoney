// Next.js memanggil register() satu kali setiap server dinyalakan, sebelum
// request pertama dilayani. Tidak ikut berjalan saat `next build`.
export async function register() {
  // File ini juga dibangun untuk runtime Edge, yang tidak punya driver MySQL.
  // Karena itu import-nya di dalam `if`, bukan di awal file.
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startDemoCleanup } = await import("@/lib/demo-cleanup");
    startDemoCleanup();
  }
}
