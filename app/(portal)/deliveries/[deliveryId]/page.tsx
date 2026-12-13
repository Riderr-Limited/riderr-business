"use client";

import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, CheckCircle2, Circle, Eye, KeyRound, Phone, RefreshCw, XCircle } from "lucide-react";
import { toast } from "sonner";
import { CancelDialog, StatusChip, canCancel, cancelFee } from "@/components/deliveries";
import { DeliveryMap } from "@/components/DeliveryMap";
import { Alert, Badge, Button, Card, CardHeader, CodeValue, Loading, cx } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { dateTime, humanize, money, relative } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import { useApi } from "@/lib/useApi";
import type { Delivery, DeliveryCodes, Mode } from "@/lib/types";

const ACTIVE = new Set(["searching", "assigned", "picked_up", "delayed"]);
const REFRESH_MS = 30_000;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-3 gap-3 py-1.5 text-sm">
      <dt className="text-brand-ink-muted">{label}</dt>
      <dd className="col-span-2 break-words text-brand-ink-secondary">{children ?? "—"}</dd>
    </div>
  );
}

function Codes({ delivery, mode }: { delivery: Delivery; mode: Mode }) {
  const [codes, setCodes] = useState<DeliveryCodes | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function show() {
    setBusy(true);
    setError(null);
    try {
      setCodes(await api<DeliveryCodes>(`/merchant/deliveries/${delivery.id}/codes`, { query: { mode } }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader
        title="Handover codes"
        description="The rider asks for these at pickup and at drop-off."
        actions={
          codes ? (
            <Button size="sm" variant="ghost" onClick={() => setCodes(null)}>
              Hide
            </Button>
          ) : (
            <Button size="sm" variant="secondary" loading={busy} onClick={show}>
              <Eye className="size-4" /> Show codes
            </Button>
          )
        }
      />
      <div className="p-5">
        {error && <Alert tone="danger">{error}</Alert>}
        {!codes && !error && <p className="text-sm text-brand-ink-muted">Hidden. Share the pickup code only with the staff who hand over parcels.</p>}
        {codes && (
          <div className="grid gap-4 sm:grid-cols-2">
            {(
              [
                ["Pickup code", codes.pickup, codes.pickupVerified],
                ["Drop-off code", codes.dropoff, codes.dropoffVerified],
              ] as const
            ).map(([label, c, verified]) => (
              <div key={label} className="rounded-lg border border-brand-hairline p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">{label}</p>
                  {verified !== undefined &&
                    (verified ? <Badge tone="success">Used</Badge> : <Badge>Not used yet</Badge>)}
                </div>
                <p className="mt-2 font-mono text-2xl font-semibold tracking-[0.3em] text-brand-ink">{c.code}</p>
                <p className="mt-2 text-xs text-brand-ink-muted">{c.who}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </Card>
  );
}

function Timeline({ d }: { d: Delivery }) {
  const steps: { label: string; at: string | null; failed?: boolean }[] = [
    { label: "Order received", at: d.timeline.createdAt },
    { label: "Rider assigned", at: d.timeline.assignedAt },
    { label: "Picked up", at: d.timeline.pickedUpAt },
    { label: "Delivered", at: d.timeline.deliveredAt },
  ];
  if (d.timeline.cancelledAt) steps.push({ label: "Cancelled", at: d.timeline.cancelledAt, failed: true });
  if (d.status === "failed") steps.push({ label: "Failed", at: d.updatedAt, failed: true });

  return (
    <ol className="space-y-3">
      {steps.map((s) => (
        <li key={s.label} className="flex items-start gap-3 text-sm">
          {s.at ? (
            s.failed ? (
              <XCircle className="mt-0.5 size-4 shrink-0 text-red-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />
            )
          ) : (
            <Circle className="mt-0.5 size-4 shrink-0 text-brand-ink-faint" />
          )}
          <div>
            <p className={cx(s.at ? "text-brand-ink" : "text-brand-ink-faint")}>{s.label}</p>
            {s.at && <p className="text-xs text-brand-ink-muted">{dateTime(s.at)}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

function DeliveryDetail() {
  const { deliveryId } = useParams<{ deliveryId: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { mode: globalMode } = usePortal();
  const qMode = params.get("mode");
  const mode: Mode = qMode === "live" || qMode === "test" ? qMode : globalMode;

  // The header switch changed: this delivery belongs to the other mode.
  const startMode = useRef(globalMode);
  useEffect(() => {
    if (globalMode !== startMode.current && globalMode !== mode) router.replace("/deliveries");
  }, [globalMode, mode, router]);

  const { data: d, loading, error, errorCode, reload, setData } = useApi<Delivery>(`/merchant/deliveries/${deliveryId}`, { mode });
  const [cancelling, setCancelling] = useState(false);

  const active = !!d && ACTIVE.has(d.status);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") reload({ silent: true });
    }, REFRESH_MS);
    return () => window.clearInterval(t);
  }, [active, reload]);

  const back = (
    <Link href="/deliveries" className="inline-flex items-center gap-1 text-sm text-brand-ink-muted hover:text-brand-ink">
      <ArrowLeft className="size-4" /> Deliveries
    </Link>
  );

  if (loading && !d) return <Loading />;
  if (error && !d)
    return (
      <div className="space-y-4">
        {back}
        <Alert tone="danger" title={errorCode === "DELIVERY_NOT_FOUND" ? "Delivery not found" : "Couldn't load the delivery"}>
          {errorCode === "DELIVERY_NOT_FOUND" ? `There's no ${mode} delivery with this ID. It may belong to the other mode.` : error}
        </Alert>
      </div>
    );
  if (!d) return null;

  const riderLoc = d.rider?.location || null;

  return (
    <div className="space-y-6">
      {back}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex flex-wrap items-center gap-3 text-2xl font-semibold tracking-tight text-brand-ink">
            {d.merchantOrderRef || d.referenceId}
            <StatusChip status={d.status} />
            {!d.livemode && <Badge tone="warning">test</Badge>}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-brand-ink-muted">
            <CodeValue value={d.referenceId} label="Reference" />
            <CodeValue value={d.id} label="Delivery ID" />
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={() => reload()}>
            <RefreshCw className="size-4" /> Refresh
          </Button>
          {canCancel(d.status) && (
            <Button variant="danger" onClick={() => setCancelling(true)}>
              Cancel{cancelFee(d) > 0 ? ` (${money(cancelFee(d))} fee)` : ""}
            </Button>
          )}
        </div>
      </div>

      {active && <p className="text-xs text-brand-ink-muted">Updates every 30 seconds while the delivery is in progress.</p>}

      {d.cancellation && (
        <Alert tone="danger" title={`Cancelled by ${d.cancellation.by === "merchant" ? "you" : "Riderr"}`}>
          {d.cancellation.reason || "No reason given."}
          {d.cancellation.fee > 0 && ` Cancellation fee: ${money(d.cancellation.fee)}.`}
        </Alert>
      )}
      {d.status === "delayed" && <Alert tone="warning">The rider reported a delay. Riderr is on it.</Alert>}
      {d.status === "failed" && <Alert tone="danger">This delivery failed. Riderr will contact you about it.</Alert>}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {d.pickup?.lat != null && d.dropoff?.lat != null && (
            <DeliveryMap pickup={{ lat: d.pickup.lat, lng: d.pickup.lng }} dropoff={{ lat: d.dropoff.lat, lng: d.dropoff.lng }} rider={riderLoc} />
          )}

          <Card>
            <CardHeader title="Route" />
            <div className="grid gap-6 p-5 sm:grid-cols-2">
              <div>
                <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">Pickup</p>
                <p className="mt-1 font-medium text-brand-ink">{d.pickup.name}</p>
                <p className="text-sm text-brand-ink-secondary">{d.pickup.address}</p>
                {d.pickup.phone && <p className="mt-1 text-sm text-brand-ink-muted">{d.pickup.phone}</p>}
                {d.pickup.instructions && <p className="mt-1 text-sm text-brand-ink-muted italic">“{d.pickup.instructions}”</p>}
              </div>
              <div>
                <p className="text-xs font-medium tracking-wide text-brand-ink-muted uppercase">Drop-off</p>
                <p className="mt-1 font-medium text-brand-ink">{d.recipient?.name || d.dropoff.name}</p>
                <p className="text-sm text-brand-ink-secondary">{d.dropoff.address}</p>
                {d.recipient?.phone && <p className="mt-1 text-sm text-brand-ink-muted">{d.recipient.phone}</p>}
                {d.dropoff.instructions && <p className="mt-1 text-sm text-brand-ink-muted italic">“{d.dropoff.instructions}”</p>}
              </div>
            </div>
          </Card>

          <Codes delivery={d} mode={mode} />

          <Card>
            <CardHeader title="Details" />
            <dl className="divide-y divide-brand-hairline px-5 py-2">
              <Row label="Delivery fee">{money(d.fee.amount)}</Row>
              <Row label="Item">
                {humanize(d.item?.type || "parcel")}
                {d.item?.weight ? ` · ${d.item.weight} kg` : ""}
                {d.item?.description ? ` · ${d.item.description}` : ""}
              </Row>
              {d.item?.value != null && <Row label="Declared value">{money(d.item.value)}</Row>}
              <Row label="Distance">{d.estimatedDistanceKm != null ? `${d.estimatedDistanceKm} km` : "—"}</Row>
              <Row label="Estimated time">{d.estimatedDurationMin != null ? `${d.estimatedDurationMin} min` : "—"}</Row>
              <Row label="Quote">{d.quoteId ? <span className="font-mono text-xs">{d.quoteId}</span> : "—"}</Row>
              <Row label="Last updated">{dateTime(d.updatedAt)}</Row>
            </dl>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Rider" />
            <div className="p-5 text-sm">
              {d.rider ? (
                <div className="space-y-2">
                  <p className="font-medium text-brand-ink">{d.rider.name}</p>
                  <a href={`tel:${d.rider.phone}`} className="inline-flex items-center gap-1.5 text-brand-primary hover:underline">
                    <Phone className="size-4" /> {d.rider.phone}
                  </a>
                  {d.rider.vehicle && (
                    <p className="text-brand-ink-muted">
                      {humanize(d.rider.vehicle.type)}
                      {d.rider.vehicle.plateNumber ? ` · ${d.rider.vehicle.plateNumber}` : ""}
                      {d.rider.vehicle.make ? ` · ${[d.rider.vehicle.make, d.rider.vehicle.model].filter(Boolean).join(" ")}` : ""}
                    </p>
                  )}
                  {riderLoc && <p className="text-xs text-brand-ink-muted">Location updated {relative(riderLoc.updatedAt)}</p>}
                </div>
              ) : (
                <p className="text-brand-ink-muted">
                  {d.status === "searching" ? "Finding a rider…" : "No rider."}
                  {d.status === "searching" && !d.livemode && (
                    <>
                      {" "}
                      In test mode, move it along with <code className="text-xs">POST /test/deliveries/:id/simulate</code>.
                    </>
                  )}
                </p>
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Timeline" />
            <div className="p-5">
              <Timeline d={d} />
            </div>
          </Card>

          {!d.livemode && (
            <Card className="p-5 text-sm text-brand-ink-muted">
              <p className="flex items-center gap-2 font-medium text-brand-ink">
                <KeyRound className="size-4" /> Test delivery
              </p>
              <p className="mt-1">Never sent to riders or charged. Kept for 30 days.</p>
            </Card>
          )}
        </div>
      </div>

      <CancelDialog
        delivery={cancelling ? d : null}
        mode={mode}
        onClose={() => setCancelling(false)}
        onCancelled={(updated) => {
          setCancelling(false);
          setData(() => updated);
          toast.success("Delivery cancelled");
        }}
      />
    </div>
  );
}

export default function DeliveryDetailPage() {
  return (
    <Suspense>
      <DeliveryDetail />
    </Suspense>
  );
}
