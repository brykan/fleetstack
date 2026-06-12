/**
 * Design system primitives (Phase 0.7). Server-component friendly; see
 * /design for the gallery. Tokens live in tailwind.config.ts.
 */
import Link from 'next/link';
import type { ReactNode } from 'react';

export function PageHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle ? <p className="mt-1 text-sm text-ink-muted">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Card({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-card border border-slate-200 bg-surface p-5 shadow-card ${className}`}>
      {title ? <h2 className="mb-3 text-sm font-semibold text-ink-muted">{title}</h2> : null}
      {children}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-card border border-slate-200 bg-surface p-5 shadow-card">
      <p className="text-xs font-medium uppercase tracking-wide text-ink-faint">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </div>
  );
}

const PILL_STYLES: Record<string, string> = {
  // vehicle
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rented: 'bg-blue-50 text-blue-700 ring-blue-200',
  onboarding: 'bg-amber-50 text-amber-700 ring-amber-200',
  maintenance: 'bg-orange-50 text-orange-700 ring-orange-200',
  retired: 'bg-slate-100 text-slate-500 ring-slate-200',
  // identity
  verified: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  pending: 'bg-amber-50 text-amber-700 ring-amber-200',
  unverified: 'bg-slate-100 text-slate-600 ring-slate-200',
  failed: 'bg-red-50 text-red-700 ring-red-200',
  // policy
  lapsed: 'bg-red-50 text-red-700 ring-red-200',
  // rental
  booked: 'bg-blue-50 text-blue-700 ring-blue-200',
  completed: 'bg-slate-100 text-slate-600 ring-slate-200',
  cancelled: 'bg-slate-100 text-slate-500 ring-slate-200',
  // work order
  open: 'bg-amber-50 text-amber-700 ring-amber-200',
  in_progress: 'bg-blue-50 text-blue-700 ring-blue-200',
  blocked: 'bg-red-50 text-red-700 ring-red-200',
  done: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  // payments
  succeeded: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  held: 'bg-amber-50 text-amber-700 ring-amber-200',
  released: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function StatusPill({ status }: { status: string }) {
  const style = PILL_STYLES[status] ?? 'bg-slate-100 text-slate-600 ring-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${style}`}
    >
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <div className="overflow-x-auto rounded-card border border-slate-200 bg-surface shadow-card">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-surface-muted">
          <tr>
            {headers.map((h) => (
              <th
                key={h}
                className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-ink-faint"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>;
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="rounded-card border border-dashed border-slate-300 bg-surface p-10 text-center">
      <p className="text-sm font-medium text-ink-muted">{title}</p>
      {hint ? <p className="mt-1 text-xs text-ink-faint">{hint}</p> : null}
    </div>
  );
}

export function ButtonLink({
  href,
  children,
  variant = 'primary',
}: {
  href: string;
  children: ReactNode;
  variant?: 'primary' | 'secondary';
}) {
  return (
    <Link href={href} className={buttonClass(variant)}>
      {children}
    </Link>
  );
}

export function buttonClass(variant: 'primary' | 'secondary' | 'danger' = 'primary'): string {
  const base =
    'inline-flex items-center justify-center rounded-lg px-3.5 py-2 text-sm font-medium transition-colors disabled:opacity-50';
  if (variant === 'primary') return `${base} bg-brand-600 text-white hover:bg-brand-700`;
  if (variant === 'danger') return `${base} bg-red-600 text-white hover:bg-red-700`;
  return `${base} border border-slate-300 bg-surface text-ink hover:bg-surface-muted`;
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label className="block text-sm">
      <span className="mb-1 block font-medium text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-ink-faint">{hint}</span> : null}
    </label>
  );
}

export const inputClass =
  'w-full rounded-lg border border-slate-300 bg-surface px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500';

export function FormError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
      {error}
    </p>
  );
}
