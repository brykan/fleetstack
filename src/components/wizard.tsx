'use client';

/**
 * Multi-step wizard shell (Phase 0.7) used by vehicle onboarding and reusable
 * for driver onboarding later. Controlled: the parent owns the step state so
 * it can gate progression on validation.
 */
import type { ReactNode } from 'react';

export function WizardShell({
  steps,
  current,
  children,
}: {
  steps: string[];
  current: number;
  children: ReactNode;
}) {
  return (
    <div className="rounded-card border border-slate-200 bg-surface shadow-card">
      <ol className="flex flex-wrap gap-2 border-b border-slate-200 px-5 py-4">
        {steps.map((step, i) => {
          const state = i < current ? 'done' : i === current ? 'current' : 'todo';
          return (
            <li key={step} className="flex items-center gap-2 text-sm">
              <span
                className={
                  'flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ' +
                  (state === 'done'
                    ? 'bg-emerald-600 text-white'
                    : state === 'current'
                      ? 'bg-brand-600 text-white'
                      : 'bg-slate-200 text-slate-500')
                }
              >
                {state === 'done' ? '✓' : i + 1}
              </span>
              <span className={state === 'current' ? 'font-medium text-ink' : 'text-ink-faint'}>
                {step}
              </span>
              {i < steps.length - 1 ? <span className="mx-1 text-slate-300">→</span> : null}
            </li>
          );
        })}
      </ol>
      <div className="p-5">{children}</div>
    </div>
  );
}
