'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { signInAction } from '@/server/actions/auth';
import { buttonClass, inputClass, Field, FormError } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass('primary')} w-full`} disabled={pending}>
      {pending ? 'Signing in…' : 'Sign in'}
    </button>
  );
}

const DEMO_USERS = [
  { email: 'avery@westside.demo', label: 'Avery Castillo — owner' },
  { email: 'morgan@westside.demo', label: 'Morgan Lee — fleet manager (admin)' },
  { email: 'riley@westside.demo', label: 'Riley Okafor — member' },
];

export default function SignInPage() {
  const [state, formAction] = useFormState(signInAction, undefined);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-brand-700">FleetStack</h1>
          <p className="mt-1 text-sm text-ink-muted">Fleet rental operations for operators</p>
        </div>
        <div className="rounded-card border border-slate-200 bg-surface p-6 shadow-card">
          <form action={formAction} className="space-y-4">
            <Field label="Email">
              <input
                name="email"
                type="email"
                required
                className={inputClass}
                placeholder="you@company.com"
              />
            </Field>
            <Field label="Name" hint="Only needed the first time you sign in.">
              <input name="name" type="text" className={inputClass} placeholder="Your name" />
            </Field>
            <FormError error={state?.error} />
            <SubmitButton />
          </form>
          <div className="mt-6 border-t border-slate-200 pt-4">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-faint">
              Demo accounts (after seeding)
            </p>
            <ul className="space-y-1 text-xs text-ink-muted">
              {DEMO_USERS.map((u) => (
                <li key={u.email}>
                  <code className="rounded bg-surface-sunken px-1 py-0.5">{u.email}</code> —{' '}
                  {u.label.split('— ')[1]}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-ink-faint">
              Dev auth adapter: email-only sign-in, no password. Swap to Clerk/Auth0 via
              AUTH_ADAPTER in .env.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
