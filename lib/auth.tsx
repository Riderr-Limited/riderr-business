"use client";

import { createContext, useCallback, useContext, useSyncExternalStore, type ReactNode } from "react";
import { ApiError, api, getSession, onSessionChange, request, setSession, type Session } from "./api";
import type { User } from "./types";

interface AuthState {
  /** False until the stored session has been read (avoids a flash of the login page). */
  ready: boolean;
  session: Session | null;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** Thrown by login() when a non-merchant Riderr account signs in. */
export class NotMerchantError extends Error {
  role: string;
  constructor(role: string) {
    super(
      "This is a Riderr app account, not a merchant account. To use the developer portal, sign up as a business with a different email and phone number.",
    );
    this.role = role;
  }
}

const noSubscribe = () => () => {};

export function AuthProvider({ children }: { children: ReactNode }) {
  // The session lives in localStorage: nothing on the server, so render "not ready" there.
  const ready = useSyncExternalStore(noSubscribe, () => true, () => false);
  const session = useSyncExternalStore(onSessionChange, getSession, () => null);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<{ accessToken: string; refreshToken: string; user: User }>("/auth/login", {
      method: "POST",
      body: { email: email.trim(), password },
      anonymous: true,
    });
    if (data.user?.role !== "merchant") {
      throw new NotMerchantError(data.user?.role || "unknown");
    }
    setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await request("/auth/logout", { method: "POST" });
    } catch (err) {
      // Logging out locally is what matters; the server call is best effort.
      if (!(err instanceof ApiError)) console.warn(err);
    }
    setSession(null);
  }, []);

  return <AuthContext.Provider value={{ ready, session, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
