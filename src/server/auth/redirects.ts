export const DEFAULT_AUTHENTICATED_PATH = "/dashboard";
export const LOGIN_PATH = "/login";

/** Route prefixes that require a signed-in user. */
export const PROTECTED_PREFIXES = [
  "/dashboard",
  "/transactions",
  "/budgets",
  "/reports",
  "/settings",
] as const;

/** Pages only meant for signed-out visitors. */
export const AUTH_PAGES = ["/login", "/register"] as const;

const matchesPrefix = (pathname: string, prefix: string) =>
  pathname === prefix || pathname.startsWith(`${prefix}/`);

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

export function isAuthPage(pathname: string): boolean {
  return AUTH_PAGES.some((page) => matchesPrefix(pathname, page));
}

/**
 * Validates a post-login redirect target. Only same-origin relative paths are
 * allowed, which prevents open redirects such as `?next=//evil.example`.
 */
export function safeRedirectPath(target: string | null | undefined): string {
  if (!target || !target.startsWith("/") || target.startsWith("//") || target.startsWith("/\\")) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  if (isAuthPage(target.split(/[?#]/)[0] ?? "")) return DEFAULT_AUTHENTICATED_PATH;
  return target;
}

/**
 * Decides where the Proxy should send a request, based only on whether a valid
 * session cookie is present. Returns `null` to let the request through.
 */
export function resolveAuthRedirect(
  pathname: string,
  search: string,
  isAuthenticated: boolean,
): string | null {
  if (!isAuthenticated && isProtectedPath(pathname)) {
    const next = encodeURIComponent(`${pathname}${search}`);
    return `${LOGIN_PATH}?next=${next}`;
  }
  if (isAuthenticated && isAuthPage(pathname)) {
    return DEFAULT_AUTHENTICATED_PATH;
  }
  return null;
}
