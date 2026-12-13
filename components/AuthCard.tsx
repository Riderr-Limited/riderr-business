import type { ReactNode } from "react";

export function AuthCard({ title, description, children, footer }: { title: string; description?: ReactNode; children: ReactNode; footer?: ReactNode }) {
  return (
    <div>
      <div className="rounded-xl border border-brand-hairline bg-white p-6 shadow-soft sm:p-8">
        <h1 className="text-xl font-semibold text-brand-ink">{title}</h1>
        {description && <p className="mt-1 text-sm text-brand-ink-muted">{description}</p>}
        <div className="mt-6">{children}</div>
      </div>
      {footer && <div className="mt-4 text-center text-sm text-brand-ink-muted">{footer}</div>}
    </div>
  );
}
