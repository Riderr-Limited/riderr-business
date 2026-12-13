"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { PortalShell } from "@/components/PortalShell";
import { Loading } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { PortalProvider } from "@/lib/portal";

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  const { ready, session } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const hadSession = useRef(false);

  useEffect(() => {
    if (!ready) return;
    if (session) {
      hadSession.current = true;
      return;
    }
    const qs = new URLSearchParams();
    if (pathname !== "/") qs.set("next", pathname);
    // The session ended while using the portal (refresh token expired, or not a merchant).
    if (hadSession.current) qs.set("expired", "1");
    router.replace(`/login${qs.size ? `?${qs}` : ""}`);
  }, [ready, session, router, pathname]);

  if (!ready || !session) return <Loading />;

  return (
    <PortalProvider>
      <PortalShell>{children}</PortalShell>
    </PortalProvider>
  );
}
