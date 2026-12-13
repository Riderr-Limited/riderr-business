"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { request, errorMessage, ApiError, type RequestOptions } from "./api";
import type { Pagination } from "./types";

interface State<T> {
  data: T | null;
  pagination: Pagination | null;
  error: string | null;
  errorCode: string | null;
  loading: boolean;
}

/**
 * The page number of a list, back to 1 whenever `resetKey` (e.g. the filters) changes.
 */
export function usePage(resetKey: string) {
  const [state, set] = useState({ key: resetKey, page: 1 });
  const page = state.key === resetKey ? state.page : 1;
  const setPage = useCallback((p: number) => set({ key: resetKey, page: p }), [resetKey]);
  return [page, setPage] as const;
}

/**
 * GET a portal endpoint and re-fetch when `path` or `query` change.
 * Pass `path: null` to skip the request.
 */
export function useApi<T>(path: string | null, query?: RequestOptions["query"]) {
  const key = path ? path + "?" + JSON.stringify(query || {}) : null;
  const [state, setState] = useState<State<T>>({ data: null, pagination: null, error: null, errorCode: null, loading: !!path });
  const latest = useRef(0);

  const load = useCallback(
    async (opts: { silent?: boolean } = {}) => {
      if (!path) return;
      const id = ++latest.current;
      if (!opts.silent) setState((s) => ({ ...s, loading: true }));
      try {
        const res = await request<T>(path, { query });
        if (id !== latest.current) return;
        setState({ data: res.data, pagination: res.pagination || null, error: null, errorCode: null, loading: false });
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
    load();
  }, [load]);

  const setData = useCallback((fn: (d: T | null) => T | null) => setState((s) => ({ ...s, data: fn(s.data) })), []);

  return { ...state, reload: load, setData };
}
