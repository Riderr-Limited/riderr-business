"use client";

import { useState, type FormEvent } from "react";
import { MapPin, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { LocationPicker, type PickedPlace } from "@/components/LocationPicker";
import { Alert, Badge, Button, Card, CodeValue, ConfirmDialog, EmptyState, Modal, PageHeader, TextField, Textarea, Field } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { usePortal } from "@/lib/portal";
import type { PickupLocation } from "@/lib/types";

const MAX_LOCATIONS = 50;

interface FormState {
  name: string;
  place: PickedPlace;
  contactName: string;
  contactPhone: string;
  instructions: string;
  isDefault: boolean;
}

const blank: FormState = {
  name: "",
  place: { address: "", lat: null, lng: null },
  contactName: "",
  contactPhone: "",
  instructions: "",
  isDefault: false,
};

function toForm(l: PickupLocation): FormState {
  return {
    name: l.name,
    place: { address: l.address, lat: l.lat, lng: l.lng },
    contactName: l.contactName || "",
    contactPhone: l.contactPhone || "",
    instructions: l.instructions || "",
    isDefault: l.isDefault,
  };
}

function LocationForm({
  editing,
  isFirst,
  onDone,
  onCancel,
}: {
  editing: PickupLocation | null;
  isFirst: boolean;
  onDone: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState<FormState>(editing ? toForm(editing) : { ...blank, isDefault: isFirst });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.place.lat == null || form.place.lng == null) {
      setError("Mark the location on the map: pick an address from the list or drop the pin.");
      return;
    }
    const body: Record<string, unknown> = {
      name: form.name.trim(),
      address: form.place.address.trim(),
      lat: form.place.lat,
      lng: form.place.lng,
      contactPhone: form.contactPhone.trim(),
      contactName: form.contactName.trim() || null,
      instructions: form.instructions.trim() || null,
    };
    // Only ever set a default; unsetting would leave the merchant with none.
    if (form.isDefault && !editing?.isDefault) body.isDefault = true;
    setBusy(true);
    try {
      if (editing) await api(`/merchant/pickup-locations/${editing.id}`, { method: "PUT", body });
      else await api("/merchant/pickup-locations", { method: "POST", body });
      toast.success(editing ? "Location saved" : "Location added");
      onDone();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <TextField
        label="Name"
        required
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
        placeholder="Ikeja store"
        hint="For you and your developers. Riders see it too."
      />
      <LocationPicker
        required
        value={form.place}
        onChange={(place) => setForm((f) => ({ ...f, place }))}
        addressPlaceholder="1 Allen Avenue, Ikeja, Lagos"
        pinHint="Riders navigate to the pin: drag it to the exact entrance."
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField
          label="Contact phone"
          type="tel"
          required
          value={form.contactPhone}
          onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
          placeholder="08031112222"
          hint="Riders call this number on arrival."
        />
        <TextField label="Contact name (optional)" value={form.contactName} onChange={(e) => setForm({ ...form, contactName: e.target.value })} />
      </div>
      <Field label="Instructions for riders (optional)">
        <Textarea value={form.instructions} onChange={(e) => setForm({ ...form, instructions: e.target.value })} placeholder="Ask at the counter" maxLength={500} />
      </Field>
      {!editing?.isDefault && (
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={form.isDefault}
            disabled={isFirst}
            onChange={(e) => setForm({ ...form, isDefault: e.target.checked })}
            className="size-4 accent-brand-primary"
          />
          Make this the default pickup location
          {isFirst && <span className="text-brand-ink-muted">(your first location is the default)</span>}
        </label>
      )}
      <div className="flex justify-end gap-2 border-t border-brand-hairline pt-4">
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" loading={busy}>
          {editing ? "Save location" : "Add location"}
        </Button>
      </div>
    </form>
  );
}

export default function PickupLocationsPage() {
  const { account, reloadAccount } = usePortal();
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<PickupLocation | null>(null);
  const [deleting, setDeleting] = useState<PickupLocation | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!account) return null;
  const locations = account.pickupLocations;
  const atLimit = locations.length >= MAX_LOCATIONS;

  function openNew() {
    setEditing(null);
    setFormOpen(true);
  }

  async function makeDefault(l: PickupLocation) {
    setBusyId(l.id);
    try {
      await api(`/merchant/pickup-locations/${l.id}`, { method: "PUT", body: { isDefault: true } });
      await reloadAccount();
      toast.success(`${l.name} is now the default`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  async function remove() {
    if (!deleting) return;
    setBusyId(deleting.id);
    try {
      await api(`/merchant/pickup-locations/${deleting.id}`, { method: "DELETE" });
      await reloadAccount();
      toast.success("Location removed");
      setDeleting(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pickup locations"
        description="Where riders collect your parcels. You need at least one before you can get quotes. Quotes without a pickupLocationId use the default."
        actions={
          <Button onClick={openNew} disabled={atLimit} title={atLimit ? `Up to ${MAX_LOCATIONS} locations` : undefined}>
            <Plus className="size-4" /> Add location
          </Button>
        }
      />

      {atLimit && <Alert tone="info">You&apos;ve reached the limit of {MAX_LOCATIONS} pickup locations. Remove one to add another.</Alert>}

      {locations.length === 0 ? (
        <Card>
          <EmptyState icon={<MapPin className="size-10" />} title="No pickup locations yet">
            Add your shop or warehouse so riders know where to collect parcels.
            <div className="mt-4">
              <Button onClick={openNew}>
                <Plus className="size-4" /> Add your first location
              </Button>
            </div>
          </EmptyState>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {locations.map((l) => (
            <Card key={l.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-brand-ink">
                    {l.name}
                    {l.isDefault && (
                      <Badge tone="info">
                        <Star className="size-3" /> Default
                      </Badge>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-brand-ink-secondary">{l.address}</p>
                </div>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${l.lat},${l.lng}`}
                  target="_blank"
                  rel="noreferrer"
                  className="shrink-0 text-xs text-brand-primary hover:underline"
                >
                  View on map
                </a>
              </div>
              <dl className="mt-3 space-y-1 text-sm text-brand-ink-muted">
                <div>
                  <dt className="sr-only">Contact</dt>
                  <dd>
                    {l.contactName ? `${l.contactName} · ` : ""}
                    {l.contactPhone}
                  </dd>
                </div>
                {l.instructions && (
                  <div>
                    <dt className="sr-only">Instructions</dt>
                    <dd className="italic">“{l.instructions}”</dd>
                  </div>
                )}
              </dl>
              <div className="mt-3">
                <p className="mb-1 text-xs text-brand-ink-muted">pickupLocationId</p>
                <CodeValue value={l.id} label="Location ID" />
              </div>
              <div className="mt-4 flex flex-wrap justify-end gap-2 border-t border-brand-hairline pt-3">
                {!l.isDefault && (
                  <Button size="sm" variant="ghost" loading={busyId === l.id && !deleting} onClick={() => makeDefault(l)}>
                    <Star className="size-4" /> Make default
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditing(l);
                    setFormOpen(true);
                  }}
                >
                  <Pencil className="size-4" /> Edit
                </Button>
                <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setDeleting(l)}>
                  <Trash2 className="size-4" /> Remove
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? `Edit ${editing.name}` : "Add a pickup location"} size="lg">
        <LocationForm
          key={editing?.id || "new"}
          editing={editing}
          isFirst={!editing && locations.length === 0}
          onCancel={() => setFormOpen(false)}
          onDone={async () => {
            setFormOpen(false);
            await reloadAccount();
          }}
        />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title={`Remove ${deleting?.name}?`}
        confirmLabel="Remove location"
        danger
        loading={!!deleting && busyId === deleting.id}
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      >
        <p>
          New quotes can&apos;t use this location any more. Deliveries already sent keep their address.
          {deleting?.isDefault && locations.length > 1 && " Another location will become your default."}
        </p>
        <p>Make sure your website no longer sends this pickupLocationId.</p>
      </ConfirmDialog>
    </div>
  );
}
