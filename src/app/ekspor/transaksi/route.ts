import type { NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { todayInWITA } from "@/lib/date";
import { listAllTransactions, listTransactions } from "@/lib/services/transaction-list";
import { transactionsToCsv } from "@/lib/transactions-csv";
import { parseHistoryFilters, toHistoryQuery } from "@/lib/validation/history";

/**
 * Unduh transaksi sebagai CSV. Ini Route Handler (GET), bukan Server Action,
 * karena hanya membaca data dan hasilnya berupa file, bukan halaman.
 *
 * - `?semua=1`: semua transaksi.
 * - selain itu: filter yang sama dengan halaman Riwayat (bulan, akun, pos, jenis).
 *
 * Membaca cookie dan database membuat handler ini selalu dijalankan saat
 * request (tidak di-prerender saat build).
 */
export async function GET(request: NextRequest) {
  // proxy.ts sudah mengalihkan pengunjung tanpa cookie ke /login. Di sini sesi
  // diperiksa ulang (lapisan kedua); untuk unduhan file, jawaban 401 lebih
  // tepat daripada redirect requireAuth().
  const user = await getCurrentUser();
  if (!user) return new Response("Harus login dulu.", { status: 401 });

  const params = request.nextUrl.searchParams;
  const today = todayInWITA();
  let rows;
  let label;
  if (params.get("semua") === "1") {
    rows = await listAllTransactions(user.id);
    label = `semua-${today}`;
  } else {
    const filters = parseHistoryFilters(Object.fromEntries(params), today);
    rows = await listTransactions(user.id, filters);
    // Nama file menyebut bulannya; filter lain cukup ditandai "-filter".
    const filtered = toHistoryQuery(filters) !== `bulan=${filters.month}`;
    label = `${filters.month}${filtered ? "-filter" : ""}`;
  }

  return new Response(transactionsToCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="mymoney-transaksi-${label}.csv"`,
      // Data keuangan: jangan disimpan cache browser atau proxy.
      "Cache-Control": "private, no-store",
    },
  });
}
