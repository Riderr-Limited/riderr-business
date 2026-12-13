import { NextResponse, type NextRequest } from "next/server";
import {
  ACCESS_COOKIE,
  API_URL,
  REFRESH_COOKIE,
  clearedCookies,
  refreshTokens,
  secondsLeft,
  tokenCookies,
  type Tokens,
} from "@/lib/server/session";

// Same-origin proxy to the Riderr API. The browser calls /api/<path>; this adds
// the merchant's token from its httpOnly cookie and forwards to RIDERR_API_URL.

export const dynamic = "force-dynamic";

const MAX_BODY = 64 * 1024;
const TIMEOUT_MS = 30_000; // the webhook test waits for the merchant's endpoint
const REFRESH_EARLY_S = 60;

/** Backend paths the portal may call. Anything else is refused. */
const ALLOWED: { method: string; path: RegExp }[] = [
  { method: "POST", path: /^auth\/(login|logout|verify-email|resend-verification|forgot-password|reset-password)$/ },
  { method: "POST", path: /^merchant\/signup$/ },
  { method: "GET", path: /^merchant\/(account|keys|pickup-locations|webhooks|webhooks\/events|deliveries|deliveries\/[a-f0-9]{24}|deliveries\/[a-f0-9]{24}\/codes|billing|billing\/ledger)$/ },
  { method: "PUT", path: /^merchant\/(account|pickup-locations\/[a-f0-9]{24}|webhooks\/(test|live))$/ },
  { method: "POST", path: /^merchant\/(keys\/(test|live)\/roll|pickup-locations|webhooks\/(test|live)\/(secret|test)|webhooks\/events\/evt_[A-Za-z0-9_-]+\/resend|quotes|deliveries\/[a-f0-9]{24}\/cancel)$/ },
  { method: "DELETE", path: /^merchant\/pickup-locations\/[a-f0-9]{24}$/ },
];

/** These never carry the merchant's token. */
const ANONYMOUS = /^(auth\/(login|verify-email|resend-verification|forgot-password|reset-password)|merchant\/signup)$/;

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" };

function fail(status: number, code: string, message: string) {
  return NextResponse.json({ success: false, code, message }, { status, headers: NO_STORE });
}

/** Writes must come from the portal's own pages (on top of SameSite=Strict cookies). */
function sameOrigin(req: NextRequest) {
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const origin = req.headers.get("origin");
  if (!origin) return !!site; // browsers send at least one of the two on writes
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const path = (await ctx.params).path.join("/");
  const method = req.method;

  if (!ALLOWED.some((a) => a.method === method && a.path.test(path))) {
    return fail(404, "NOT_FOUND", "Not found");
  }
  if (method !== "GET" && !sameOrigin(req)) {
    return fail(403, "CSRF_REJECTED", "Request refused. Reload the page and try again.");
  }

  let body: string | undefined;
  if (method !== "GET" && method !== "DELETE") {
    body = await req.text();
    if (body.length > MAX_BODY) return fail(413, "PAYLOAD_TOO_LARGE", "Request too large");
  }

  // The backend rate-limits sign-up by IP: pass on the shopper's, not ours.
  const forwardedFor = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip");
  const anonymous = ANONYMOUS.test(path);
  const refreshToken = req.cookies.get(REFRESH_COOKIE)?.value || null;
  let accessToken = anonymous ? null : req.cookies.get(ACCESS_COOKIE)?.value || null;
  let rotated: Tokens | null = null;

  if (!anonymous && refreshToken) {
    const left = accessToken ? secondsLeft(accessToken) : null;
    if (!accessToken || (left !== null && left < REFRESH_EARLY_S)) {
      rotated = await refreshTokens(refreshToken, forwardedFor);
      if (rotated) accessToken = rotated.accessToken;
    }
  }

  const send = (token: string | null) =>
    fetch(`${API_URL}/${path}${req.nextUrl.search}`, {
      method,
      headers: {
        Accept: "application/json",
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}),
      },
      body,
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });

  let upstream: Response;
  try {
    upstream = await send(accessToken);
    // Token revoked or expired early: refresh once and retry.
    if (upstream.status === 401 && !anonymous && refreshToken && !rotated) {
      rotated = await refreshTokens(refreshToken, forwardedFor);
      if (rotated) upstream = await send(rotated.accessToken);
    }
  } catch (err) {
    const cause = (err as { cause?: { code?: string } })?.cause?.code || (err as Error)?.name || "unknown";
    const timedOut = cause === "TimeoutError" || cause === "UND_ERR_CONNECT_TIMEOUT";
    // For whoever runs the portal: why the backend couldn't be reached (no secrets in here).
    console.error(`[api proxy] ${method} /${path}: can't reach ${API_URL} (${cause})`);
    return fail(timedOut ? 504 : 502, "UPSTREAM_UNAVAILABLE", "Can't reach Riderr right now. Try again in a moment.");
  }

  let json: Record<string, unknown> | null = null;
  try {
    json = await upstream.json();
  } catch {
    json = null;
  }
  if (!json) return fail(502, "UPSTREAM_ERROR", `Riderr answered HTTP ${upstream.status}. Try again in a moment.`);

  const cookies: ReturnType<typeof tokenCookies> = [];

  if (path === "auth/login" && upstream.ok) {
    const data = json.data as { accessToken?: string; refreshToken?: string; user?: { role?: string } } | undefined;
    if (!data?.accessToken || !data.refreshToken) return fail(502, "UPSTREAM_ERROR", "Unexpected answer from Riderr.");
    if (data.user?.role !== "merchant") {
      return fail(
        403,
        "NOT_MERCHANT",
        "This is a Riderr app account, not a merchant account. To use the developer portal, sign up as a business with a different email and phone number.",
      );
    }
    cookies.push(...tokenCookies({ accessToken: data.accessToken, refreshToken: data.refreshToken }));
    // Only what the portal shows. The backend's user record carries more than page
    // scripts should see (it even includes the email verification code).
    const u = data.user as Record<string, unknown>;
    const user = Object.fromEntries(
      ["_id", "role", "email", "phone", "name", "firstName", "lastName", "isVerified", "emailVerified"].filter((k) => k in u).map((k) => [k, u[k]]),
    );
    json = { success: true, message: json.message, data: { user } };
  } else if (path === "auth/verify-email" && json.data && typeof json.data === "object") {
    // Never hand tokens to page scripts.
    const { accessToken: _a, refreshToken: _r, ...rest } = json.data as Record<string, unknown>;
    void _a;
    void _r;
    json = { ...json, data: rest };
  }

  let status = upstream.status;
  if (path === "auth/logout") {
    cookies.push(...clearedCookies());
    status = 200;
    json = { success: true, message: "Logged out" };
  } else if (rotated) {
    cookies.push(...tokenCookies(rotated));
  }

  if (status === 401 && !anonymous) {
    // Don't clear cookies here: a parallel request may have just rotated them.
    // The client retries once, then ends the session (POST /api/session/end).
    json = { success: false, code: "SESSION_EXPIRED", message: "Your session has ended. Log in again." };
  }

  const res = NextResponse.json(json, { status, headers: NO_STORE });
  for (const c of cookies) res.cookies.set(c);
  return res;
}

export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
