import { describe, expect, it } from "vitest";
import { isActivePath } from "@/lib/navigation";

describe("isActivePath", () => {
  it("matches the exact route", () => {
    expect(isActivePath("/transactions", "/transactions")).toBe(true);
  });

  it("matches nested routes", () => {
    expect(isActivePath("/transactions/abc123", "/transactions")).toBe(true);
  });

  it("ignores a trailing slash", () => {
    expect(isActivePath("/budgets/", "/budgets")).toBe(true);
  });

  it("does not match routes that only share a prefix", () => {
    expect(isActivePath("/transactions-archive", "/transactions")).toBe(false);
  });

  it("treats the root route as exact-match only", () => {
    expect(isActivePath("/", "/")).toBe(true);
    expect(isActivePath("/dashboard", "/")).toBe(false);
  });
});
