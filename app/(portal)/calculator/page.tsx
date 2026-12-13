"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Calculator } from "lucide-react";
import { LocationPicker, type PickedPlace } from "@/components/LocationPicker";
import { Alert, Button, Card, CardHeader, EmptyState, Field, Input, PageHeader, Select } from "@/components/ui";
import { ApiError, api } from "@/lib/api";
import { money } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import type { Quote } from "@/lib/types";

const ITEM_TYPES = ["parcel", "document", "fragile", "electronic", "perishable", "furniture"];

const ERROR_HELP: Record<string, string> = {
  PICKUP_REQUIRED: "Add a pickup location first.",
  LOCATIONS_TOO_CLOSE: "Pickup and drop-off must be at least 100 m apart.",
  DISTANCE_TOO_LONG: "Riderr delivers up to 100 km by road.",
  ADDRESS_NOT_FOUND: "We couldn't find that address. Pick it from the list or drop the pin on the map.",
};

export default function CalculatorPage() {
  const { account } = usePortal();
  const locations = account?.pickupLocations || [];
  const [pickupId, setPickupId] = useState("");
  const [dropoff, setDropoff] = useState<PickedPlace>({ address: "", lat: null, lng: null });
  const [itemType, setItemType] = useState("parcel");
  const [weight, setWeight] = useState("1");
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState<{ message: string; code: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const effectivePickup = pickupId || locations.find((l) => l.isDefault)?.id || "";

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const body: Record<string, unknown> = {
        dropoff: {
          address: dropoff.address.trim(),
          ...(dropoff.lat != null && dropoff.lng != null ? { lat: dropoff.lat, lng: dropoff.lng } : {}),
        },
        item: { type: itemType, weight: Number(weight) || 1 },
      };
      if (effectivePickup) body.pickupLocationId = effectivePickup;
      setQuote(await api<Quote>("/merchant/quotes", { method: "POST", body }));
    } catch (err) {
      setQuote(null);
      if (err instanceof ApiError) setError({ message: (err.code && ERROR_HELP[err.code]) || err.message, code: err.code });
      else setError({ message: "Couldn't get a fee.", code: null });
    } finally {
      setBusy(false);
    }
  }

  if (!account) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fee calculator"
        description="What will your shoppers pay for delivery? Uses real prices, the same as your live quotes. Nothing is saved or charged."
      />

      {locations.length === 0 ? (
        <Card>
          <EmptyState icon={<Calculator className="size-10" />} title="Add a pickup location first">
            Fees are worked out from where riders collect your parcels.
            <div className="mt-4">
              <Link href="/pickup-locations" className="font-medium text-brand-primary hover:underline">
                Add a pickup location
              </Link>
            </div>
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-5">
          <Card className="lg:col-span-3">
            <CardHeader title="Delivery" />
            <form onSubmit={onSubmit} className="space-y-4 p-5">
              <Field label="From">
                <Select value={effectivePickup} onChange={(e) => setPickupId(e.target.value)}>
                  {locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                      {l.isDefault ? " (default)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
              <LocationPicker
                required
                addressLabel="To"
                value={dropoff}
                onChange={(v) => setDropoff(v)}
                addressPlaceholder="12 Admiralty Way, Lekki Phase 1, Lagos"
                pinHint="Drag the pin to the shopper's door for the most accurate fee."
              />
              <div className="grid grid-cols-2 gap-4">
                <Field label="Item type">
                  <Select value={itemType} onChange={(e) => setItemType(e.target.value)}>
                    {ITEM_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Weight (kg)">
                  <Input type="number" min="0.1" step="0.1" value={weight} onChange={(e) => setWeight(e.target.value)} />
                </Field>
              </div>
              <Button type="submit" loading={busy} className="w-full">
                Get fee
              </Button>
            </form>
          </Card>

          <div className="lg:col-span-2">
            {error && (
              <Alert tone="danger" title="No fee">
                {error.message}
                {error.code === "PICKUP_REQUIRED" && (
                  <>
                    {" "}
                    <Link href="/pickup-locations" className="underline">
                      Pickup locations
                    </Link>
                  </>
                )}
              </Alert>
            )}
            {quote && (
              <Card>
                <div className="p-6 text-center">
                  <p className="text-sm text-brand-ink-muted">Your shopper pays</p>
                  <p className="mt-1 text-4xl font-semibold tracking-tight text-brand-ink">{money(quote.fee.amount)}</p>
                  <p className="mt-2 text-sm text-brand-ink-muted">
                    {quote.distanceKm} km · about {quote.estimatedDurationMin} min
                  </p>
                </div>
                <dl className="space-y-2 border-t border-brand-hairline p-5 text-sm">
                  {(
                    [
                      ["Base fare", quote.fee.breakdown.baseFare],
                      ["Distance", quote.fee.breakdown.distanceFare],
                      ["Weight", quote.fee.breakdown.weightFare],
                      ["Item surcharge", quote.fee.breakdown.itemSurcharge],
                    ] as const
                  ).map(([label, v]) => (
                    <div key={label} className="flex justify-between">
                      <dt className="text-brand-ink-muted">{label}</dt>
                      <dd className="text-brand-ink-secondary">{money(v)}</dd>
                    </div>
                  ))}
                  <div className="flex justify-between border-t border-brand-hairline pt-2 font-medium">
                    <dt>Total</dt>
                    <dd>{money(quote.fee.amount)}</dd>
                  </div>
                </dl>
                <div className="border-t border-brand-hairline p-5 text-xs text-brand-ink-muted">
                  <p>
                    From <span className="text-brand-ink-secondary">{quote.pickup.name || quote.pickup.address}</span> to{" "}
                    <span className="text-brand-ink-secondary">{quote.dropoff.address}</span>.
                  </p>
                  <p className="mt-2">Your website gets the same fee from POST /quotes at checkout.</p>
                </div>
              </Card>
            )}
            {!quote && !error && (
              <Card>
                <EmptyState icon={<Calculator className="size-10" />} title="Enter a drop-off address">
                  The fee, distance and time show up here.
                </EmptyState>
              </Card>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
