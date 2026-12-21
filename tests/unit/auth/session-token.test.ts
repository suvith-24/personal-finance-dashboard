import { describe, expect, it } from "vitest";
import {
  SESSION_DURATION_SECONDS,
  createSessionToken,
  getSessionSecret,
  verifySessionToken,
} from "@/server/auth/session-token";

const secret = getSessionSecret("a-test-secret-that-is-at-least-32-characters");
const otherSecret = getSessionSecret("another-test-secret-that-is-32-characters!");
const now = new Date("2026-12-21T12:00:00.000Z");

describe("getSessionSecret", () => {
  it.each([undefined, "", "too-short"])("rejects a missing or short secret (%s)", (value) => {
    expect(() => getSessionSecret(value)).toThrow(/AUTH_SECRET/);
  });
});

describe("session tokens", () => {
  it("round-trips the user id and expiry", async () => {
    const { token, expiresAt } = await createSessionToken("user_123", secret, now);
    expect(expiresAt.getTime() - now.getTime()).toBe(SESSION_DURATION_SECONDS * 1000);

    const session = await verifySessionToken(token, secret, now);
    expect(session).toEqual({ userId: "user_123", expiresAt });
  });

  it("returns null for a missing token", async () => {
    expect(await verifySessionToken(undefined, secret)).toBeNull();
    expect(await verifySessionToken("", secret)).toBeNull();
  });

  it("rejects a token signed with a different secret", async () => {
    const { token } = await createSessionToken("user_123", otherSecret, now);
    expect(await verifySessionToken(token, secret, now)).toBeNull();
  });

  it("rejects a tampered token", async () => {
    const { token } = await createSessionToken("user_123", secret, now);
    const [header, payload, signature] = token.split(".");
    const forged = Buffer.from(JSON.stringify({ sub: "admin" })).toString("base64url");
    expect(await verifySessionToken(`${header}.${forged}.${signature}`, secret, now)).toBeNull();
    expect(payload).not.toBe(forged);
  });

  it("rejects an expired token", async () => {
    const { token } = await createSessionToken("user_123", secret, now);
    const afterExpiry = new Date(now.getTime() + (SESSION_DURATION_SECONDS + 60) * 1000);
    expect(await verifySessionToken(token, secret, afterExpiry)).toBeNull();
  });

  it("rejects garbage input", async () => {
    expect(await verifySessionToken("not.a.jwt", secret)).toBeNull();
  });
});
