'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createWorkOrderAction } from '@/server/actions/maintenance';
import { Card, Field, FormError, buttonClass, inputClass } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass('primary')} disabled={pending}>
      {pending ? 'Creating…' : 'Create work order'}
    </button>
  );
}

export function NewWorkOrderForm({ vehicles }: { vehicles: { id: string; label: string }[] }) {
  const [state, formAction] = useFormState(createWorkOrderAction, undefined);
  return (
    <Card title="New work order">
      <form action={formAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Vehicle">
          <select name="vehicleId" required className={inputClass} defaultValue="">
            <option value="" disabled>
              Select…
            </option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Title">
          <input name="title" required className={inputClass} placeholder="Replace brake pads" />
        </Field>
        <Field label="Due date">
          <input name="dueAt" type="date" className={inputClass} />
        </Field>
        <Field label="Estimated cost (cents)">
          <input name="costCents" type="number" defaultValue={0} className={inputClass} />
        </Field>
        <div className="sm:col-span-2 lg:col-span-4">
          <FormError error={state?.error} />
          <SubmitButton />
        </div>
      </form>
    </Card>
  );
}
