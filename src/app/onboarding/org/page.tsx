'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createOrgAction } from '@/server/actions/auth';
import { buttonClass, inputClass, Field, FormError } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={`${buttonClass('primary')} w-full`} disabled={pending}>
      {pending ? 'Creating…' : 'Create organization'}
    </button>
  );
}

export default function CreateOrgPage() {
  const [state, formAction] = useFormState(createOrgAction, undefined);
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md rounded-card border border-slate-200 bg-surface p-6 shadow-card">
        <h1 className="text-xl font-semibold">Set up your operation</h1>
        <p className="mb-4 mt-1 text-sm text-ink-muted">
          Your organization is the Operator: the business that rents cars out and receives payouts.
          You can invite your team after this step.
        </p>
        <form action={formAction} className="space-y-4">
          <Field label="Organization name">
            <input
              name="name"
              required
              className={inputClass}
              placeholder="e.g. Westside Auto Rentals"
            />
          </Field>
          <FormError error={state?.error} />
          <SubmitButton />
        </form>
      </div>
    </main>
  );
}
