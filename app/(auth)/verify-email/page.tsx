"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { AuthCard } from "@/components/AuthCard";
import { Alert, Button, TextField } from "@/components/ui";
import { api, errorMessage } from "@/lib/api";
import { useAuth } from "@/lib/auth";

function VerifyForm() {
  const router = useRouter();
  const params = useSearchParams();
  const { authenticated } = useAuth();
  const [email, setEmail] = useState(params.get("email") || "");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(
    params.get("sent") ? "We've emailed you a 6-digit code. It expires in 10 minutes." : null,
  );
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api("/auth/verify-email", { method: "POST", body: { email: email.trim(), token: code.trim() } });
      // Already logged in (came from the portal): go back to it. Otherwise log in.
      if (authenticated) router.replace("/?verified=1");
      else router.replace(`/login?verified=1&email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function resend() {
    setError(null);
    setNotice(null);
    if (!email.trim()) {
      setError("Enter your email first.");
      return;
    }
    setResending(true);
    try {
      await api("/auth/resend-verification", { method: "POST", body: { email: email.trim() } });
      setNotice("A new code is on its way. Check your inbox and spam folder.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setResending(false);
    }
  }

  return (
    <AuthCard
      title="Verify your email"
      description="Enter the code we emailed you. You need a verified email to create API keys and webhooks."
      footer={
        <Link href="/login" className="text-brand-primary hover:underline">
          Back to log in
        </Link>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4">
        {notice && <Alert tone="info">{notice}</Alert>}
        {error && <Alert tone="danger">{error}</Alert>}
        <TextField label="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <TextField
          label="6-digit code"
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
          className="font-mono text-lg tracking-[0.4em]"
          placeholder="123456"
        />
        <Button type="submit" loading={busy} className="w-full">
          Verify email
        </Button>
        <Button variant="ghost" onClick={resend} loading={resending} className="w-full">
          Send a new code
        </Button>
      </form>
    </AuthCard>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
