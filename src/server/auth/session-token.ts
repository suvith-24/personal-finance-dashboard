import { jwtVerify, SignJWT } from "jose";

/**
 * Stateless session tokens (HS256-signed JWTs).
 *
 * Deliberately free of Next.js request APIs and of `server-only`, so the same
 * code runs in the Proxy, in Server Components and in unit tests.
 */

export const SESSION_COOKIE_NAME = "ledgerline_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

const ISSUER = "ledgerline";
const AUDIENCE = "ledgerline:web";

export type SessionPayload = {
  userId: string;
  expiresAt: Date;
};

export function getSessionSecret(secret = process.env.AUTH_SECRET): Uint8Array {
  if (!secret || secret.length < 32) {
    throw new Error(
      "AUTH_SECRET must be set to a random string of at least 32 characters (see .env.example).",
    );
  }
  return new TextEncoder().encode(secret);
}

export async function createSessionToken(
  userId: string,
  secret: Uint8Array,
  now: Date = new Date(),
): Promise<{ token: string; expiresAt: Date }> {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const expiresAt = new Date((issuedAt + SESSION_DURATION_SECONDS) * 1000);

  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setIssuedAt(issuedAt)
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(secret);

  return { token, expiresAt };
}

/** Returns the session for a valid token, or `null` if it is missing, tampered with or expired. */
export async function verifySessionToken(
  token: string | undefined,
  secret: Uint8Array,
  now: Date = new Date(),
): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret, {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
      currentDate: now,
    });
    if (typeof payload.sub !== "string" || typeof payload.exp !== "number") return null;
    return { userId: payload.sub, expiresAt: new Date(payload.exp * 1000) };
  } catch {
    return null;
  }
}
