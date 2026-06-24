import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

// Optimistic check: presence of the session cookie. Real authorization is
// enforced in server actions / pages via auth.api.getSession.
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/transactions",
  "/settlements",
  "/reports",
  "/admin",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = getSessionCookie(request);

  const isProtected = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );

  if (isProtected && !hasSession) {
    const url = new URL("/login", request.url);
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // Note: redirecting logged-in users away from /login is handled in the login
  // page via a real session check (auth.api.getSession), NOT here — an
  // optimistic cookie-presence check would loop forever against a stale cookie
  // (page redirects to /login, middleware redirects back).
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/transactions/:path*", "/settlements/:path*", "/reports/:path*", "/admin/:path*"],
};
