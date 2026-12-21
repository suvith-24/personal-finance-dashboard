import { getRounds } from "bcryptjs";
import { describe, expect, it } from "vitest";
import {
  BCRYPT_COST,
  TIMING_SAFE_DUMMY_HASH,
  hashPassword,
  verifyPassword,
} from "@/server/auth/password";

describe("password hashing", () => {
  it("hashes with a salt and verifies the original password", async () => {
    // A low cost keeps the test fast; production uses BCRYPT_COST.
    const [first, second] = await Promise.all([
      hashPassword("correct horse 1", 4),
      hashPassword("correct horse 1", 4),
    ]);
    expect(first).not.toBe(second);
    expect(await verifyPassword("correct horse 1", first)).toBe(true);
    expect(await verifyPassword("wrong horse 1", first)).toBe(false);
  });

  it("uses a production cost of at least 12", () => {
    expect(BCRYPT_COST).toBeGreaterThanOrEqual(12);
  });

  it("ships a real dummy hash with the production cost, so failed lookups take full time", async () => {
    expect(getRounds(TIMING_SAFE_DUMMY_HASH)).toBe(BCRYPT_COST);
    expect(await verifyPassword("anything", TIMING_SAFE_DUMMY_HASH)).toBe(false);
  });
});
