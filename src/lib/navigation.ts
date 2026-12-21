/**
 * Whether a navigation item should be highlighted for the current pathname.
 * Matches the exact route and any nested route (`/transactions/123`), but not
 * routes that merely share a prefix (`/transactions-archive`).
 */
export function isActivePath(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  return normalized === href || normalized.startsWith(`${href}/`);
}
