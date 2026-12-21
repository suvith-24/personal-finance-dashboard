import { describe, expect, it } from "vitest";
import {
  isAuthPage,
  isProtectedPath,
  resolveAuthRedirect,
  safeRedirectPath,
} from "@/server/auth/redirects";

describe("safeRedirectPath", () => {
  it("keeps same-origin relative paths", () => {
    expect(safeRedirectPath("/transactions?type=EXPENSE")).toBe("/transactions?type=EXPENSE");
  });

  it.each([
    undefined,
    null,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "javascript:alert(1)",
    "transactions",
  ])("falls back to the dashboard for unsafe target %s", (target) => {
    expect(safeRedirectPath(target)).toBe("/dashboard");
  });

  it("does not redirect back to an auth page", () => {
    expect(safeRedirectPath("/login?next=/x")).toBe("/dashboard");
  });
});

describe("route classification", () => {
  it("recognizes protected routes and their children", () => {
    expect(isProtectedPath("/dashboard")).toBe(true);
    expect(isProtectedPath("/transactions/abc")).toBe(true);
    expect(isProtectedPath("/")).toBe(false);
    expect(isProtectedPath("/dashboards")).toBe(false);
  });

  it("recognizes auth pages", () => {
    expect(isAuthPage("/login")).toBe(true);
    expect(isAuthPage("/register")).toBe(true);
    expect(isAuthPage("/settings")).toBe(false);
  });
});

describe("resolveAuthRedirect", () => {
  it("sends signed-out visitors to login and remembers where they were going", () => {
    expect(resolveAuthRedirect("/budgets", "?month=2026-12", false)).toBe(
      "/login?next=%2Fbudgets%3Fmonth%3D2026-12",
    );
  });

  it("sends signed-in users away from auth pages", () => {
    expect(resolveAuthRedirect("/login", "", true)).toBe("/dashboard");
  });

  it("lets other requests through", () => {
    expect(resolveAuthRedirect("/dashboard", "", true)).toBeNull();
    expect(resolveAuthRedirect("/login", "", false)).toBeNull();
    expect(resolveAuthRedirect("/", "", false)).toBeNull();
  });
});
