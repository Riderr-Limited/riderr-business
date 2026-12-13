"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Lock, RefreshCw, RotateCcw, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import {
  Alert,
  Badge,
  Button,
  Card,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Input,
  Loading,
  PageHeader,
  Pager,
  SecretDialog,
  Select,
  Table,
  Td,
  Th,
  cx,
} from "@/components/ui";
import { ApiError, errorMessage, request } from "@/lib/api";
import { dateTime, relative } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import { useApi, usePage } from "@/lib/useApi";
import type { Mode, WebhookEvent, WebhookInfo, WebhookTestResult } from "@/lib/types";

const EVENT_TYPES = [
  "ping",
  "delivery.assigned",
  "delivery.rider_reassigned",
  "delivery.picked_up",
  "delivery.delayed",
  "delivery.delivered",
  "delivery.cancelled",
  "delivery.failed",
];

function urlProblem(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return "Use an https:// address.";
    if (/^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|0\.0\.0\.0|\[?::1\]?$)/i.test(u.hostname))
      return "Riderr can't reach localhost or private addresses. For local development, use a tunnel such as ngrok.";
    return null;
  } catch {
    return "Enter a full address, e.g. https://yourshop.ng/riderr/webhook";
  }
}

function EndpointCard({ mode, info }: { mode: Mode; info: WebhookInfo }) {
  const { account, reloadAccount } = usePortal();
  const [url, setUrl] = useState(info.url || "");
  const [editing, setEditing] = useState(!info.url);
  const [busy, setBusy] = useState<null | "save" | "remove" | "secret" | "test">(null);
  const [error, setError] = useState<string | null>(null);
  const [secret, setSecret] = useState<{ value: string; message: string } | null>(null);
  const [confirm, setConfirm] = useState<null | "remove" | "secret">(null);
  const [testResult, setTestResult] = useState<WebhookTestResult | null>(null);

  // The saved URL changed (saved or removed here): reset the form to it.
  const [savedUrl, setSavedUrl] = useState(info.url);
  if (info.url !== savedUrl) {
    setSavedUrl(info.url);
    setUrl(info.url || "");
    setEditing(!info.url);
  }

  if (!account) return null;
  const stopped = account.status === "rejected" || account.status === "suspended";
  const blocked = !account.emailVerified
    ? "Verify your email before setting webhooks."
    : stopped
      ? "Your account is stopped, so webhooks can't be changed."
      : mode === "live" && !account.liveEnabled
        ? "You can set the live webhook once Riderr approves your business."
        : null;

  function fail(err: unknown) {
    if (err instanceof ApiError) {
      if (err.code === "LIVE_NOT_APPROVED") setError("You can set the live webhook once Riderr approves your business.");
      else if (err.code === "EMAIL_NOT_VERIFIED") setError("Verify your email before setting webhooks.");
      else setError(err.message);
    } else setError("Something went wrong.");
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const problem = urlProblem(url.trim());
    if (problem) return setError(problem);
    setBusy("save");
    try {
      const res = await request<{ url: string; signingSecret?: string }>(`/merchant/webhooks/${mode}`, { method: "PUT", body: { url: url.trim() } });
      if (res.data.signingSecret) {
        setSecret({ value: res.data.signingSecret, message: res.message || "Copy the signing secret now: it won't be shown again." });
      } else toast.success("Webhook URL saved");
      setEditing(false);
      setTestResult(null);
      await reloadAccount();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("remove");
    setError(null);
    try {
      await request(`/merchant/webhooks/${mode}`, { method: "PUT", body: { url: null } });
      toast.success("Webhook URL removed");
      setConfirm(null);
      setTestResult(null);
      await reloadAccount();
    } catch (err) {
      setConfirm(null);
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function rollSecret() {
    setBusy("secret");
    setError(null);
    try {
      const res = await request<{ signingSecret: string }>(`/merchant/webhooks/${mode}/secret`, { method: "POST" });
      setConfirm(null);
      setSecret({ value: res.data.signingSecret, message: res.message || "Copy the new signing secret now." });
    } catch (err) {
      setConfirm(null);
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  async function sendTest() {
    setBusy("test");
    setError(null);
    setTestResult(null);
    try {
      setTestResult((await request<WebhookTestResult>(`/merchant/webhooks/${mode}/test`, { method: "POST" })).data);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            {mode === "test" ? "Test endpoint" : "Live endpoint"}
            <Badge tone={mode === "test" ? "warning" : "success"}>{mode}</Badge>
          </span>
        }
        description={`Updates for your ${mode} deliveries are posted here.`}
      />
      <div className="space-y-4 p-5">
        {error && <Alert tone="danger">{error}</Alert>}

        {editing ? (
          <form onSubmit={save} className="space-y-3">
            <Input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://yourshop.ng/riderr/webhook"
              disabled={!!blocked}
              required
              aria-label={`${mode} webhook URL`}
            />
            <p className="text-xs text-brand-ink-muted">Public https:// addresses only. For local development, use a tunnel such as ngrok.</p>
            <div className="flex justify-end gap-2">
              {info.url && (
                <Button variant="secondary" onClick={() => setEditing(false)} disabled={!!busy}>
                  Cancel
                </Button>
              )}
              <Button type="submit" loading={busy === "save"} disabled={!!blocked}>
                Save URL
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-3">
            <div>
              <p className="mb-1 text-xs text-brand-ink-muted">URL</p>
              <p className="font-mono text-sm break-all text-brand-ink">{info.url}</p>
            </div>
            <p className="text-xs text-brand-ink-muted">
              Signing secret: {info.hasSecret ? "set (shown only when created)" : "not set"}. Use it to check the <code>Riderr-Signature</code> header.
            </p>
            {testResult && (
              <Alert tone={testResult.delivered ? "success" : "danger"} title={testResult.delivered ? "Ping delivered" : "Ping failed"}>
                {testResult.delivered
                  ? `Your endpoint answered HTTP ${testResult.responseStatus}.`
                  : testResult.error || `Your endpoint answered HTTP ${testResult.responseStatus}.`}
              </Alert>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" disabled={!!blocked || !!busy} onClick={() => setConfirm("remove")}>
                Remove
              </Button>
              <Button size="sm" variant="secondary" disabled={!!blocked || !!busy} onClick={() => setConfirm("secret")}>
                <RefreshCw className="size-4" /> New secret
              </Button>
              <Button size="sm" variant="secondary" disabled={!!blocked || !!busy} onClick={() => setEditing(true)}>
                Change URL
              </Button>
              <Button size="sm" loading={busy === "test"} disabled={!!blocked || (!!busy && busy !== "test")} onClick={sendTest}>
                <Send className="size-4" /> Send test ping
              </Button>
            </div>
          </div>
        )}

        {blocked && (
          <p className="flex items-center gap-2 text-sm text-brand-ink-muted">
            <Lock className="size-4 shrink-0" /> {blocked}
          </p>
        )}
      </div>

      <ConfirmDialog
        open={confirm === "secret"}
        title="Create a new signing secret?"
        confirmLabel="Create new secret"
        danger
        loading={busy === "secret"}
        onConfirm={rollSecret}
        onClose={() => setConfirm(null)}
      >
        <p>Webhooks will be signed with the new secret straight away. Update your server, or it will reject Riderr&apos;s webhooks.</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={confirm === "remove"}
        title={`Remove the ${mode} webhook URL?`}
        confirmLabel="Remove URL"
        danger
        loading={busy === "remove"}
        onConfirm={remove}
        onClose={() => setConfirm(null)}
      >
        <p>Riderr will stop posting {mode} delivery updates. You can resend missed events from the log after setting a URL again.</p>
      </ConfirmDialog>
      <SecretDialog
        secret={secret?.value || null}
        title={`Your ${mode} signing secret`}
        message={secret?.message || ""}
        onClose={() => setSecret(null)}
      />
    </Card>
  );
}

function EventStatus({ e }: { e: WebhookEvent }) {
  switch (e.status) {
    case "delivered":
      return (
        <Badge tone="success">
          <CheckCircle2 className="size-3" /> Delivered
        </Badge>
      );
    case "pending":
      return e.attempts === 0 ? (
        <Badge>Queued</Badge>
      ) : (
        <Badge tone="warning" className="whitespace-normal">
          Retrying {e.nextAttemptAt ? relative(e.nextAttemptAt) : "soon"}
        </Badge>
      );
    case "sending":
      return <Badge tone="info">Sending</Badge>;
    case "failed":
      return (
        <Badge tone="danger">
          <XCircle className="size-3" /> Failed
        </Badge>
      );
    case "no_endpoint":
      return <Badge tone="neutral">No URL set</Badge>;
    default:
      return <Badge>{e.status}</Badge>;
  }
}

function EventLog() {
  const { mode } = usePortal();
  const [tab, setTab] = useState<"all" | "problems">("all");
  const [type, setType] = useState("");
  const [deliveryId, setDeliveryId] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState("");
  const [page, setPage] = usePage(JSON.stringify([mode, tab, type, deliveryFilter]));
  const [resending, setResending] = useState<string | null>(null);

  const { data, pagination, loading, error, reload } = useApi<WebhookEvent[]>("/merchant/webhooks/events", {
    mode,
    status: tab === "problems" ? "failed,no_endpoint" : undefined,
    type: type || undefined,
    deliveryId: deliveryFilter || undefined,
    page,
    limit: 20,
  });

  async function resend(e: WebhookEvent) {
    setResending(e.id);
    try {
      await request(`/merchant/webhooks/events/${e.id}/resend`, { method: "POST" });
      toast.success("Queued to send again");
      reload({ silent: true });
    } catch (err) {
      toast.error(err instanceof ApiError && err.code === "EVENT_NOT_FOUND" ? "This event is being sent right now, or no longer exists." : errorMessage(err));
    } finally {
      setResending(null);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Event log"
        description={`Every ${mode} webhook Riderr sent you, newest first. Failed events are retried for 24 hours.`}
        actions={
          <Button size="sm" variant="ghost" onClick={() => reload()}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        }
      />
      <div className="flex flex-wrap items-center gap-2 border-b border-brand-hairline px-5 py-3">
        <div className="inline-flex rounded-lg border border-brand-hairline p-0.5">
          {(["all", "problems"] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={cx("rounded-md px-3 py-1 text-sm", tab === t ? "bg-brand-canvas-soft font-medium text-brand-ink" : "text-brand-ink-muted")}
            >
              {t === "all" ? "All" : "Problems"}
            </button>
          ))}
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value)} className="w-auto" aria-label="Event type">
          <option value="">All types</option>
          {EVENT_TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setDeliveryFilter(deliveryId.trim());
          }}
        >
          <Input value={deliveryId} onChange={(e) => setDeliveryId(e.target.value)} placeholder="Delivery ID" className="w-48 font-mono" aria-label="Filter by delivery ID" />
          <Button type="submit" size="md" variant="secondary">
            Filter
          </Button>
          {deliveryFilter && (
            <Button
              variant="ghost"
              onClick={() => {
                setDeliveryId("");
                setDeliveryFilter("");
              }}
            >
              Clear
            </Button>
          )}
        </form>
      </div>

      {error ? (
        <div className="p-5">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : loading && !data ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState title={tab === "problems" ? "No problems" : "No events yet"}>
          {tab === "problems" ? "Every webhook reached your endpoint." : "Events appear here when your deliveries change status, or when you send a test ping."}
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Event</Th>
                <Th>Status</Th>
                <Th>Attempts</Th>
                <Th>Last answer</Th>
                <Th>Created</Th>
                <Th />
              </tr>
            </thead>
            <tbody>
              {data.map((e) => (
                <tr key={e.id}>
                  <Td>
                    <p className="font-mono text-xs font-medium text-brand-ink">{e.type}</p>
                    <p className="mt-0.5 font-mono text-xs text-brand-ink-faint">{e.id}</p>
                    {e.deliveryId && (
                      <button type="button" className="mt-0.5 font-mono text-xs text-brand-primary hover:underline" onClick={() => {
                        setDeliveryId(e.deliveryId!);
                        setDeliveryFilter(e.deliveryId!);
                      }}>
                        delivery {e.deliveryId.slice(-8)}
                      </button>
                    )}
                  </Td>
                  <Td>
                    <EventStatus e={e} />
                    {e.status === "delivered" && e.deliveredAt && <p className="mt-1 text-xs text-brand-ink-faint">{dateTime(e.deliveredAt)}</p>}
                  </Td>
                  <Td>{e.attempts}</Td>
                  <Td className="max-w-xs">
                    {e.lastResponseStatus != null && <span className="font-mono text-xs">HTTP {e.lastResponseStatus}</span>}
                    {e.lastError && <p className="text-xs break-words text-red-700">{e.lastError}</p>}
                    {e.lastResponseStatus == null && !e.lastError && <span className="text-brand-ink-faint">—</span>}
                  </Td>
                  <Td className="whitespace-nowrap">{dateTime(e.createdAt)}</Td>
                  <Td className="text-right">
                    {(e.status === "failed" || e.status === "no_endpoint") && (
                      <Button size="sm" variant="secondary" loading={resending === e.id} onClick={() => resend(e)}>
                        <RotateCcw className="size-4" /> Resend
                      </Button>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
          <Pager pagination={pagination} onPage={setPage} />
        </>
      )}
    </Card>
  );
}

export default function WebhooksPage() {
  const { account } = usePortal();
  if (!account) return null;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Webhooks"
        description="Riderr posts delivery updates to your server as they happen: assigned, picked up, delivered and more. One URL per mode."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <EndpointCard mode="test" info={account.webhooks.test} />
        <EndpointCard mode="live" info={account.webhooks.live} />
      </div>
      <EventLog />
    </div>
  );
}
