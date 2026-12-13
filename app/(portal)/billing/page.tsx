"use client";

import Link from "next/link";
import { useState } from "react";
import { Receipt, X } from "lucide-react";
import { Alert, Badge, Button, Card, CardHeader, EmptyState, Field, Input, Loading, PageHeader, Pager, Table, Td, Th, cx } from "@/components/ui";
import { date, dateTime, money } from "@/lib/format";
import { useApi, usePage } from "@/lib/useApi";
import type { Billing, LedgerEntry, LedgerType } from "@/lib/types";

const TYPES: { value: LedgerType; label: string; tone: "info" | "warning" | "success" | "neutral" }[] = [
  { value: "delivery_fee", label: "Delivery fee", tone: "info" },
  { value: "cancellation_fee", label: "Cancellation fee", tone: "warning" },
  { value: "settlement", label: "Payment", tone: "success" },
  { value: "adjustment", label: "Adjustment", tone: "neutral" },
];
const typeInfo = (t: LedgerType) => TYPES.find((x) => x.value === t) || { label: t, tone: "neutral" as const };

/** Warn when this share of the credit limit or less is left. */
const LOW_CREDIT_SHARE = 0.15;

function Summary({ b }: { b: Billing }) {
  const credit = b.owed < 0;
  const low = b.creditLimit > 0 && b.creditAvailable !== null && b.creditAvailable <= b.creditLimit * LOW_CREDIT_SHARE;
  return (
    <div className="space-y-4">
      {low && (
        <Alert tone={b.creditAvailable! <= 0 ? "danger" : "warning"} title={b.creditAvailable! <= 0 ? "Credit limit reached" : "You're close to your credit limit"}>
          New deliveries will be refused once you reach your limit. Pay your balance to continue.
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5 sm:col-span-2 lg:col-span-1">
          <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">{credit ? "In your favour" : "You owe Riderr"}</p>
          <p className={cx("mt-2 text-3xl font-semibold tracking-tight", credit ? "text-green-700" : "text-brand-ink")}>{money(Math.abs(b.owed))}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">{credit ? "Credit, used against future fees" : b.owed === 0 ? "All paid up" : "Delivered and cancellation fees, less payments"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">In progress</p>
          <p className="mt-2 text-xl font-semibold text-brand-ink">{money(b.inProgress.fees)}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">
            {b.inProgress.orders} {b.inProgress.orders === 1 ? "delivery" : "deliveries"}, charged when delivered
          </p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">Credit limit</p>
          <p className="mt-2 text-xl font-semibold text-brand-ink">{b.creditLimit ? money(b.creditLimit) : "No limit"}</p>
          <p className="mt-1 text-xs text-brand-ink-muted">{b.creditAvailable !== null ? `${money(b.creditAvailable)} available` : "Riderr hasn't set a limit"}</p>
        </Card>
        <Card className="p-5">
          <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">All time</p>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between gap-2">
              <dt className="text-brand-ink-muted">Delivery fees ({b.totals.deliveriesCharged})</dt>
              <dd>{money(b.totals.deliveryFees)}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-brand-ink-muted">Cancellations</dt>
              <dd>{money(b.totals.cancellationFees)}</dd>
            </div>
            {b.totals.adjustments !== 0 && (
              <div className="flex justify-between gap-2">
                <dt className="text-brand-ink-muted">Adjustments</dt>
                <dd>{money(b.totals.adjustments)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-2">
              <dt className="text-brand-ink-muted">Paid</dt>
              <dd className="text-green-700">−{money(b.totals.settled)}</dd>
            </div>
          </dl>
        </Card>
      </div>
      {b.owed > 0 && (
        <Alert tone="info" title="How to pay">
          To pay, transfer to Riderr&apos;s account and send us the reference. Riderr records the payment and your balance goes down.
        </Alert>
      )}
    </div>
  );
}

function Ledger() {
  const [types, setTypes] = useState<LedgerType[]>([]);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = usePage(JSON.stringify([types, from, to]));

  const { data, pagination, loading, error } = useApi<LedgerEntry[]>("/merchant/billing/ledger", {
    type: types.length ? types : undefined,
    from: from || undefined,
    to: to || undefined,
    page,
    limit: 25,
  });

  const toggle = (t: LedgerType) => setTypes((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const filtered = types.length > 0 || !!from || !!to;

  return (
    <Card>
      <CardHeader title="Statement" description="Every charge and payment, newest first." />
      <div className="flex flex-wrap items-end gap-3 border-b border-brand-hairline p-4">
        <div className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              aria-pressed={types.includes(t.value)}
              onClick={() => toggle(t.value)}
              className={cx(
                "rounded-full border px-3 py-1 text-xs font-medium",
                types.includes(t.value) ? "border-brand-primary bg-brand-primary text-white" : "border-brand-hairline text-brand-ink-secondary hover:bg-brand-canvas-soft",
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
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
              setTypes([]);
              setFrom("");
              setTo("");
            }}
          >
            <X className="size-4" /> Clear
          </Button>
        )}
      </div>
      {error ? (
        <div className="p-5">
          <Alert tone="danger">{error}</Alert>
        </div>
      ) : loading && !data ? (
        <Loading />
      ) : !data?.length ? (
        <EmptyState icon={<Receipt className="size-10" />} title={filtered ? "Nothing matches" : "No charges yet"}>
          {filtered ? "Try other filters." : "Fees for live deliveries appear here once they're delivered."}
        </EmptyState>
      ) : (
        <>
          <Table>
            <thead>
              <tr>
                <Th>Date</Th>
                <Th>Type</Th>
                <Th>Description</Th>
                <Th className="text-right">Amount</Th>
              </tr>
            </thead>
            <tbody className={cx(loading && "opacity-60")}>
              {data.map((e) => {
                const info = typeInfo(e.type);
                return (
                  <tr key={e.id}>
                    <Td className="whitespace-nowrap">{dateTime(e.createdAt)}</Td>
                    <Td>
                      <Badge tone={info.tone}>{info.label}</Badge>
                    </Td>
                    <Td>
                      {e.deliveryId ? (
                        <Link href={`/deliveries/${e.deliveryId}?mode=live`} className="text-brand-ink hover:text-brand-primary hover:underline">
                          {e.description}
                        </Link>
                      ) : (
                        <span className="text-brand-ink">{e.description}</span>
                      )}
                      {e.paymentReference && (
                        <p className="mt-0.5 text-xs text-brand-ink-muted">
                          Reference <span className="font-mono">{e.paymentReference}</span>
                          {e.paidAt && ` · paid ${date(e.paidAt)}`}
                        </p>
                      )}
                      {e.note && <p className="mt-0.5 text-xs text-brand-ink-muted italic">{e.note}</p>}
                    </Td>
                    <Td className={cx("text-right font-medium whitespace-nowrap", e.amount < 0 ? "text-green-700" : "text-brand-ink")}>
                      {e.amount < 0 ? "−" : "+"}
                      {money(Math.abs(e.amount))}
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
          <Pager pagination={pagination} onPage={setPage} />
        </>
      )}
    </Card>
  );
}

export default function BillingPage() {
  const { data, error, loading } = useApi<Billing>("/merchant/billing");
  return (
    <div className="space-y-6">
      <PageHeader
        title="Billing"
        description="Live deliveries only. You collect the delivery fee from your shopper with the order, and pay Riderr afterwards."
      />
      {error ? <Alert tone="danger">{error}</Alert> : loading || !data ? <Loading /> : <Summary b={data} />}
      <Ledger />
    </div>
  );
}
