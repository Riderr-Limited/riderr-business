import "server-only";

// The merchant's Riderr tokens live in httpOnly cookies, out of reach of page
// scripts. Only the /api proxy (app/api/[...path]/route.ts) reads them.

// The backend's routes live under /api. Accept the server address with or without it
// ("https://riderr-backend.onrender.com" or "https://riderr-backend.onrender.com/api").
const configured = (process.env.RIDERR_API_URL || process.env.NEXT_PUBLIC_API_URL || "https://riderr-backend.onrender.com").trim().replace(/\/+$/, "");
export const API_URL = /\/api$/.test(configured) ? configured : `${configured}/api`;

const secure = process.env.NODE_ENV === "production";
// __Host- cookies must be Secure, Path=/ and have no Domain: they can't be set
// by a subdomain or over plain http. Not available on http://localhost.
const prefix = secure ? "__Host-" : "";
export const ACCESS_COOKIE = `${prefix}rp_at`;
export const REFRESH_COOKIE = `${prefix}rp_rt`;

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

/** Seconds until the JWT expires (not verified: the backend does that). */
export function secondsLeft(jwt: string): number | null {
  try {
    const payload = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
    return typeof payload.exp === "number" ? payload.exp - Math.floor(Date.now() / 1000) : null;
  } catch {
    return null;
  }
}

const DAY = 24 * 60 * 60;

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure, sameSite: "strict" as const, path: "/", maxAge: Math.max(0, Math.floor(maxAge)) };
}

/** Set-Cookie values for a new pair of tokens. */
export function tokenCookies(t: Tokens) {
  return [
    { name: ACCESS_COOKIE, value: t.accessToken, ...cookieOptions(secondsLeft(t.accessToken) ?? 30 * 60) },
    { name: REFRESH_COOKIE, value: t.refreshToken, ...cookieOptions(secondsLeft(t.refreshToken) ?? 30 * DAY) },
  ];
}

export function clearedCookies() {
  return [
    { name: ACCESS_COOKIE, value: "", ...cookieOptions(0) },
    { name: REFRESH_COOKIE, value: "", ...cookieOptions(0) },
  ];
}

// Refresh tokens rotate: the backend accepts each one once. Requests that need a
// refresh at the same time share one call, so they don't log each other out.
const inflight = new Map<string, Promise<Tokens | null>>();

export function refreshTokens(refreshToken: string, forwardedFor: string | null): Promise<Tokens | null> {
  const existing = inflight.get(refreshToken);
  if (existing) return existing;
  const p = (async () => {
    try {
      const res = await fetch(`${API_URL}/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json", ...(forwardedFor ? { "X-Forwarded-For": forwardedFor } : {}) },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!res.ok) return null;
      const json = await res.json();
      const at = json?.data?.accessToken;
      if (!at) return null;
      return { accessToken: at, refreshToken: json.data.refreshToken || refreshToken };
    } catch {
      return null;
    } finally {
      // Keep the result briefly for requests that arrive just after.
      setTimeout(() => inflight.delete(refreshToken), 10_000);
    }
  })();
  inflight.set(refreshToken, p);
  return p;
}
