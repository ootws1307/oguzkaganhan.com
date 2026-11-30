import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

// Sign-in itself, and the sync endpoint the server's timer calls with a secret.
const PUBLIC_PATHS = ["/login", "/api/auth", "/api/sync"];

/**
 * A cheap first gate: no session cookie, no panel. The session itself is
 * verified against the database by requireAdmin() on every page and action.
 */
export default function proxy(request: NextRequest) {
  const isPublic = PUBLIC_PATHS.some((path) => request.nextUrl.pathname.startsWith(path));
  if (isPublic || getSessionCookie(request)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.search = "";
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
