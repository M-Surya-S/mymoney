"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAuth } from "@/lib/auth";
import {
  assertId,
  readForm,
  serviceErrorState,
  validationErrorState,
  type FormState,
} from "@/lib/form-state";
import { createPreset, deletePreset, movePreset, updatePreset } from "@/lib/services/presets";
import { PresetSchema } from "@/lib/validation/preset";

const LIST_PATH = "/pengaturan/preset";
const FIELDS = ["name", "categoryId", "accountId", "amount"] as const;

export async function createPresetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = PresetSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createPreset(user.id, parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

export async function updatePresetAction(
  id: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = PresetSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await updatePreset(user.id, assertId(id), parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

// Dipakai dengan useActionState; state sebelumnya tidak dibutuhkan.
export async function deletePresetAction(id: number): Promise<FormState> {
  const user = await requireAuth();
  const result = await deletePreset(user.id, assertId(id));
  if (!result.ok) return serviceErrorState(result);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

/** Dipakai langsung sebagai action <form>, jadi tombol naik/turun bekerja tanpa JavaScript. */
export async function movePresetAction(id: number, direction: "up" | "down"): Promise<void> {
  const user = await requireAuth();
  await movePreset(user.id, assertId(id), direction === "up" ? "up" : "down");
  revalidatePath("/", "layout");
}
