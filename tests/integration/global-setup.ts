import { execFileSync } from "node:child_process";
import path from "node:path";
import { assertTestDatabaseUrl, resolveTestDatabaseUrl } from "./test-database";

/**
 * Runs once before the integration suite: applies any pending migrations to
 * the test database, so the tests run against the current schema. This never
 * drops data; each test starts from empty tables instead (see setup.ts).
 */
export default function setup() {
  const url = assertTestDatabaseUrl(resolveTestDatabaseUrl());
  const prismaCli = path.join(process.cwd(), "node_modules", "prisma", "build", "index.js");

  try {
    execFileSync(process.execPath, [prismaCli, "migrate", "deploy"], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
  } catch (error) {
    const output = (error as { stderr?: Buffer }).stderr?.toString().trim();
    throw new Error(`Could not migrate the test database.\n${output ?? String(error)}`);
  }
}
