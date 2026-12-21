import { compare, hash } from "bcryptjs";

/** bcrypt work factor: ~250ms per hash on modern hardware. */
export const BCRYPT_COST = 12;

export function hashPassword(password: string, cost: number = BCRYPT_COST): Promise<string> {
  return hash(password, cost);
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return compare(password, passwordHash);
}

/**
 * A valid bcrypt hash of a random string. Comparing against it when an email is
 * unknown makes failed logins take the same time whether or not the account
 * exists, which prevents account enumeration through response timing.
 */
export const TIMING_SAFE_DUMMY_HASH =
  "$2b$12$uIl2zfyUMS.DfZSZqI2uMObtbORuC0FVTIq6ezGx8rm6lja8pELQa";
