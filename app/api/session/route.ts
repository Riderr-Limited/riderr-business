import { NextResponse, type NextRequest } from "next/server";
import { REFRESH_COOKIE } from "@/lib/server/session";

// GET /api/session: whether this browser has a portal session. Tokens stay in
// httpOnly cookies; page scripts only learn yes or no.

export const dynamic = "force-dynamic";

export function GET(req: NextRequest) {
  return NextResponse.json(
    { authenticated: !!req.cookies.get(REFRESH_COOKIE)?.value },
    { headers: { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" } },
  );
}
