"use client";

import type { Pagination } from "./types";

// The browser talks only to the portal's own /api proxy (app/api/[...path]/route.ts).
// The merchant's tokens are in httpOnly cookies that this code never sees.
const BASE = "/api";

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

// ---- session state (yes/no only) -----------------------------------------

/** null: not checked yet. */
let authenticated: boolean | null = null;
const listeners = new Set<() => void>();

export function getAuthenticated() {
  return authenticated;
}

export function setAuthenticated(v: boolean) {
  if (authenticated === v) return;
  authenticated = v;
  if (!v) clearCache();
  listeners.forEach((fn) => fn());
}

export function onAuthChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let checking: Promise<void> | null = null;

/** Ask the server whether the session cookie is there. */
export function checkSession(): Promise<void> {
  if (!checking) {
    checking = fetch(`${BASE}/session`, { cache: "no-store", credentials: "same-origin" })
      .then((r) => r.json())
      .then((j) => setAuthenticated(!!j?.authenticated))
      .catch(() => setAuthenticated(false))
      .finally(() => (checking = null));
  }
  return checking;
}

export async function endSession() {
  try {
    await fetch(`${BASE}/session/end`, { method: "POST", credentials: "same-origin" });
  } catch {
    // The cookies expire on their own.
  }
  setAuthenticated(false);
}

// ---- in-memory cache for GETs (cleared on logout) ------------------------

export interface CacheEntry {
  res: ApiResponse<unknown>;
  at: number;
}
const cache = new Map<string, CacheEntry>();
const inflightGets = new Map<string, Promise<ApiResponse<unknown>>>();

export function cached(key: string): CacheEntry | undefined {
  return cache.get(key);
}

/** Forget cached GETs whose path starts with `prefix` (all of them without one). */
export function clearCache(prefix?: string) {
  if (!prefix) return cache.clear();
  for (const k of cache.keys()) if (k.startsWith(prefix)) cache.delete(k);
}

// ---- requests -------------------------------------------------------------

type Query = Record<string, string | number | boolean | null | undefined | string[]>;

export interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  query?: Query;
}

export interface ApiResponse<T> {
  success: true;
  data: T;
  message?: string;
  pagination?: Pagination;
}

export function buildPath(path: string, query?: Query) {
  const params = new URLSearchParams();
  if (query) {
    for (const [k, v] of Object.entries(query)) {
      if (v === undefined || v === null || v === "") continue;
      params.set(k, Array.isArray(v) ? v.join(",") : String(v));
    }
  }
  const qs = params.toString();
  return qs ? `${path}?${qs}` : path;
}

async function send(target: string, opts: RequestOptions) {
  return fetch(BASE + target, {
    method: opts.method || "GET",
    headers: {
      Accept: "application/json",
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
  });
}

async function parse(res: Response) {
  try {
    return (await res.json()) as { success?: boolean; code?: string; message?: string; errors?: { msg?: string }[] } | null;
  } catch {
    return null;
  }
}

async function run<T>(target: string, opts: RequestOptions): Promise<ApiResponse<T>> {
  let res: Response;
  let body: Awaited<ReturnType<typeof parse>>;
  try {
    res = await send(target, opts);
    body = await parse(res);
    if (res.status === 401 && body?.code === "SESSION_EXPIRED") {
      // Another request may have just renewed the session: try once more.
      await new Promise((r) => setTimeout(r, 300));
      res = await send(target, opts);
      body = await parse(res);
      if (res.status === 401) await endSession();
    }
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Can't reach Riderr. Check your connection and try again.");
  }

  if (!res.ok || body?.success === false) {
    const message =
      body?.message ||
      body?.errors?.[0]?.msg ||
      (res.status === 429 ? "Too many attempts. Try again later." : `Something went wrong (HTTP ${res.status}).`);
    throw new ApiError(res.status, body?.code || null, message, body);
  }
  return body as unknown as ApiResponse<T>;
}

/**
 * Call the API. Resolves with the whole success envelope, throws ApiError otherwise.
 * Identical GETs in flight share one request; their answers are cached for useApi.
 * A write clears the cached GETs of the area it changed.
 */
export async function request<T>(path: string, opts: RequestOptions = {}): Promise<ApiResponse<T>> {
  const target = buildPath(path, opts.query);
  const method = opts.method || "GET";

  if (method === "GET") {
    const existing = inflightGets.get(target);
    if (existing) return existing as Promise<ApiResponse<T>>;
    const p = run<T>(target, opts)
      .then((res) => {
        cache.set(target, { res, at: Date.now() });
        return res;
      })
      .finally(() => inflightGets.delete(target));
    inflightGets.set(target, p as Promise<ApiResponse<unknown>>);
    return p;
  }

  const res = await run<T>(target, opts);
  // e.g. POST /merchant/webhooks/test/test -> forget /merchant/webhooks*
  const area = path.split("/").slice(0, 3).join("/");
  if (area.startsWith("/merchant")) clearCache(area);
  return res;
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
