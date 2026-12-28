import { getCurrentUser } from "@/lib/auth";

/** Label di atas setiap halaman, hanya untuk user demo. */
export async function DemoBanner() {
  // Halaman di bawahnya juga meminta user ini, tetapi berkat cache() di
  // getCurrentUser, database hanya ditanya sekali.
  const user = await getCurrentUser();
  if (!user?.isDemo) return null;

  return (
    <div className="mx-auto w-full max-w-md px-4 pt-3">
      <p className="rounded-lg bg-amber-100 px-3 py-2 text-center text-xs text-amber-900">
        Mode demo · data fiktif, berlaku 12 jam
      </p>
    </div>
  );
}
