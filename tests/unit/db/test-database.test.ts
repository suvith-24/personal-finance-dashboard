import { describe, expect, it } from "vitest";
import { assertTestDatabaseUrl } from "../../integration/test-database";

describe("assertTestDatabaseUrl", () => {
  it("accepts a database whose name marks it as a test database", () => {
    const url = "postgresql://u:p@localhost:5434/finance_dashboard_test?schema=public";
    expect(assertTestDatabaseUrl(url)).toBe(url);
  });

  it("refuses a missing URL or a database that is not clearly for tests", () => {
    expect(() => assertTestDatabaseUrl(undefined)).toThrow("TEST_DATABASE_URL is not set");
    expect(() =>
      assertTestDatabaseUrl("postgresql://u:p@test-host:5432/finance_dashboard"),
    ).toThrow('Refusing to run integration tests against "finance_dashboard"');
    expect(() => assertTestDatabaseUrl("not a url")).toThrow("not a valid connection string");
  });
});
