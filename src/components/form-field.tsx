import { Label } from "@/components/ui/label";

type Props = {
  id: string;
  label: string;
  errors?: string[];
  hint?: string;
  children: React.ReactNode;
};

/** Label + kolom + pesan error. Kolomnya perlu aria-describedby={`${id}-error`}. */
export function FormField({ id, label, errors, hint, children }: Props) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {hint && !errors?.length && <p className="text-xs text-muted-foreground">{hint}</p>}
      {errors?.length ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

/** Props aksesibilitas untuk kolom yang punya error. */
export function invalidProps(id: string, errors?: string[]) {
  return errors?.length
    ? { "aria-invalid": true as const, "aria-describedby": `${id}-error` }
    : {};
}
