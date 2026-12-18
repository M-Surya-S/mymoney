export type ServiceResult =
  | { ok: true; id: number }
  | { ok: false; error: string; field?: string };

/** Error MySQL "Duplicate entry" (1062). Drizzle membungkus error asli di `cause`. */
export function isDuplicateKeyError(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "ER_DUP_ENTRY") return true;
  }
  return false;
}
