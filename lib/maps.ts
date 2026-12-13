"use client";

// Google Maps (Maps JavaScript + Places) is loaded once, on the first page that needs it.
// Adapted from riderrr_frontend/lib/app/maps.ts.

/* eslint-disable @typescript-eslint/no-explicit-any */
export type Google = any;

let loader: Promise<Google | null> | null = null;
let authFailed = false;
const authListeners = new Set<() => void>();

export function mapsAuthFailed() {
  return authFailed;
}

/** Called when Google rejects the key, so maps can show our own message instead of Google's grey box. */
export function onMapsAuthFailure(fn: () => void): () => void {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
}

if (typeof window !== "undefined") {
  (window as any).gm_authFailure = () => {
    authFailed = true;
    console.warn(
      "Google Maps rejected the API key. Check NEXT_PUBLIC_GOOGLE_MAPS_API_KEY, that the Maps JavaScript and Places APIs are enabled, and that this domain is allowed.",
    );
    authListeners.forEach((fn) => fn());
  };
}

export const MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

export function loadGoogleMaps(): Promise<Google | null> {
  if (typeof window === "undefined" || !MAPS_KEY || authFailed) return Promise.resolve(null);
  const w = window as any;
  if (w.google?.maps?.places && w.google?.maps?.Map) return Promise.resolve(w.google);
  if (loader) return loader;

  loader = new Promise((resolve) => {
    if (!document.querySelector('script[src*="maps.googleapis.com/maps/api/js"]')) {
      const script = document.createElement("script");
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(MAPS_KEY)}&libraries=places`;
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }
    const started = Date.now();
    const check = () => {
      if (w.google?.maps?.places && w.google?.maps?.Map) return resolve(w.google);
      if (Date.now() - started > 15000) {
        loader = null;
        return resolve(null);
      }
      window.setTimeout(check, 120);
    };
    check();
  });
  return loader;
}

/** Lagos, for maps with nothing to show yet. */
export const DEFAULT_CENTER = { lat: 6.5244, lng: 3.3792 };
