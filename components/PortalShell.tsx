"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  BookOpen,
  Building2,
  Calculator,
  ExternalLink,
  Home,
  KeyRound,
  LogOut,
  MapPin,
  Menu,
  Package,
  Receipt,
  Webhook,
  X,
} from "lucide-react";
import { Logo } from "./Logo";
import { Alert, Button, Loading, cx } from "./ui";
import { useAuth } from "@/lib/auth";
import { usePortal } from "@/lib/portal";
import type { Mode } from "@/lib/types";

const DOCS_URL = process.env.NEXT_PUBLIC_MERCHANT_DOCS_URL || "";

const NAV = [
  { href: "/", label: "Home", Icon: Home },
  { href: "/keys", label: "API keys", Icon: KeyRound },
  { href: "/pickup-locations", label: "Pickup locations", Icon: MapPin },
  { href: "/webhooks", label: "Webhooks", Icon: Webhook },
  { href: "/deliveries", label: "Deliveries", Icon: Package },
  { href: "/calculator", label: "Fee calculator", Icon: Calculator },
  { href: "/billing", label: "Billing", Icon: Receipt },
  { href: "/business", label: "Business details", Icon: Building2 },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");
}

export function ModeSwitch() {
  const { mode, setMode, account } = usePortal();
  const options: { value: Mode; label: string }[] = [
    { value: "test", label: "Test" },
    { value: "live", label: "Live" },
  ];
  return (
    <div className="flex items-center gap-2">
      <div className="inline-flex rounded-lg border border-brand-hairline bg-brand-canvas-soft p-0.5" role="radiogroup" aria-label="Data mode">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={mode === o.value}
            onClick={() => setMode(o.value)}
            className={cx(
              "rounded-md px-3 py-1 text-sm font-medium transition-colors",
              mode === o.value
                ? o.value === "test"
                  ? "bg-amber-400 text-amber-950 shadow-soft"
                  : "bg-green-600 text-white shadow-soft"
                : "text-brand-ink-muted hover:text-brand-ink",
            )}
          >
            {o.label}
          </button>
        ))}
      </div>
      {mode === "live" && account && !account.liveEnabled && (
        <span className="hidden text-xs text-brand-ink-muted md:inline">Live opens once Riderr approves you</span>
      )}
    </div>
  );
}

function StatusBanner() {
  const { account } = usePortal();
  if (!account) return null;
  return (
    <div className="space-y-2">
      {account.status === "pending_review" && (
        <Alert tone="info">Riderr is reviewing your business. You can build and test now.</Alert>
      )}
      {account.status === "rejected" && (
        <Alert tone="danger" title="Your application wasn't approved">
          {account.reviewNote || "Contact Riderr for details."}
        </Alert>
      )}
      {account.status === "suspended" && (
        <Alert tone="danger" title="API access suspended">
          {account.suspendedReason ? `${account.suspendedReason}. ` : ""}Contact Riderr. Deliveries already sent will continue.
        </Alert>
      )}
      {!account.emailVerified && (
        <Alert tone="warning">
          Verify your email to create API keys and webhooks.{" "}
          <Link href={`/verify-email?email=${encodeURIComponent(account.contactEmail)}`} className="font-medium underline">
            Enter your code
          </Link>
        </Alert>
      )}
    </div>
  );
}

export function PortalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { logout } = useAuth();
  const { account, accountError, reloadAccount, mode } = usePortal();
  const [navOpen, setNavOpen] = useState(false);

  // Close the mobile menu after navigating.
  const [navPath, setNavPath] = useState(pathname);
  if (navPath !== pathname) {
    setNavPath(pathname);
    setNavOpen(false);
  }

  const sidebar = (
    <nav className="flex h-full flex-col gap-1 p-3">
      <div className="px-2 pt-1 pb-5">
        <Link href="/">
          <Logo />
        </Link>
      </div>
      {NAV.map(({ href, label, Icon }) => (
        <Link
          key={href}
          href={href}
          className={cx(
            "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            isActive(pathname, href) ? "bg-brand-primary/10 text-brand-primary" : "text-brand-ink-secondary hover:bg-brand-canvas-soft",
          )}
        >
          <Icon className="size-4" />
          {label}
        </Link>
      ))}
      {DOCS_URL && (
        <a
          href={DOCS_URL}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-ink-secondary hover:bg-brand-canvas-soft"
        >
          <BookOpen className="size-4" />
          Docs
          <ExternalLink className="ml-auto size-3.5 text-brand-ink-faint" />
        </a>
      )}
      <div className="mt-auto border-t border-brand-hairline pt-3">
        {account && (
          <div className="px-3 pb-2">
            <p className="truncate text-sm font-medium text-brand-ink">{account.businessName}</p>
            <p className="truncate text-xs text-brand-ink-muted">{account.contactEmail}</p>
          </div>
        )}
        <button
          type="button"
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-brand-ink-secondary hover:bg-brand-canvas-soft"
        >
          <LogOut className="size-4" />
          Log out
        </button>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 border-r border-brand-hairline bg-white lg:block">{sidebar}</aside>

      {/* Mobile sidebar */}
      {navOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-black/40" onClick={() => setNavOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 bg-white shadow-elevated">
            <button type="button" onClick={() => setNavOpen(false)} className="absolute top-3 right-3 rounded-md p-1.5 hover:bg-brand-canvas-soft" aria-label="Close menu">
              <X className="size-5" />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      <header
        className={cx(
          "sticky top-0 z-30 flex h-14 items-center gap-3 border-b bg-white/90 px-4 backdrop-blur sm:px-6",
          mode === "test" ? "border-amber-300" : "border-brand-hairline",
        )}
      >
        <button type="button" onClick={() => setNavOpen(true)} className="rounded-md p-1.5 hover:bg-brand-canvas-soft lg:hidden" aria-label="Open menu">
          <Menu className="size-5" />
        </button>
        <div className="lg:hidden">
          <Logo />
        </div>
        <div className="ml-auto">
          <ModeSwitch />
        </div>
      </header>
      {mode === "test" && (
        <div className="bg-amber-50 px-4 py-1 text-center text-xs font-medium text-amber-900 sm:px-6">
          You&apos;re viewing test data. Test deliveries never reach real riders and aren&apos;t charged.
        </div>
      )}

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {accountError && !account ? (
          <Alert tone="danger" title="We couldn't load your account">
            <p>{accountError}</p>
            <Button size="sm" variant="secondary" className="mt-2" onClick={reloadAccount}>
              Try again
            </Button>
          </Alert>
        ) : !account ? (
          <Loading label="Loading your account…" />
        ) : (
          <>
            <StatusBanner />
            <div>{children}</div>
          </>
        )}
      </main>
    </div>
  );
}
