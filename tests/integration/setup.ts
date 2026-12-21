import { afterAll, beforeEach } from "vitest";
import { db } from "@/lib/db";
import { assertTestDatabaseUrl } from "./test-database";

// The Prisma client reads DATABASE_URL, which the integration project points at the
// test database. Check it once more before any data is deleted.
if (process.env.DATABASE_URL !== assertTestDatabaseUrl(process.env.TEST_DATABASE_URL)) {
  throw new Error("Integration tests must run with DATABASE_URL set to TEST_DATABASE_URL.");
}

beforeEach(async () => {
  // Deleting users cascades to everything they own; listing every table keeps
  // the reset complete even if a future table stops cascading.
  await db.$executeRawUnsafe(
    'TRUNCATE TABLE "budgets", "transactions", "categories", "users" RESTART IDENTITY CASCADE',
  );
});

afterAll(async () => {
  await db.$disconnect();
});
