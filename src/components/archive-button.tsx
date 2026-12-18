import { Archive, ArchiveRestore } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Tombol arsip berbasis form + Server Action. Tidak butuh JavaScript di client,
 * jadi bisa tetap Server Component.
 */
export function ArchiveButton({
  archived,
  action,
  hint,
}: {
  archived: boolean;
  action: () => Promise<void>;
  hint: string;
}) {
  return (
    <form action={action} className="flex flex-col gap-2">
      <Button type="submit" variant="outline" size="lg" className="h-11 w-full">
        {archived ? <ArchiveRestore aria-hidden /> : <Archive aria-hidden />}
        {archived ? "Aktifkan lagi" : "Arsipkan"}
      </Button>
      <p className="text-xs text-muted-foreground">{hint}</p>
    </form>
  );
}
