"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";
import { ApiError, api, errorMessage, setAuthenticated } from "./api";
import type { Account, Mode } from "./types";

const MODE_KEY = "riderr_portal_mode";

// The test/live choice, kept in localStorage so it survives reloads.
const modeListeners = new Set<() => void>();
const readMode = (): Mode => (window.localStorage.getItem(MODE_KEY) === "live" ? "live" : "test");
const subscribeMode = (fn: () => void) => {
  modeListeners.add(fn);
  return () => modeListeners.delete(fn);
};
const writeMode = (m: Mode) => {
  window.localStorage.setItem(MODE_KEY, m);
  modeListeners.forEach((fn) => fn());
};

type AccountResult = { account: Account } | { error: string } | { signedOut: true };

async function fetchAccount(): Promise<AccountResult> {
  try {
    return { account: await api<Account>("/merchant/account") };
  } catch (err) {
    // 403 without a code: logged in, but not as a merchant.
    if (err instanceof ApiError && err.status === 403 && !err.code) return { signedOut: true };
    return { error: errorMessage(err) };
  }
}

interface PortalState {
  account: Account | null;
  accountError: string | null;
  /** Re-read the account (after a key, webhook or location changes, so the checklist updates). */
  reloadAccount: () => Promise<void>;
  mode: Mode;
  setMode: (m: Mode) => void;
}

const PortalContext = createContext<PortalState | null>(null);

export function PortalProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null);
  const [accountError, setAccountError] = useState<string | null>(null);
  const mode = useSyncExternalStore(subscribeMode, readMode, () => "test" as Mode);

  const apply = useCallback((r: AccountResult) => {
    if ("account" in r) {
      setAccount(r.account);
      setAccountError(null);
    } else if ("error" in r) setAccountError(r.error);
    else setAuthenticated(false);
  }, []);

  const reloadAccount = useCallback(async () => apply(await fetchAccount()), [apply]);

  useEffect(() => {
    let cancelled = false;
    let fetchedAt = Date.now();
    fetchAccount().then((r) => !cancelled && apply(r));
    // Back on the tab after a while (e.g. after reading the approval email): refresh.
    const onVisible = () => {
      if (document.visibilityState !== "visible" || Date.now() - fetchedAt < 60_000) return;
      fetchedAt = Date.now();
      fetchAccount().then((r) => !cancelled && apply(r));
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [apply]);

  return (
    <PortalContext.Provider value={{ account, accountError, reloadAccount, mode, setMode: writeMode }}>
      {children}
    </PortalContext.Provider>
  );
}

export function usePortal() {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error("usePortal must be used inside <PortalProvider>");
  return ctx;
}
