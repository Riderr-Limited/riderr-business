"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { AlertTriangle, Check, CheckCircle2, Copy, Info, Loader2, X, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Pagination as PaginationInfo } from "@/lib/types";

export function cx(...parts: (string | false | null | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

// ---- buttons --------------------------------------------------------------

type Variant = "primary" | "secondary" | "danger" | "ghost";

const variants: Record<Variant, string> = {
  primary: "bg-brand-primary text-white hover:bg-brand-primary-active disabled:bg-brand-primary/50",
  secondary: "bg-white text-brand-ink border border-brand-hairline hover:bg-brand-canvas-soft disabled:text-brand-ink-faint",
  danger: "bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/50",
  ghost: "text-brand-ink-secondary hover:bg-brand-canvas-soft disabled:text-brand-ink-faint",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: "sm" | "md";
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading, disabled, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed whitespace-nowrap",
        size === "sm" ? "h-8 px-3 text-sm" : "h-10 px-4 text-sm",
        variants[variant],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="size-4 animate-spin" />}
      {children}
    </button>
  );
});

// ---- form fields ----------------------------------------------------------

const inputClass =
  "w-full rounded-lg border border-brand-hairline bg-white px-3 py-2 text-sm text-brand-ink placeholder:text-brand-ink-faint focus:border-brand-primary focus:outline-none focus:ring-2 focus:ring-brand-primary/20 disabled:bg-brand-canvas-soft";

export function Field({
  label,
  hint,
  error,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-sm font-medium text-brand-ink-secondary">
        {label}
      </label>
      {children}
      {error ? <p className="text-xs text-red-600">{error}</p> : hint ? <p className="text-xs text-brand-ink-muted">{hint}</p> : null}
    </div>
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input(
  { className, ...rest },
  ref,
) {
  return <input ref={ref} className={cx(inputClass, className)} {...rest} />;
});

export function Textarea({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cx(inputClass, "min-h-20", className)} {...rest} />;
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={cx(inputClass, "pr-8", className)} {...rest}>
      {children}
    </select>
  );
}

/** An Input wrapped in a Field, with a generated id. */
export function TextField({
  label,
  hint,
  error,
  ...rest
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; error?: string | null }) {
  const id = useId();
  return (
    <Field label={label} hint={hint} error={error} htmlFor={id}>
      <Input id={id} {...rest} />
    </Field>
  );
}

// ---- layout ---------------------------------------------------------------

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cx("rounded-xl border border-brand-hairline bg-white shadow-soft", className)}>{children}</div>;
}

export function CardHeader({ title, description, actions }: { title: ReactNode; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-brand-hairline px-5 py-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold text-brand-ink">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-brand-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-brand-ink">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-brand-ink-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ---- feedback -------------------------------------------------------------

type Tone = "neutral" | "info" | "success" | "warning" | "danger";

const badgeTones: Record<Tone, string> = {
  neutral: "bg-brand-canvas-soft text-brand-ink-secondary",
  info: "bg-blue-50 text-blue-700",
  success: "bg-green-50 text-green-700",
  warning: "bg-amber-50 text-amber-800",
  danger: "bg-red-50 text-red-700",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", badgeTones[tone], className)}>
      {children}
    </span>
  );
}

const alertTones: Record<Exclude<Tone, "neutral">, { box: string; Icon: typeof Info }> = {
  info: { box: "border-blue-200 bg-blue-50 text-blue-900", Icon: Info },
  success: { box: "border-green-200 bg-green-50 text-green-900", Icon: CheckCircle2 },
  warning: { box: "border-amber-200 bg-amber-50 text-amber-900", Icon: AlertTriangle },
  danger: { box: "border-red-200 bg-red-50 text-red-900", Icon: XCircle },
};

export function Alert({ tone = "info", title, children, className }: { tone?: Exclude<Tone, "neutral">; title?: ReactNode; children?: ReactNode; className?: string }) {
  const { box, Icon } = alertTones[tone];
  return (
    <div className={cx("flex gap-3 rounded-lg border px-4 py-3 text-sm", box, className)} role={tone === "danger" ? "alert" : "status"}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 space-y-1">
        {title && <p className="font-medium">{title}</p>}
        {children && <div className="break-words">{children}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cx("size-5 animate-spin text-brand-ink-faint", className)} />;
}

export function Loading({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-16 text-sm text-brand-ink-muted">
      <Spinner /> {label}
    </div>
  );
}

export function EmptyState({ icon, title, children }: { icon?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center">
      {icon && <div className="mb-3 text-brand-ink-faint">{icon}</div>}
      <p className="font-medium text-brand-ink">{title}</p>
      {children && <div className="mt-1 max-w-md text-sm text-brand-ink-muted">{children}</div>}
    </div>
  );
}

// ---- copy -----------------------------------------------------------------

export async function copyText(text: string, what = "Copied") {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(what);
    return true;
  } catch {
    toast.error("Couldn't copy. Select the text and copy it by hand.");
    return false;
  }
}

export function CopyButton({ value, label, className }: { value: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(value, label ? `${label} copied` : "Copied")) {
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        }
      }}
      className={cx("inline-flex size-7 shrink-0 items-center justify-center rounded-md text-brand-ink-muted hover:bg-brand-canvas-soft hover:text-brand-ink", className)}
      title={label ? `Copy ${label}` : "Copy"}
      aria-label={label ? `Copy ${label}` : "Copy"}
    >
      {done ? <Check className="size-4 text-green-600" /> : <Copy className="size-4" />}
    </button>
  );
}

