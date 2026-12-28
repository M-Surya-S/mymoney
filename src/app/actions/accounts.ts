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
import {
  createAccount,
  deleteAccount,
  setAccountArchived,
  updateAccount,
} from "@/lib/services/accounts";
import { AccountInputSchema } from "@/lib/validation/account";

const FIELDS = ["name", "type", "openingAmount", "openingDate"] as const;
const LIST_PATH = "/pengaturan/akun";

// revalidatePath("/", "layout") membuang cache halaman di router client, supaya
// halaman lain (dasbor, riwayat) juga menampilkan data terbaru.

export async function createAccountAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = AccountInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createAccount(user.id, parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

export async function updateAccountAction(
  id: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, FIELDS);
  const parsed = AccountInputSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await updateAccount(user.id, assertId(id), parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

export async function setAccountArchivedAction(id: number, archived: boolean): Promise<void> {
  const user = await requireAuth();
  await setAccountArchived(user.id, assertId(id), archived === true);
  revalidatePath("/", "layout");
}

// Dipakai dengan useActionState; state sebelumnya tidak dibutuhkan.
export async function deleteAccountAction(id: number): Promise<FormState> {
  const user = await requireAuth();
  const result = await deleteAccount(user.id, assertId(id));
  if (!result.ok) return serviceErrorState(result);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}
