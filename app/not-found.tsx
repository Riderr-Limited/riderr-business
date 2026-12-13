import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 text-center">
      <Logo className="mb-8 text-lg" />
      <h1 className="text-2xl font-semibold text-brand-ink">Page not found</h1>
      <p className="mt-2 text-sm text-brand-ink-muted">This page doesn&apos;t exist, or it moved.</p>
      <Link href="/" className="mt-6 rounded-lg bg-brand-primary px-4 py-2 text-sm font-medium text-white hover:bg-brand-primary-active">
        Back to the portal
      </Link>
    </div>
  );
}
