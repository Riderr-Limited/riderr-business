"use client";

import type { Pagination } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "https://riderr-backend.onrender.com/api").replace(/\/+$/, "");

const STORAGE_KEY = "riderr_portal_session";

export interface Session {
  accessToken: string;
  refreshToken: string;
}

/** An error answer from the API: branch on `code`, show `message`. */
export class ApiError extends Error {
  status: number;
  code: string | null;
  body: unknown;

  constructor(status: number, code: string | null, message: string, body?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.body = body;
  }
}

// ---- session storage ------------------------------------------------------

let session: Session | null = null;
let loaded = false;
const sessionListeners = new Set<(s: Session | null) => void>();

export function getSession(): Session | null {
  if (!loaded && typeof window !== "undefined") {
    loaded = true;
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      session = raw ? (JSON.parse(raw) as Session) : null;
    } catch {
      session = null;
    }
  }
  return session;
}

export function setSession(next: Session | null) {
  session = next;
  loaded = true;
  if (typeof window !== "undefined") {
    if (next) window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    else window.localStorage.removeItem(STORAGE_KEY);
  }
  sessionListeners.forEach((fn) => fn(next));
}

export function onSessionChange(fn: (s: Session | null) => void): () => void {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
}

// ---- requests -------------------------------------------------------------

type Query = Record<string, string | number | boolean | null | undefined | string[]>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  query?: Query;
  /** Send without the Authorization header (sign-up, login...). */
  anonymous?: boolean;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
  pagination?: Pagination;
}

function buildUrl(path: string, query?: Query) {
  const url = new URL(API_URL + path);
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      url.searchParams.set(k, Array.isArray(v) ? v.join(",") : String(v));
    }
  }
  return url.toString();
}

let refreshing: Promise<boolean> | null = null;

/** Swap the refresh token for new tokens. Concurrent callers share one request. */
async function refreshSession(): Promise<boolean> {
  const current = getSession();
  if (!current?.refreshToken) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(buildUrl("/auth/refresh"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ refreshToken: current.refreshToken }),
        });
        if (!res.ok) return false;
        const json = await res.json();
        if (!json?.data?.accessToken) return false;
        setSession({ accessToken: json.data.accessToken, refreshToken: json.data.refreshToken || current.refreshToken });
        return true;
      } catch {
        return false;
      } finally {
        // Let the next 401 try again later.
        setTimeout(() => (refreshing = null), 0);
      }
    })();
  }
  return refreshing;
}

async function send(path: string, opts: RequestOptions): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const s = getSession();
  if (!opts.anonymous && s?.accessToken) headers.Authorization = `Bearer ${s.accessToken}`;
  return fetch(buildUrl(path, opts.query), {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
}

/** Call the API. Resolves with the whole success envelope, throws ApiError otherwise. */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
  let res: Response;
  try {
    res = await send(path, opts);
    if (res.status === 401 && !opts.anonymous && getSession()) {
      if (await refreshSession()) {
        res = await send(path, opts);
      }
      if (res.status === 401) setSession(null);
    }
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach Riderr. Check your connection and try again.");
  }

  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    // Non-JSON answer (proxy error page etc.).
  }
  const body = json as { success?: boolean; code?: string; message?: string; errors?: { msg?: string }[] } | null;

  if (!res.ok || body?.success === false) {
    const message =
      body?.message ||
      body?.errors?.[0]?.msg ||
      (res.status === 429 ? "Too many attempts. Try again later." : `Something went wrong (HTTP ${res.status}).`);
    throw new ApiError(res.status, body?.code || null, message, body);
  }
  return body as ApiResponse<T>;
}

/** Shorthand for when only `data` matters. */
export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  return (await request<T>(path, opts)).data;
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return "Something went wrong.";
}