/** Monospace value with a copy button. */
export function CodeValue({ value, label, className }: { value: string; label?: string; className?: string }) {
  return (
    <span className={cx("inline-flex max-w-full items-center gap-1 rounded-md bg-brand-canvas-soft py-0.5 pl-2 font-mono text-xs text-brand-ink-secondary", className)}>
      <span className="truncate">{value}</span>
      <CopyButton value={value} label={label} />
    </span>
  );
}

// ---- dialogs --------------------------------------------------------------

export function Modal({
  open,
  onClose,
  title,
  children,
  footer,
  dismissable = true,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  /** false: no close button, Escape or backdrop click (e.g. while a secret is shown). */
  dismissable?: boolean;
  size?: "md" | "lg";
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        if (dismissable) onClose();
      }}
      onClick={(e) => {
        if (dismissable && e.target === ref.current) onClose();
      }}
      className={cx(
        "m-auto w-[calc(100%-2rem)] rounded-xl border border-brand-hairline bg-white p-0 shadow-elevated backdrop:bg-black/40",
        size === "lg" ? "max-w-2xl" : "max-w-lg",
      )}
    >
      {open && (
        <div>
          <div className="flex items-start justify-between gap-4 px-5 pt-5">
            <h2 className="text-lg font-semibold text-brand-ink">{title}</h2>
            {dismissable && (
              <button type="button" onClick={onClose} className="rounded-md p-1 text-brand-ink-muted hover:bg-brand-canvas-soft" aria-label="Close">
                <X className="size-5" />
              </button>
            )}
          </div>
          <div className="space-y-4 px-5 py-4 text-sm text-brand-ink-secondary">{children}</div>
          {footer && <div className="flex flex-wrap justify-end gap-2 border-t border-brand-hairline px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  danger,
  loading,
  onConfirm,
  onClose,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      onClose={() => !loading && onClose()}
      title={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Modal>
  );
}

/**
 * Shows a secret (API key, webhook signing secret) once. The merchant must
 * tick "I've copied it" before closing, since it can't be fetched again.
 */
export function SecretDialog({
  secret,
  title,
  message,
  onClose,
}: {
  secret: string | null;
  title: string;
  message: string;
  onClose: () => void;
}) {
  const [saved, setSaved] = useState(false);
  const [shown, setShown] = useState(secret);
  if (secret !== shown) {
    setShown(secret);
    setSaved(false);
  }

  return (
    <Modal
      open={!!secret}
      onClose={onClose}
      dismissable={false}
      title={title}
      footer={
        <Button onClick={onClose} disabled={!saved}>
          Done
        </Button>
      }
    >
      <Alert tone="warning">{message}</Alert>
      <div className="flex items-center gap-2 rounded-lg border border-brand-hairline bg-brand-canvas-soft p-3">
        <code className="min-w-0 flex-1 break-all font-mono text-sm text-brand-ink select-all">{secret}</code>
        <Button size="sm" variant="secondary" onClick={() => secret && copyText(secret)}>
          <Copy className="size-4" /> Copy
        </Button>
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-4 accent-brand-primary" />
        I&apos;ve saved it somewhere safe
      </label>
    </Modal>
  );
}

// ---- tables ---------------------------------------------------------------

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children, className }: { children?: ReactNode; className?: string }) {
  return (
    <th className={cx("border-b border-brand-hairline bg-brand-canvas-soft/60 px-4 py-2.5 text-xs font-medium tracking-wide text-brand-ink-muted uppercase whitespace-nowrap", className)}>
      {children}
    </th>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={cx("border-b border-brand-hairline px-4 py-3 align-top text-brand-ink-secondary", className)}>{children}</td>;
}

export function Pager({ pagination, onPage }: { pagination: PaginationInfo | null; onPage: (page: number) => void }) {
  if (!pagination || pagination.pages <= 1) return null;
  const { page, pages, total } = pagination;
  return (
    <div className="flex items-center justify-between px-4 py-3 text-sm text-brand-ink-muted">
      <span>
        Page {page} of {pages} · {total} in all
      </span>
      <div className="flex gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="secondary" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}
