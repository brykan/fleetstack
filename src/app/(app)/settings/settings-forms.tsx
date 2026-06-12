'use client';

import { useFormState, useFormStatus } from 'react-dom';
import { updateOrgProfileAction, inviteMemberAction } from '@/server/actions/auth';
import { Field, FormError, buttonClass, inputClass } from '@/components/ui';

function SubmitButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={buttonClass('primary')} disabled={pending}>
      {pending ? 'Saving…' : label}
    </button>
  );
}

export function OrgProfileForm({ name, brandColor }: { name: string; brandColor: string }) {
  const [state, formAction] = useFormState(updateOrgProfileAction, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <Field label="Name">
        <input name="name" defaultValue={name} required className={inputClass} />
      </Field>
      <Field label="Brand color" hint="Hex, e.g. #2563eb">
        <input
          name="brandColor"
          defaultValue={brandColor}
          className={inputClass}
          placeholder="#2563eb"
        />
      </Field>
      <FormError error={state?.error} />
      <SubmitButton label="Save profile" />
    </form>
  );
}

export function InviteForm() {
  const [state, formAction] = useFormState(inviteMemberAction, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <Field label="Email">
        <input
          name="email"
          type="email"
          required
          className={inputClass}
          placeholder="teammate@company.com"
        />
      </Field>
      <Field label="Role">
        <select name="role" className={inputClass} defaultValue="member">
          <option value="member">Member — day-to-day operations</option>
          <option value="admin">Admin — fleet manager</option>
        </select>
      </Field>
      <FormError error={state?.error} />
      <SubmitButton label="Send invite" />
    </form>
  );
}
