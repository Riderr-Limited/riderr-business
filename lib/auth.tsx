"use client";

import { createContext, useCallback, useContext, useEffect, useSyncExternalStore, type ReactNode } from "react";
import { api, checkSession, getAuthenticated, onAuthChange, request, setAuthenticated } from "./api";
import type { User } from "./types";

interface AuthState {
  /** False until we know whether there's a session (avoids a flash of the wrong page). */
  ready: boolean;
  authenticated: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const status = useSyncExternalStore(onAuthChange, getAuthenticated, () => null);

  useEffect(() => {
    // Builds before the cookie session kept tokens in localStorage: remove them.
    window.localStorage.removeItem("riderr_portal_session");
    checkSession();
    // Logged out in another tab, or the session ended while away.
    const onVisible = () => document.visibilityState === "visible" && checkSession();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    // The proxy sets the session cookies and refuses non-merchant accounts (NOT_MERCHANT).
    const data = await api<{ user: User }>("/auth/login", { method: "POST", body: { email: email.trim(), password } });
    setAuthenticated(true);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await request("/auth/logout", { method: "POST" });
    } catch {
      // Best effort: the session ends locally either way.
    }
    setAuthenticated(false);
  }, []);

  return (
    <AuthContext.Provider value={{ ready: status !== null, authenticated: status === true, login, logout }}>{children}</AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
