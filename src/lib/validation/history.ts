import { TRANSACTION_TYPES, type TransactionType } from "@/db/schema";

/** Filter halaman Riwayat. Disimpan di URL supaya tombol back dan bookmark berfungsi. */
export type HistoryFilters = {
  /** "YYYY-MM" */
  month: string;
  accountId: number | null;
  categoryId: number | null;
  type: TransactionType | null;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

function positiveId(value: string | undefined): number | null {
  if (!value || !/^\d{1,9}$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}

/**
 * Parameter URL dari luar tidak bisa dipercaya, tapi filter yang salah
 * cukup diabaikan (tampil seperti tanpa filter), tidak perlu halaman error.
 */
export function parseHistoryFilters(params: RawParams, today: string): HistoryFilters {
  const currentMonth = today.slice(0, 7);
  const month = first(params.bulan);
  const validMonth = month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && month <= currentMonth;
  const type = first(params.jenis);

  return {
    month: validMonth ? month : currentMonth,
    accountId: positiveId(first(params.akun)),
    categoryId: positiveId(first(params.pos)),
    type: TRANSACTION_TYPES.includes(type as TransactionType) ? (type as TransactionType) : null,
  };
}

/** Kebalikan parseHistoryFilters: filter -> query string URL. */
export function toHistoryQuery(filters: HistoryFilters): string {
  const params = new URLSearchParams({ bulan: filters.month });
  if (filters.accountId) params.set("akun", String(filters.accountId));
  if (filters.categoryId) params.set("pos", String(filters.categoryId));
  if (filters.type) params.set("jenis", filters.type);
  return params.toString();
}
