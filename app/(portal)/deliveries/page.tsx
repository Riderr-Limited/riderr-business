"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Package, RefreshCw, X } from "lucide-react";
import { DELIVERY_STATUSES, StatusChip, statusLabel } from "@/components/deliveries";
import { Alert, Button, Card, EmptyState, Field, Input, Loading, PageHeader, Pager, Table, Td, Th, cx } from "@/components/ui";
import { dateTime, money } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import { useApi, usePage } from "@/lib/useApi";
import type { Delivery, DeliveryStatus } from "@/lib/types";

/** Local calendar day -> ISO bounds, so "to" includes the whole day. */
const dayStart = (d: string) => (d ? new Date(`${d}T00:00:00`).toISOString() : undefined);
const dayEnd = (d: string) => (d ? new Date(`${d}T23:59:59.999`).toISOString() : undefined);

export default function DeliveriesPage() {
  const router = useRouter();
  const { mode } = usePortal();
  const [statuses, setStatuses] = useState<DeliveryStatus[]>([]);
  const [refInput, setRefInput] = useState("");
  const [orderRef, setOrderRef] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = usePage(JSON.stringify([mode, statuses, orderRef, from, to]));

  const { data, pagination, loading, error, reload } = useApi<Delivery[]>("/merchant/deliveries", {
    mode,
    status: statuses.length ? statuses : undefined,
    merchantOrderRef: orderRef || undefined,
    from: dayStart(from),
    to: dayEnd(to),
    page,
    limit: 25,
  });

  const toggle = (s: DeliveryStatus) => setStatuses((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));
  const filtered = statuses.length > 0 || !!orderRef || !!from || !!to;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Deliveries"
        description="Every delivery your website sent to Riderr. Deliveries are created through the Merchant API, not here."
        actions={
          <Button variant="secondary" onClick={() => reload()}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
        }
      />

      <Card>
        <div className="space-y-3 border-b border-brand-hairline p-4">
          <div className="flex flex-wrap gap-1.5">
            {DELIVERY_STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => toggle(s)}
                aria-pressed={statuses.includes(s)}
                className={cx(
                  "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
                  statuses.includes(s)
                    ? "border-brand-primary bg-brand-primary text-white"
                    : "border-brand-hairline text-brand-ink-secondary hover:bg-brand-canvas-soft",
                )}
              >
                {statusLabel(s)}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <form
              className="flex items-end gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                setOrderRef(refInput.trim());
              }}
            >
              <Field label="Your order ID">
                <Input value={refInput} onChange={(e) => setRefInput(e.target.value)} placeholder="ORD-1001" className="w-44" />
              </Field>
              <Button type="submit" variant="secondary">
                Search
              </Button>
            </form>
            <Field label="From">
              <Input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} className="w-40" />
            </Field>
            <Field label="To">
              <Input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} className="w-40" />
            </Field>
            {filtered && (
              <Button
                variant="ghost"
                onClick={() => {
                  setStatuses([]);
                  setRefInput("");
                  setOrderRef("");
                  setFrom("");
                  setTo("");
                }}
              >
                <X className="size-4" /> Clear filters
              </Button>
            )}
          </div>
        </div>

        {error ? (
          <div className="p-5">
            <Alert tone="danger">{error}</Alert>
          </div>
        ) : loading && !data ? (
          <Loading />
        ) : !data?.length ? (
          <EmptyState icon={<Package className="size-10" />} title={filtered ? "No deliveries match" : `No ${mode} deliveries yet`}>
            {filtered
              ? "Try other filters."
              : mode === "test"
                ? "Send a test order with your sk_test_ key: get a quote, then create the delivery. It shows up here."
                : "Live deliveries from your website show up here."}
          </EmptyState>
        ) : (
          <>
            <Table>
              <thead>
                <tr>
                  <Th>Order</Th>
                  <Th>Status</Th>
                  <Th>Recipient</Th>
                  <Th>Drop-off</Th>
                  <Th className="text-right">Fee</Th>
                  <Th>Rider</Th>
                  <Th>Created</Th>
                </tr>
              </thead>
              <tbody className={cx(loading && "opacity-60")}>
                {data.map((d) => {
                  const href = `/deliveries/${d.id}?mode=${mode}`;
                  return (
                    <tr key={d.id} className="cursor-pointer hover:bg-brand-canvas-soft/60" onClick={() => router.push(href)}>
                      <Td>
                        <Link href={href} className="font-medium text-brand-ink hover:text-brand-primary" onClick={(e) => e.stopPropagation()}>
                          {d.merchantOrderRef || "—"}
                        </Link>
                        <p className="mt-0.5 font-mono text-xs text-brand-ink-faint">{d.referenceId}</p>
                      </Td>
                      <Td>
                        <StatusChip status={d.status} />
                      </Td>
                      <Td>
                        <p className="text-brand-ink">{d.recipient?.name}</p>
                        <p className="text-xs text-brand-ink-muted">{d.recipient?.phone}</p>
                      </Td>
                      <Td className="max-w-56">
                        <p className="line-clamp-2">{d.dropoff?.address}</p>
                      </Td>
                      <Td className="text-right whitespace-nowrap">{money(d.fee?.amount)}</Td>
                      <Td>{d.rider?.name || <span className="text-brand-ink-faint">—</span>}</Td>
                      <Td className="whitespace-nowrap">{dateTime(d.timeline?.createdAt)}</Td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
            <Pager pagination={pagination} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}
