import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthRedirect } from "@/server/auth/redirects";
import {
  SESSION_COOKIE_NAME,
  getSessionSecret,
  verifySessionToken,
} from "@/server/auth/session-token";

/**
 * Optimistic route protection: verifies only the signed session cookie (no
 * database access) and redirects before rendering. Real authorization happens
 * in the Data Access Layer next to every data read and mutation.
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token, getSessionSecret());

  const target = resolveAuthRedirect(
    request.nextUrl.pathname,
    request.nextUrl.search,
    session !== null,
  );
  if (!target) return NextResponse.next();

  const response = NextResponse.redirect(new URL(target, request.nextUrl));
  // Clear a cookie that is present but no longer valid (expired or tampered).
  if (token && !session) response.cookies.delete(SESSION_COOKIE_NAME);
  return response;
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/transactions/:path*",
    "/budgets/:path*",
    "/reports/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
