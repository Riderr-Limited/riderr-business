"use client";

import { useEffect } from "react";
import { Logo } from "@/components/Logo";

// Shown when a page crashes. Details go to the console, not the screen.
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo className="mb-8 text-lg" />
      <h1 className="text-2xl font-semibold text-brand-ink">Something went wrong</h1>
      <p className="mt-2 max-w-md text-sm text-brand-ink-muted">
        This page hit a problem. Try again, and if it keeps happening, contact Riderr
        {error.digest ? ` with this code: ${error.digest}` : ""}.
      </p>
      <button
        type="button"
        onClick={reset}
        className="mt-6 rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-brand-primary-active"
      >
        Try again
      </button>
    </div>
  );
}
