'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createPolicyAction } from '@/server/actions/insurance';
import { Card, Field, FormError, buttonClass, inputClass } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass('primary')} disabled={pending}>
      {pending ? 'Adding…' : 'Add policy'}
    </button>
  );
}

export function NewPolicyForm({ vehicles }: { vehicles: { id: string; label: string }[] }) {
  const [state, formAction] = useFormState(createPolicyAction, undefined);
  return (
    <Card title="Attach a policy">
      <form action={formAction} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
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
        <Field label="Provider">
          <input
            name="provider"
            required
            className={inputClass}
            placeholder="State Farm Commercial"
          />
        </Field>
        <Field label="Policy number">
          <input name="policyNumber" required className={inputClass} />
        </Field>
        <Field label="Coverage start">
          <input name="coverageStart" type="date" required className={inputClass} />
        </Field>
        <Field label="Coverage end">
          <input name="coverageEnd" type="date" required className={inputClass} />
        </Field>
        <div className="sm:col-span-2 lg:col-span-5">
          <FormError error={state?.error} />
          <SubmitButton />
        </div>
      </form>
    </Card>
  );
}
