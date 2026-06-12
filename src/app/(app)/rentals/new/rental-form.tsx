'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { createRentalAction } from '@/server/actions/rentals';
import { Field, FormError, buttonClass, inputClass } from '@/components/ui';

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass('primary')} disabled={pending}>
      {pending ? 'Checking eligibility…' : 'Book rental'}
    </button>
  );
}

export function NewRentalForm({
  drivers,
  vehicles,
}: {
  drivers: { id: string; name: string; identityStatus: string }[];
  vehicles: { id: string; label: string; insured: boolean }[];
}) {
  const [state, formAction] = useFormState(createRentalAction, undefined);

  return (
    <form
      action={formAction}
      className="space-y-4 rounded-card border border-slate-200 bg-surface p-5 shadow-card"
    >
      <Field label="Driver">
        <select name="driverId" required className={inputClass} defaultValue="">
          <option value="" disabled>
            Select a driver…
          </option>
          {drivers.map((d) => (
            <option key={d.id} value={d.id}>
              {d.name} ({d.identityStatus})
            </option>
          ))}
        </select>
      </Field>
      <Field label="Vehicle">
        <select name="vehicleId" required className={inputClass} defaultValue="">
          <option value="" disabled>
            Select a vehicle…
          </option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label} {v.insured ? '· insured' : '· no verified insurance'}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Start">
          <input name="startsAt" type="date" required className={inputClass} />
        </Field>
        <Field label="End">
          <input name="endsAt" type="date" required className={inputClass} />
        </Field>
      </div>
      <Field
        label="Security deposit (cents)"
        hint="Authorized as a hold in Phase 2; recorded here."
      >
        <input name="depositCents" type="number" defaultValue={30000} className={inputClass} />
      </Field>

      {state?.error && <FormError error={state.error} />}
      {state?.blocked && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3">
          <p className="mb-1 text-sm font-semibold text-red-800">Booking blocked</p>
          <ul className="list-inside list-disc space-y-1 text-sm text-red-700">
            {state.blocked.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </div>
      )}

      <SubmitButton />
    </form>
  );
}
