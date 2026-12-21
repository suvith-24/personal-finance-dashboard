"use server";

import { formText, validationErrorState, type FormState } from "@/lib/form-state";
import { profileSchema, type ProfileField } from "@/lib/validations/profile";
import { actionErrorState } from "@/server/action-errors";
import { requireUserId } from "@/server/auth/dal";
import { revalidateApp } from "@/server/revalidate";
import { updateProfile } from "@/server/services/user.service";

export async function updateProfileAction(formData: FormData): Promise<FormState<ProfileField>> {
  const userId = await requireUserId();
  const values = { name: formText(formData, "name"), currency: formText(formData, "currency") };
  const parsed = profileSchema.safeParse(values);
  if (!parsed.success) return validationErrorState(parsed.error, values);

  try {
    await updateProfile(userId, parsed.data);
  } catch (error) {
    return actionErrorState(error, "We couldn't save your profile. Please try again.", values);
  }

  revalidateApp();
  return { status: "success", message: "Profile saved." };
}
