'use client';

import { useState, type ReactNode } from 'react';
import { buttonClass } from '@/components/ui';

/** Lightweight modal (Phase 0.7): a trigger button that opens an overlay. */
export function ModalButton({
  label,
  title,
  variant = 'primary',
  children,
}: {
  label: string;
  title: string;
  variant?: 'primary' | 'secondary';
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={buttonClass(variant)} onClick={() => setOpen(true)}>
        {label}
      </button>
      {open ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-card border border-slate-200 bg-surface p-6 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold">{title}</h2>
              <button
                type="button"
                className="text-ink-faint hover:text-ink"
                onClick={() => setOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            {children}
          </div>
        </div>
      ) : null}
    </>
  );
}
