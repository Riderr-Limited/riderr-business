export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight text-brand-ink ${className}`}>
      <span className="inline-flex size-7 items-center justify-center rounded-lg bg-brand-primary text-sm font-bold text-white">R</span>
      <span>
        Riderr <span className="font-normal text-brand-ink-muted">Developers</span>
      </span>
    </span>
  );
}
