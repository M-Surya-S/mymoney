import { getCurrentUser } from "@/lib/auth";
import { DemoBadge } from "./demo-badge";

/** Label di atas setiap halaman, hanya untuk user demo. */
export async function DemoBanner() {
  // Halaman di bawahnya juga meminta user ini, tetapi berkat cache() di
  // getCurrentUser, database hanya ditanya sekali.
  const user = await getCurrentUser();
  if (!user?.demoExpiresAt) return null;

  // Yang dikirim ke browser sisa waktunya, bukan jam berakhirnya, supaya tetap
  // benar walaupun jam di perangkat pengunjung tidak tepat.
  // Komponen server dirender sekali per request, jadi membaca jam di sini aman.
  // eslint-disable-next-line react-hooks/purity
  const remainingMs = user.demoExpiresAt.getTime() - Date.now();
  return <DemoBadge remainingMs={remainingMs} />;
}
