import "server-only";
import { io } from "next/cache";
import { cookies } from "next/headers";
import {
  SESSION_COOKIE_NAME,
  createSessionToken,
  getSessionSecret,
  verifySessionToken,
  type SessionPayload,
} from "./session-token";

/** Issues a session for the user and stores it in an httpOnly cookie. */
export async function createSession(userId: string): Promise<void> {
  const { token, expiresAt } = await createSessionToken(userId, getSessionSecret());
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function deleteSession(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

/** Reads and verifies the session cookie of the current request. */
export async function readSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  // With Partial Prefetching, cookies() can resolve during a runtime prerender.
  // Verifying expiry reads the current time, so mark the boundary with io()
  // to keep the check (and everything that depends on it) request-time only.
  await io();
  return verifySessionToken(token, getSessionSecret());
}
