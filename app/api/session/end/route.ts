import { NextResponse, type NextRequest } from "next/server";
import { clearedCookies } from "@/lib/server/session";

// POST /api/session/end: forget the session cookies (after the backend refused
// the refresh token). Logging out normally goes through /api/auth/logout.

export const dynamic = "force-dynamic";

export function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (origin && new URL(origin).host !== host) {
    return NextResponse.json({ success: false, code: "CSRF_REJECTED", message: "Request refused" }, { status: 403 });
  }
  const res = NextResponse.json({ success: true }, { headers: { "Cache-Control": "private, no-store, max-age=0" } });
  for (const c of clearedCookies()) res.cookies.set(c);
  return res;
}
