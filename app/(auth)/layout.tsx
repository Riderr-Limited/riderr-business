import Link from "next/link";
import { Logo } from "@/components/Logo";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-10">
      <Link href="/" className="mb-8">
        <Logo className="text-lg" />
      </Link>
      <div className="w-full max-w-md">{children}</div>
      <p className="mt-10 max-w-md text-center text-xs text-brand-ink-faint">
        Riderr delivers your shop&apos;s orders. Sign up, get your API keys and start testing in minutes.
      </p>
    </div>
  );
}
