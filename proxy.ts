import { NextResponse, type NextRequest } from "next/server";

// Runs before every page (not /api or static files):
// 1. A Content-Security-Policy with a fresh nonce. Next adds the nonce to its own
//    scripts; anything else (an injected <script>) is blocked.
// 2. Redirects on the session cookie, so logged-out visitors never see the portal
//    flash before being sent to /login (and logged-in ones skip the login page).

const dev = process.env.NODE_ENV !== "production";
const REFRESH_COOKIE = dev ? "rp_rt" : "__Host-rp_rt";
const MAPS = !!process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

/** Pages for signed-out visitors only. verify-email and the password pages work either way. */
const SIGNED_OUT_ONLY = ["/login", "/signup"];
const PUBLIC = [...SIGNED_OUT_ONLY, "/verify-email", "/forgot-password", "/reset-password"];

function csp(nonce: string) {
  const google = "https://*.googleapis.com https://*.gstatic.com https://*.google.com";
  return [
    "default-src 'self'",
    // 'strict-dynamic': scripts loaded by our nonce'd scripts (the Maps loader) are allowed.
    // Google Maps needs 'unsafe-eval' for some features; React needs it in development.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https:${dev || MAPS ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    `img-src 'self' data: blob: ${google} https://*.ggpht.com`,
    "font-src 'self' https://fonts.gstatic.com",
    // The API is same-origin (/api); Maps talks to Google.
    `connect-src 'self' ${google}${dev ? " ws:" : ""}`,
    "worker-src 'self' blob:",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const signedIn = !!req.cookies.get(REFRESH_COOKIE)?.value;

  if (!signedIn && !PUBLIC.includes(pathname)) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = pathname === "/" ? "" : `?next=${encodeURIComponent(pathname + search)}`;
    return NextResponse.redirect(url);
  }
  if (signedIn && SIGNED_OUT_ONLY.includes(pathname)) {
    const next = req.nextUrl.searchParams.get("next");
    let url = new URL("/", req.url);
    if (next && next.startsWith("/") && !next.startsWith("//")) {
      const target = new URL(next, req.url);
      if (target.origin === url.origin) url = target; // never redirect off-site
    }
    return NextResponse.redirect(url);
  }

  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce);
  const headers = new Headers(req.headers);
  headers.set("x-nonce", nonce);
  headers.set("content-security-policy", policy); // Next reads the nonce from here

  const res = NextResponse.next({ request: { headers } });
  res.headers.set("Content-Security-Policy", policy);
  // Pages are per-visitor (nonce, session): never store them in shared caches.
  res.headers.set("Cache-Control", "private, no-store, max-age=0");
  return res;
}

export const config = {
  matcher: [
    {
      source: "/((?!api/|_next/static|_next/image|favicon.ico|icon.svg|robots.txt).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
