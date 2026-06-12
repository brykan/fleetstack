'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createDriverAction } from '@/server/actions/drivers';
import { PageHeader, Field, FormError, buttonClass, inputClass } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass('primary')} disabled={pending}>
      {pending ? 'Adding…' : 'Add driver'}
    </button>
  );
}

export default function NewDriverPage() {
  const [state, formAction] = useFormState(createDriverAction, undefined);
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="Add a driver"
        subtitle="A driver is a renter (paying customer). Identity verification happens after creation."
      />
      <form
        action={formAction}
        className="space-y-4 rounded-card border border-slate-200 bg-surface p-5 shadow-card"
      >
        <Field label="Full name">
          <input name="name" required className={inputClass} />
        </Field>
        <Field label="Email">
          <input name="email" type="email" required className={inputClass} />
        </Field>
        <Field label="Phone">
          <input name="phone" className={inputClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="License #">
            <input name="licenseNumber" className={inputClass} />
          </Field>
          <Field label="State">
            <input name="licenseState" maxLength={2} className={inputClass} placeholder="CA" />
          </Field>
          <Field label="Expiry">
            <input name="licenseExpiry" type="date" className={inputClass} />
          </Field>
        </div>
        <FormError error={state?.error} />
        <SubmitButton />
      </form>
    </div>
  );
}
