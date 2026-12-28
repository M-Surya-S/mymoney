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
  createCategory,
  deleteCategory,
  renameCategory,
  setCategoryArchived,
} from "@/lib/services/categories";
import { CategoryCreateSchema, CategoryUpdateSchema } from "@/lib/validation/category";

const LIST_PATH = "/pengaturan/pos";

export async function createCategoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, ["name", "kind"]);
  const parsed = CategoryCreateSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await createCategory(user.id, parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

export async function renameCategoryAction(
  id: number,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireAuth();
  const values = readForm(formData, ["name"]);
  const parsed = CategoryUpdateSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const result = await renameCategory(user.id, assertId(id), parsed.data);
  if (!result.ok) return serviceErrorState(result, values);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}

export async function setCategoryArchivedAction(id: number, archived: boolean): Promise<void> {
  const user = await requireAuth();
  await setCategoryArchived(user.id, assertId(id), archived === true);
  revalidatePath("/", "layout");
}

// Dipakai dengan useActionState; state sebelumnya tidak dibutuhkan.
export async function deleteCategoryAction(id: number): Promise<FormState> {
  const user = await requireAuth();
  const result = await deleteCategory(user.id, assertId(id));
  if (!result.ok) return serviceErrorState(result);

  revalidatePath("/", "layout");
  redirect(LIST_PATH);
}
