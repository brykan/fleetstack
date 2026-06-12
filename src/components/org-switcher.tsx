'use client';

import { switchOrgAction } from '@/server/actions/auth';

export function OrgSwitcher({
  orgs,
  activeOrgId,
}: {
  orgs: { id: string; name: string; role: string }[];
  activeOrgId: string;
}) {
  if (orgs.length <= 1) {
    return <span className="text-sm font-medium">{orgs[0]?.name ?? ''}</span>;
  }
  return (
    <select
      className="rounded-lg border border-slate-300 bg-surface px-2 py-1.5 text-sm font-medium"
      defaultValue={activeOrgId}
      onChange={(e) => {
        void switchOrgAction(e.target.value);
      }}
      aria-label="Switch organization"
    >
      {orgs.map((org) => (
        <option key={org.id} value={org.id}>
          {org.name}
        </option>
      ))}
    </select>
  );
}
