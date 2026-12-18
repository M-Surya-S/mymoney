"use client";

import { useState } from "react";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type SelectOption = {
  value: string;
  label: string;
  group?: string;
  /** Teks lebih pendek di tombol saat opsi ini terpilih (misalnya "Akun" untuk "Semua akun"). */
  triggerLabel?: string;
};

type Props = {
  id: string;
  /** Nama field form; Base UI Select membuat hidden input dengan nama ini. */
  name: string;
  options: SelectOption[];
  placeholder: string;
  /** Mode controlled: nilai dikelola komponen induk. */
  value?: string;
  onValueChange?: (value: string) => void;
  /** Mode uncontrolled: nilai awal saja. */
  defaultValue?: string;
  required?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
  /** Untuk dropdown tanpa <label> yang terlihat, misalnya filter. */
  "aria-label"?: string;
};

/**
 * Dropdown custom (shadcn/Base UI) untuk form. Opsi dengan `group` yang sama
 * dikelompokkan di bawah judul grup.
 */
export function FormSelect({
  id,
  name,
  options,
  placeholder,
  value,
  onValueChange,
  defaultValue = "",
  required,
  className,
  ...aria
}: Props) {
  // Kalau `value` tidak diberikan, komponen menyimpan nilainya sendiri.
  const [internal, setInternal] = useState(defaultValue);
  const current = value ?? internal;

  const groups = new Map<string | undefined, SelectOption[]>();
  for (const option of options) {
    groups.set(option.group, [...(groups.get(option.group) ?? []), option]);
  }

  return (
    <Select
      name={name}
      required={required}
      // Base UI memakai null untuk "belum dipilih".
      value={current === "" ? null : current}
      onValueChange={(next) => {
        const v = next == null ? "" : String(next);
        setInternal(v);
        onValueChange?.(v);
      }}
      // `items` dipakai SelectValue untuk menampilkan teks opsi terpilih di tombol.
      items={options.map((o) => ({ value: o.value, label: o.triggerLabel ?? o.label }))}
    >
      <SelectTrigger
        id={id}
        // Tinggi bawaan shadcn memakai data-[size=default]:h-8, jadi ditimpa dengan selector yang sama.
        className={cn("w-full text-base data-[size=default]:h-11 md:text-sm", className)}
        {...aria}
      >
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent alignItemWithTrigger={false} className="max-h-80">
        {[...groups].map(([group, items]) => (
          <SelectGroup key={group ?? "-"}>
            {group && <SelectLabel>{group}</SelectLabel>}
            {items.map((o) => (
              <SelectItem key={o.value} value={o.value} className="min-h-10">
                {o.label}
              </SelectItem>
            ))}
          </SelectGroup>
        ))}
      </SelectContent>
    </Select>
  );
}
