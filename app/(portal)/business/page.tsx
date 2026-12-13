"use client";

import { useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Alert, Badge, Button, Card, CardHeader, PageHeader, TextField } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { date, humanize, money } from "@/lib/format";
import { usePortal } from "@/lib/portal";
import type { Account } from "@/lib/types";

const FIELDS = ["businessName", "contactName", "contactPhone", "website", "businessAddress", "cacNumber"] as const;
type FieldName = (typeof FIELDS)[number];

function fromAccount(a: Account): Record<FieldName, string> {
  return {
    businessName: a.businessName || "",
    contactName: a.contactName || "",
    contactPhone: a.contactPhone || "",
    website: a.website || "",
    businessAddress: a.businessAddress || "",
    cacNumber: a.cacNumber || "",
  };
}

const statusTone = { pending_review: "info", active: "success", rejected: "danger", suspended: "danger" } as const;

function BusinessForm({ account }: { account: Account }) {
  const { reloadAccount } = usePortal();
  const [form, setForm] = useState(() => fromAccount(account));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const changes = useMemo(() => {
    const original = fromAccount(account);
    const out: Partial<Record<FieldName, string | null>> = {};
    for (const k of FIELDS) if (form[k].trim() !== original[k]) out[k] = form[k].trim() || null;
    return out;
  }, [account, form]);

  const set = (k: FieldName) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (changes.website && !/^https?:\/\//i.test(changes.website)) {
      setError("Enter the website as a full address, starting with https://");
      return;
    }
    setBusy(true);
    try {
      const updated = await api<Account>("/merchant/account", { method: "PUT", body: changes });
      setForm(fromAccount(updated));
      await reloadAccount();
      toast.success("Business details saved");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const dirty = Object.keys(changes).length > 0;

  return (
        <Card className="lg:col-span-2">
          <CardHeader title="Your business" />
          <form onSubmit={onSubmit} className="space-y-4 p-5">
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField label="Business name" required value={form.businessName} onChange={set("businessName")} />
              <TextField label="Contact name" required value={form.contactName} onChange={set("contactName")} />
              <TextField label="Contact phone" type="tel" required value={form.contactPhone} onChange={set("contactPhone")} />
              <TextField label="Login email" value={account.contactEmail} disabled hint="Your login. It can't be changed here." />
              <TextField label="Website" type="url" value={form.website} onChange={set("website")} placeholder="https://yourshop.ng" />
              <TextField label="CAC registration number" value={form.cacNumber} onChange={set("cacNumber")} placeholder="RC1234567" />
            </div>
            <TextField label="Business address" value={form.businessAddress} onChange={set("businessAddress")} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" disabled={!dirty || busy} onClick={() => setForm(fromAccount(account))}>
                Discard
              </Button>
              <Button type="submit" loading={busy} disabled={!dirty}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>
  );
}

export default function BusinessPage() {
  const { account } = usePortal();
  if (!account) return null;

  return (
    <div className="space-y-6">
      <PageHeader title="Business details" description="Riderr uses these to review your business. Keep them up to date." />

      <div className="grid gap-6 lg:grid-cols-3">
        <BusinessForm account={account} />

        <Card className="h-fit">
          <CardHeader title="Account" />
          <dl className="space-y-3 p-5 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-brand-ink-muted">Status</dt>
              <dd>
                <Badge tone={statusTone[account.status]}>{humanize(account.status)}</Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-brand-ink-muted">Live mode</dt>
              <dd>{account.liveEnabled ? "Enabled" : "Not yet"}</dd>
            </div>
            {account.reviewedAt && (
              <div className="flex justify-between gap-3">
                <dt className="text-brand-ink-muted">Reviewed</dt>
                <dd>{date(account.reviewedAt)}</dd>
              </div>
            )}
            <div className="flex justify-between gap-3">
              <dt className="text-brand-ink-muted">Credit limit</dt>
              <dd>{account.creditLimit ? money(account.creditLimit) : "No limit"}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-brand-ink-muted">Joined</dt>
              <dd>{date(account.createdAt)}</dd>
            </div>
            <div className="border-t border-brand-hairline pt-3">
              <dt className="text-brand-ink-muted">Account ID</dt>
              <dd className="mt-1 font-mono text-xs break-all text-brand-ink-secondary">{account.id}</dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
