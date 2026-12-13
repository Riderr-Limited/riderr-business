"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, buildPath, cached, errorMessage, request, type RequestOptions } from "./api";
import type { Pagination } from "./types";

interface State<T> {
  key: string | null;
  data: T | null;
  pagination: Pagination | null;
  error: string | null;
  errorCode: string | null;
  /** A request is running. With `data` set, it's a background refresh. */
  loading: boolean;
}

/** Refresh when the tab comes back, if the data is older than this. */
const FOCUS_REFRESH_MS = 30_000;

/**
 * The page number of a list, back to 1 whenever `resetKey` (e.g. the filters) changes.
 */
export function usePage(resetKey: string) {
  const [state, set] = useState({ key: resetKey, page: 1 });
  const page = state.key === resetKey ? state.page : 1;
  const setPage = useCallback((p: number) => set({ key: resetKey, page: p }), [resetKey]);
  return [page, setPage] as const;
}

function initial<T>(key: string | null): State<T> {
  const hit = key ? cached(key) : undefined;
  return {
    key,
    data: (hit?.res.data as T) ?? null,
    pagination: hit?.res.pagination ?? null,
    error: null,
    errorCode: null,
    loading: !!key,
  };
}

/**
 * GET a portal endpoint and re-fetch when `path` or `query` change.
 * Shows the last answer for the same request straight away (from memory) while
 * it refreshes, and refreshes again when the tab comes back into view.
 * Pass `path: null` to skip the request.
 */
export function useApi<T>(path: string | null, query?: RequestOptions["query"]) {
  const key = path ? buildPath(path, query) : null;
  const [state, setState] = useState<State<T>>(() => initial<T>(key));
  const latest = useRef(0);
  const fetchedAt = useRef(0);

  // New filters or page: show what we have for them while loading.
  if (state.key !== key) setState(initial<T>(key));

  const load = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!path || !key) return;
      const id = ++latest.current;
      if (!opts.silent) setState((s) => (s.key === key ? { ...s, loading: true } : s));
      try {
        const res = await request<T>(path, { query });
        if (id !== latest.current) return;
        fetchedAt.current = Date.now();
        setState({ key, data: res.data, pagination: res.pagination || null, error: null, errorCode: null, loading: false });
      } catch (err) {
        if (id !== latest.current) return;
        setState((s) => ({
          ...s,
          error: errorMessage(err),
          errorCode: err instanceof ApiError ? err.code : null,
          loading: false,
        }));
      }
    },
    // `key` captures path and query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    load({ silent: true });
  }, [load]);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - fetchedAt.current > FOCUS_REFRESH_MS) load({ silent: true });
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  const setData = useCallback((fn: (d: T | null) => T | null) => setState((s) => ({ ...s, data: fn(s.data) })), []);

  return { ...state, reload: load, setData };
}
