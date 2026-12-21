"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { DEMO_ACCOUNT } from "@/config/demo";
import { isAppError } from "@/lib/errors";
import { errorState, formText, validationErrorState, type FormState } from "@/lib/form-state";
import {
  loginSchema,
  registerSchema,
  type LoginField,
  type RegisterField,
} from "@/lib/validations/auth";
import { createRateLimiter } from "@/server/auth/rate-limit";
import { LOGIN_PATH, safeRedirectPath } from "@/server/auth/redirects";
import { createSession, deleteSession } from "@/server/auth/session";
import { authenticateUser, registerUser } from "@/server/services/user.service";

/** 10 login attempts per email + client address per 15 minutes. */
const loginLimiter = createRateLimiter({ limit: 10, windowMs: 15 * 60 * 1000 });

async function clientAddress(): Promise<string> {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function loginAction(
  _previous: FormState<LoginField>,
  formData: FormData,
): Promise<FormState<LoginField>> {
  const values = { email: formText(formData, "email") };
  const parsed = loginSchema.safeParse({
    email: values.email,
    password: formText(formData, "password"),
  });
  if (!parsed.success) return validationErrorState(parsed.error, values);

  const rateKey = `${parsed.data.email}|${await clientAddress()}`;
  const { allowed } = loginLimiter.consume(rateKey);
  if (!allowed) {
    return errorState(
      "Too many sign-in attempts. Please wait a few minutes and try again.",
      values,
    );
  }

  const user = await authenticateUser(parsed.data.email, parsed.data.password);
  if (!user) return errorState("Incorrect email or password.", values);

  loginLimiter.reset(rateKey);
  await createSession(user.id);
  redirect(safeRedirectPath(formText(formData, "next")));
}

export async function registerAction(
  _previous: FormState<RegisterField>,
  formData: FormData,
): Promise<FormState<RegisterField>> {
  const values = { name: formText(formData, "name"), email: formText(formData, "email") };
  const parsed = registerSchema.safeParse({
    ...values,
    password: formText(formData, "password"),
    confirmPassword: formText(formData, "confirmPassword"),
  });
  if (!parsed.success) return validationErrorState(parsed.error, values);

  let userId: string;
  try {
    const user = await registerUser(parsed.data);
    userId = user.id;
  } catch (error) {
    if (isAppError(error) && error.code === "CONFLICT") {
      return { status: "error", fieldErrors: { email: [error.message] }, values };
    }
    console.error("Registration failed", error);
    return errorState("We couldn't create your account. Please try again.", values);
  }

  await createSession(userId);
  redirect("/dashboard");
}

/** Signs in to the seeded demo account, so visitors can explore without registering. */
export async function demoLoginAction(_previous: FormState): Promise<FormState> {
  const user = await authenticateUser(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
  if (!user) {
    return errorState("The demo account isn't available. Run `npm run db:seed` to create it.");
  }
  await createSession(user.id);
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await deleteSession();
  redirect(LOGIN_PATH);
}
