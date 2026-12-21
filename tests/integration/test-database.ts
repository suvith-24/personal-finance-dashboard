import { loadEnv } from "vite";

/** TEST_DATABASE_URL from the environment, or else from `.env` files. */
export function resolveTestDatabaseUrl(): string | undefined {
  return process.env.TEST_DATABASE_URL || loadEnv("test", process.cwd(), "").TEST_DATABASE_URL;
}

/**
 * The integration suite empties tables between tests, so it refuses to run
 * against anything that does not look like a dedicated test database.
 */
export function assertTestDatabaseUrl(url: string | undefined): string {
  if (!url) {
    throw new Error(
      "TEST_DATABASE_URL is not set. Point it at a separate PostgreSQL database " +
        "(see .env.example); the integration tests delete all of its data.",
    );
  }
  let databaseName: string;
  try {
    databaseName = decodeURIComponent(new URL(url).pathname.replace(/^\//, ""));
  } catch {
    throw new Error("TEST_DATABASE_URL is not a valid connection string.");
  }
  if (!/test/i.test(databaseName)) {
    throw new Error(
      `Refusing to run integration tests against "${databaseName}": ` +
        "the test database name must contain “test”, because its data is deleted.",
    );
  }
  return url;
}
