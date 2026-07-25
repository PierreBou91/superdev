import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic check: presence of the session cookie. Real authorization is
 * enforced in server actions / pages via auth.api.getSession — every page under
 * `(app)` goes through `requireUser()` in its layout.
 *
 * Protected by DEFAULT: anything not listed here needs a session cookie, so a
 * new page under `(app)` is covered without touching this file. The previous
 * shape — an allowlist of protected prefixes — had already drifted: iteration 4
 * added /reservations and never added it here.
 *
 * `config.matcher` below must stay a static literal (Next statically analyses
 * it at build time and ignores computed values), so it cannot be derived from
 * this set.
 */
const PUBLIC_PATHS = new Set(["/", "/login"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (!getSessionCookie(request)) {
    const url = new URL("/login", request.url);
    url.searchParams.set("redirect", pathname);
    return NextResponse.redirect(url);
  }

  // Note: redirecting logged-in users away from /login is handled in the login
  // page via a real session check (auth.api.getSession), NOT here — an
  // optimistic cookie-presence check would loop forever against a stale cookie
  // (page redirects to /login, proxy redirects back).
  return NextResponse.next();
}

export const config = {
  // Everything except API routes and build/static assets. API routes are
  // deliberately excluded: they answer with a JSON 401 of their own, and
  // redirecting them to /login would turn a fetch's 401 into a redirect.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
