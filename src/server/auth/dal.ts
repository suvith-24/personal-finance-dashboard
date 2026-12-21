import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db";
import { LOGIN_PATH } from "./redirects";
import { readSession } from "./session";

/**
 * Data Access Layer for authentication.
 *
 * Every page, Server Action and Route Handler that touches user data goes
 * through these helpers, so authorization is enforced next to the data rather
 * than relying on the Proxy's optimistic cookie check.
 */

/** The user fields that are safe to send to the client. */
export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  currency: string;
};

/**
 * Returns the signed-in user or redirects to the login page. Memoized per
 * request with React `cache`, so multiple components can call it freely.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser> => {
  const session = await readSession();
  if (!session) redirect(LOGIN_PATH);

  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { id: true, name: true, email: true, currency: true },
  });
  // A valid token for a deleted account is treated as signed out.
  if (!user) redirect(LOGIN_PATH);

  return user;
});

/**
 * Lightweight check for Server Actions and Route Handlers: returns the user id
 * from a verified session, or `null` when the request is not authenticated.
 */
export async function getSessionUserId(): Promise<string | null> {
  const session = await readSession();
  return session?.userId ?? null;
}

/**
 * For Server Actions: returns the signed-in user's id, or redirects to the
 * login page when the session has expired.
 */
export async function requireUserId(): Promise<string> {
  const userId = await getSessionUserId();
  if (!userId) redirect(LOGIN_PATH);
  return userId;
}

/**
 * For Route Handlers: the signed-in user, or `null` without redirecting, so a
 * download link can answer with 401 instead of an HTML login page.
 */
export async function getSessionUser(): Promise<CurrentUser | null> {
  const userId = await getSessionUserId();
  if (!userId) return null;
  return db.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, currency: true },
  });
}
