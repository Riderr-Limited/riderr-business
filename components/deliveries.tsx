"use client";

import { useState } from "react";
import { Alert, Badge, Button, Field, Modal, Textarea } from "./ui";
import { ApiError, request } from "@/lib/api";
import { money } from "@/lib/format";
import type { Delivery, DeliveryStatus, Mode } from "@/lib/types";

export const DELIVERY_STATUSES: DeliveryStatus[] = ["searching", "assigned", "picked_up", "delayed", "delivered", "cancelled", "failed"];

const STATUS_INFO: Record<DeliveryStatus, { label: string; tone: "neutral" | "info" | "success" | "warning" | "danger" }> = {
  searching: { label: "Finding rider", tone: "neutral" },
  assigned: { label: "Rider assigned", tone: "info" },
  picked_up: { label: "Picked up", tone: "info" },
  delayed: { label: "Delayed", tone: "warning" },
  delivered: { label: "Delivered", tone: "success" },
  cancelled: { label: "Cancelled", tone: "danger" },
  failed: { label: "Failed", tone: "danger" },
};

export function statusLabel(s: DeliveryStatus) {
  return STATUS_INFO[s]?.label || s;
}

export function StatusChip({ status }: { status: DeliveryStatus }) {
  const info = STATUS_INFO[status] || { label: status, tone: "neutral" as const };
  return <Badge tone={info.tone}>{info.label}</Badge>;
}

const CANCEL_RATE: Partial<Record<DeliveryStatus, number>> = { searching: 0, assigned: 0.1, picked_up: 0.2 };

export function canCancel(status: DeliveryStatus) {
  return status in CANCEL_RATE;
}

/** The fee the merchant pays to cancel now (rounded like the backend: to the naira). */
export function cancelFee(d: Delivery) {
  const rate = CANCEL_RATE[d.status] ?? 0;
  return Math.round(d.fee.amount * rate);
}

export function CancelDialog({
  delivery,
  mode,
  onClose,
  onCancelled,
}: {
  delivery: Delivery | null;
  mode: Mode;
  onClose: () => void;
  onCancelled: (d: Delivery) => void;
}) {
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = () => {
    if (busy) return;
    setReason("");
    setError(null);
    onClose();
  };

  async function confirm() {
    if (!delivery) return;
    setBusy(true);
    setError(null);
    try {
      const res = await request<Delivery>(`/merchant/deliveries/${delivery.id}/cancel`, {
        method: "POST",
        query: { mode },
        body: { reason: reason.trim() || undefined },
      });
      setReason("");
      onCancelled(res.data);
    } catch (err) {
      if (err instanceof ApiError && (err.code === "STATUS_CHANGED" || err.code === "CANNOT_CANCEL")) {
        setError(`${err.message} Refresh to see where the delivery is now.`);
      } else setError(err instanceof Error ? err.message : "Couldn't cancel.");
    } finally {
      setBusy(false);
    }
  }

  if (!delivery) return <Modal open={false} onClose={close} title="">{null}</Modal>;
  const fee = cancelFee(delivery);

  return (
    <Modal
      open={!!delivery}
      onClose={close}
      title={`Cancel ${delivery.merchantOrderRef || delivery.referenceId}?`}
      footer={
        <>
          <Button variant="secondary" onClick={close} disabled={busy}>
            Keep delivery
          </Button>
          <Button variant="danger" onClick={confirm} loading={busy}>
            {fee > 0 ? `Cancel and pay ${money(fee)}` : "Cancel delivery"}
          </Button>
        </>
      }
    >
      {error && <Alert tone="danger">{error}</Alert>}
      {delivery.status === "searching" && <p>No rider has accepted yet, so cancelling is free.</p>}
      {delivery.status === "assigned" && (
        <p>
          A rider is on the way to collect it. Cancelling now costs <strong>{money(fee)}</strong> (10% of the {money(delivery.fee.amount)} delivery fee)
          {mode === "live" ? ", added to your balance." : ". Test deliveries aren't charged."}
        </p>
      )}
      {delivery.status === "picked_up" && (
        <>
          <p>
            The rider already has the parcel. Cancelling now costs <strong>{money(fee)}</strong> (20% of the {money(delivery.fee.amount)} delivery fee)
            {mode === "live" ? ", added to your balance." : ". Test deliveries aren't charged."}
          </p>
          <Alert tone="warning">Contact Riderr to arrange the parcel&apos;s return.</Alert>
        </>
      )}
      <p className="text-brand-ink-muted">Refund your shopper yourself, as you collected their payment.</p>
      <Field label="Reason (optional)">
        <Textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} placeholder="Shopper cancelled the order" />
      </Field>
    </Modal>
  );
}
