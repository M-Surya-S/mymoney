import { CircleCheck } from "lucide-react";

export function SuccessMessage({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="flex items-center gap-2 rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
    >
      <CircleCheck className="size-4 shrink-0" aria-hidden />
      {children}
    </p>
  );
}
