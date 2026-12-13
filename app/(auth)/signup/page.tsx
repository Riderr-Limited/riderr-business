"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AuthCard } from "@/components/AuthCard";
import { Alert, Button, TextField } from "@/components/ui";
import { ApiError, api, errorMessage } from "@/lib/api";

const empty = {
  businessName: "",
  contactName: "",
  email: "",
  phone: "",
  password: "",
  website: "",
  businessAddress: "",
  cacNumber: "",
};

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [error, setError] = useState<{ message: string; code: string | null } | null>(null);
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof empty) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (form.password.length < 8) {
      setError({ message: "Use a password of at least 8 characters.", code: "VALIDATION_FAILED" });
      return;
    }
    if (form.website && !/^https?:\/\//i.test(form.website)) {
      setError({ message: "Enter the website as a full address, starting with https://", code: "VALIDATION_FAILED" });
      return;
    }
    setBusy(true);
    try {
      const body: Record<string, string> = {};
      for (const [k, v] of Object.entries(form)) if (v.trim()) body[k] = k === "password" ? v : v.trim();
      await api("/merchant/signup", { method: "POST", body, anonymous: true });
      router.push(`/verify-email?email=${encodeURIComponent(form.email.trim())}&sent=1`);
    } catch (err) {
      setError({ message: errorMessage(err), code: err instanceof ApiError ? err.code : null });
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard
      title="Create your business account"
      description="Get test API keys straight away. Riderr reviews your business before you go live."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {error && (
          <Alert tone="danger">
            {error.message}
            {error.code === "ACCOUNT_EXISTS" && (
              <>
                {" "}
                If it&apos;s yours, <Link href={`/login?email=${encodeURIComponent(form.email)}`} className="underline">log in</Link>. A Riderr app account
                (customer or rider) can&apos;t be used here: sign up with a different email and phone.
              </>
            )}
          </Alert>
        )}
        <TextField label="Business name" required value={form.businessName} onChange={set("businessName")} autoComplete="organization" />
        <TextField label="Your name" required value={form.contactName} onChange={set("contactName")} autoComplete="name" />
        <TextField label="Work email" type="email" required value={form.email} onChange={set("email")} autoComplete="email" hint="You'll log in with this." />
        <TextField label="Phone" type="tel" required value={form.phone} onChange={set("phone")} autoComplete="tel" placeholder="08012345678" hint="A Nigerian number." />
        <TextField
          label="Password"
          type="password"
          required
          minLength={8}
          value={form.password}
          onChange={set("password")}
          autoComplete="new-password"
          hint="At least 8 characters."
        />

        <div className="border-t border-brand-hairline pt-4">
          <p className="mb-3 text-sm text-brand-ink-muted">
            Optional, but Riderr uses these to approve your business for live deliveries.
          </p>
          <div className="space-y-4">
            <TextField label="Website" type="url" value={form.website} onChange={set("website")} placeholder="https://yourshop.ng" autoComplete="url" />
            <TextField label="Business address" value={form.businessAddress} onChange={set("businessAddress")} autoComplete="street-address" />
            <TextField label="CAC registration number" value={form.cacNumber} onChange={set("cacNumber")} placeholder="RC1234567" />
          </div>
        </div>

        <Button type="submit" loading={busy} className="w-full">
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
