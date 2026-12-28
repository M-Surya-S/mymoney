import { deleteExpiredDemos } from "./demo";

const INTERVAL_MINUTES = 10;

/** Error MySQL yang asli ada di `cause`; pesan luar dari Drizzle hanya berisi query. */
function reasonOf(err: unknown): string {
  const cause = err instanceof Error && err.cause instanceof Error ? err.cause : err;
  if (!(cause instanceof Error)) return String(cause);
  // Kalau MySQL tidak bisa dihubungi, pesannya bisa kosong dan sebabnya hanya di `code`.
  return cause.message || String((cause as { code?: unknown }).code);
}

async function cleanUp(): Promise<void> {
  try {
    const deleted = await deleteExpiredDemos();
    if (deleted > 0) console.log(`${deleted} demo kedaluwarsa dihapus.`);
  } catch (err) {
    // Tidak dilempar lagi: aplikasi harus tetap berjalan, dan jadwal berikutnya
    // mencoba lagi dengan sendirinya.
    console.error(
      `Pembersihan demo gagal, dicoba lagi ${INTERVAL_MINUTES} menit kemudian: ${reasonOf(err)}`,
    );
  }
}

/** Hapus demo yang kedaluwarsa sekarang, lalu setiap 10 menit selama server menyala. */
export function startDemoCleanup(): void {
  void cleanUp();
  // unref(): jadwal ini tidak menahan proses saat server dihentikan.
  setInterval(cleanUp, INTERVAL_MINUTES * 60_000).unref();
}
