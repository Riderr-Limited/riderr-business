"use client";

import { useState } from "react";
import { KeyRound, Lock } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, ConfirmDialog, PageHeader, SecretDialog } from "@/components/ui";
import { ApiError, request } from "@/lib/api";
import { dateTime, maskedKey, relative } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import type { KeyInfo, Mode, RolledKey } from "@/lib/types";

function blockedReason(code: string | null, message: string) {
  if (code === "LIVE_NOT_APPROVED") return "Live keys open once Riderr approves your business. We'll email you.";
  if (code === "EMAIL_NOT_VERIFIED") return "Verify your email before creating keys.";
  return message;
}

function KeyCard({ mode, info }: { mode: Mode; info: KeyInfo | null }) {
  const { account, reloadAccount } = usePortal();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ key: string; message: string } | null>(null);

  if (!account) return null;
  const stopped = account.status === "rejected" || account.status === "suspended";
  const disabledReason = !account.emailVerified
    ? "Verify your email before creating keys."
    : stopped
      ? account.status === "rejected"
        ? "Your application wasn't approved, so keys can't be created."
        : "API access is suspended. Contact Riderr."
      : mode === "live" && !account.liveEnabled
        ? "Live keys open once Riderr approves your business. We'll email you."
        : null;

  async function roll() {
    setBusy(true);
    setError(null);
    try {
      const res = await request<RolledKey>(`/merchant/keys/${mode}/roll`, { method: "POST" });
      setConfirming(false);
      setSecret({
        key: res.data.secretKey,
        message: res.message || "Copy this key now: it won't be shown again. Keep it on your server only.",
      });
      reloadAccount();
    } catch (err) {
      setConfirming(false);
      setError(err instanceof ApiError ? blockedReason(err.code, err.message) : "Couldn't create the key.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            {mode === "test" ? "Test key" : "Live key"}
            <Badge tone={mode === "test" ? "warning" : "success"}>{mode}</Badge>
          </span>
        }
        description={
          mode === "test"
            ? "For building and testing. Test deliveries never reach real riders and aren't charged."
            : "Sends real deliveries. Keep it on your server only."
        }
      />
      <div className="space-y-4 p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {info ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div className="sm:col-span-3">
              <dt className="text-brand-ink-muted">Secret key</dt>
              <dd className="mt-1 font-mono text-base text-brand-ink">{maskedKey(info.prefix, info.last4)}</dd>
            </div>
            <div>
              <dt className="text-brand-ink-muted">Created</dt>
              <dd className="mt-0.5">{dateTime(info.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-brand-ink-muted">Last used</dt>
              <dd className="mt-0.5" title={info.lastUsedAt ? dateTime(info.lastUsedAt) : undefined}>
                {info.lastUsedAt ? relative(info.lastUsedAt) : "Never"}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-brand-ink-muted">No {mode} key yet.</p>
        )}

        {disabledReason && (
          <p className="flex items-center gap-2 text-sm text-brand-ink-muted">
            <Lock className="size-4 shrink-0" /> {disabledReason}
          </p>
        )}

        <div className="flex justify-end">
          <Button
            variant={info ? "secondary" : "primary"}
            disabled={!!disabledReason}
            loading={busy && !confirming}
            onClick={() => (info ? setConfirming(true) : roll())}
          >
            <KeyRound className="size-4" />
            {info ? "Replace key" : `Create ${mode} key`}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        title={`Replace your ${mode} key?`}
        confirmLabel="Replace key"
        danger
        loading={busy}
        onConfirm={roll}
        onClose={() => setConfirming(false)}
      >
        <p>
          Your current key will stop working immediately. {mode === "live" ? "Your website" : "Your test integration"} will fail until you update it.
        </p>
      </ConfirmDialog>

      <SecretDialog
        secret={secret?.key || null}
        title={`Your new ${mode} key`}
        message={secret?.message || ""}
        onClose={() => setSecret(null)}
      />
    </Card>
  );
}

export default function KeysPage() {
  const { account } = usePortal();
  if (!account) return null;
  return (
    <div className="space-y-6">
      <PageHeader
        title="API keys"
        description="Your website's server uses these to get delivery fees and send orders to Riderr. Never put them in browser or app code."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <KeyCard mode="test" info={account.keys.test} />
        <KeyCard mode="live" info={account.keys.live} />
      </div>
    </div>
  );
}
