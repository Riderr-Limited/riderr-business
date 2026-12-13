"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { ArrowRight, CheckCircle2, Circle, Clock } from "lucide-react";
import { toast } from "sonner";
import { Badge, Card, CardHeader, PageHeader, cx } from "@/components/ui";
import { maskedKey, relative } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import type { Account, OnboardingStepName } from "@/lib/types";

const STEPS: Record<OnboardingStepName, { title: string; body: string; href?: string; cta?: string }> = {
  verify_email: {
    title: "Verify your email",
    body: "Enter the 6-digit code we emailed you.",
    href: "/verify-email",
    cta: "Enter code",
  },
  add_pickup_location: {
    title: "Add a pickup location",
    body: "Where riders collect your parcels. You need one before you can get quotes.",
    href: "/pickup-locations",
    cta: "Add location",
  },
  create_test_key: {
    title: "Create a test API key",
    body: "Build and test your integration. Test deliveries never reach real riders.",
    href: "/keys",
    cta: "Create key",
  },
  set_test_webhook: {
    title: "Set a test webhook",
    body: "Riderr posts delivery updates to your server as they happen.",
    href: "/webhooks",
    cta: "Set webhook",
  },
  riderr_approval: {
    title: "Riderr approves your business",
    body: "Nothing to do here: we're reviewing your business and will email you when you can go live.",
  },
  create_live_key: {
    title: "Create a live API key",
    body: "Send real deliveries from your website.",
    href: "/keys",
    cta: "Create key",
  },
  set_live_webhook: {
    title: "Set a live webhook",
    body: "Get updates for your live deliveries.",
    href: "/webhooks",
    cta: "Set webhook",
  },
};

function Checklist({ account }: { account: Account }) {
  const { steps, nextStep } = account.onboarding;
  const done = steps.filter((s) => s.done).length;
  return (
    <Card>
      <CardHeader
        title="Get set up"
        description={done === steps.length ? "All done. You're live." : `${done} of ${steps.length} steps done`}
        actions={
          <div className="h-2 w-32 overflow-hidden rounded-full bg-brand-canvas-soft">
            <div className="h-full rounded-full bg-brand-primary transition-all" style={{ width: `${(done / steps.length) * 100}%` }} />
          </div>
        }
      />
      <ol>
        {steps.map(({ step, done: isDone }) => {
          const info = STEPS[step] || { title: step, body: "" };
          const isNext = step === nextStep;
          const href = step === "verify_email" ? `/verify-email?email=${encodeURIComponent(account.contactEmail)}` : info.href;
          const waiting = step === "riderr_approval" && !isDone;
          return (
            <li
              key={step}
              className={cx(
                "flex items-start gap-3 border-b border-brand-hairline px-5 py-4 last:border-b-0",
                isNext && "bg-brand-primary/5",
              )}
            >
              {isDone ? (
                <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600" />
              ) : waiting ? (
                <Clock className={cx("mt-0.5 size-5 shrink-0", isNext ? "text-brand-primary" : "text-brand-ink-faint")} />
              ) : (
                <Circle className={cx("mt-0.5 size-5 shrink-0", isNext ? "text-brand-primary" : "text-brand-ink-faint")} />
              )}
              <div className="min-w-0 flex-1">
                <p className={cx("font-medium", isDone ? "text-brand-ink-muted line-through decoration-brand-ink-faint" : "text-brand-ink")}>
                  {info.title}
                  {isNext && (
                    <Badge tone="info" className="ml-2 align-middle">
                      Next
                    </Badge>
                  )}
                </p>
                {!isDone && <p className="mt-0.5 text-sm text-brand-ink-muted">{info.body}</p>}
              </div>
              {!isDone && href && info.cta && (
                <Link
                  href={href}
                  className={cx(
                    "inline-flex shrink-0 items-center gap-1 rounded-lg px-3 py-1.5 text-sm font-medium",
                    isNext ? "bg-brand-primary text-white hover:bg-brand-primary-active" : "text-brand-primary hover:bg-brand-primary/10",
                  )}
                >
                  {info.cta} <ArrowRight className="size-4" />
                </Link>
              )}
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

function Summary({ account }: { account: Account }) {
  const { mode } = usePortal();
  const key = account.keys[mode];
  const hook = account.webhooks[mode];
  const def = account.pickupLocations.find((l) => l.isDefault);
  const tiles = [
    {
      label: `${mode === "test" ? "Test" : "Live"} API key`,
      value: key ? <span className="font-mono text-sm">{maskedKey(key.prefix, key.last4)}</span> : "Not created",
      sub: key ? `Last used ${relative(key.lastUsedAt)}` : mode === "live" && !account.liveEnabled ? "After approval" : "Create one to start",
      href: "/keys",
    },
    {
      label: `${mode === "test" ? "Test" : "Live"} webhook`,
      value: hook.url ? <span className="block truncate text-sm">{hook.url}</span> : "Not set",
      sub: hook.url ? "Receiving delivery updates" : "Set a URL for updates",
      href: "/webhooks",
    },
    {
      label: "Pickup locations",
      value: String(account.pickupLocations.length),
      sub: def ? `Default: ${def.name}` : "Add your first",
      href: "/pickup-locations",
    },
  ];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      {tiles.map((t) => (
        <Link key={t.label} href={t.href} className="group">
          <Card className="h-full p-5 transition-shadow group-hover:shadow-elevated">
            <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">{t.label}</p>
            <div className="mt-2 text-lg font-semibold text-brand-ink">{t.value}</div>
            <p className="mt-1 text-xs text-brand-ink-muted">{t.sub}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}

function HomeInner() {
  const { account, reloadAccount } = usePortal();
  const params = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    if (params.get("verified")) {
      toast.success("Email verified");
      reloadAccount();
      router.replace("/");
    }
  }, [params, reloadAccount, router]);

  if (!account) return null;
  return (
    <div className="space-y-6">
      <PageHeader title={`Welcome, ${account.contactName.split(" ")[0]}`} description={`${account.businessName} on Riderr`} />
      <Summary account={account} />
      <Checklist account={account} />
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense>
      <HomeInner />
    </Suspense>
  );
}
