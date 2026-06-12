import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDateTime } from '@/lib/format';
import { PageHeader, Card, Table, Td, StatusPill } from '@/components/ui';
import { OrgProfileForm, InviteForm } from './settings-forms';

export default async function SettingsPage() {
  const ctx = await requireOrg('admin');
  const [org, memberships, invites, audit] = await Promise.all([
    db.organization.findUnique({ where: { id: ctx.org.id } }),
    db.membership.findMany({ where: { orgId: ctx.org.id }, include: { user: true } }),
    db.invite.findMany({ where: { orgId: ctx.org.id }, orderBy: { createdAt: 'desc' } }),
    db.auditLog.findMany({
      where: { orgId: ctx.org.id },
      orderBy: { createdAt: 'desc' },
      take: 25,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Organization profile, team, and audit trail." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Organization profile">
          <OrgProfileForm name={org?.name ?? ''} brandColor={org?.brandColor ?? ''} />
        </Card>

        <Card title="Invite a teammate">
          <InviteForm />
          {invites.length > 0 && (
            <ul className="mt-4 space-y-1 text-sm text-ink-muted">
              {invites.map((i) => (
                <li key={i.id}>
                  {i.email} — {i.role} · {i.status}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Team">
        <Table headers={['Name', 'Email', 'Role']}>
          {memberships.map((m) => (
            <tr key={m.id}>
              <Td className="font-medium">{m.user.name}</Td>
              <Td className="text-ink-muted">{m.user.email}</Td>
              <Td>
                <StatusPill
                  status={
                    m.role === 'owner' ? 'verified' : m.role === 'admin' ? 'booked' : 'unverified'
                  }
                />{' '}
                <span className="text-xs text-ink-muted">{m.role}</span>
              </Td>
            </tr>
          ))}
        </Table>
      </Card>

      <Card title="Audit log (append-only)">
        <Table headers={['Action', 'Subject', 'When']}>
          {audit.map((entry) => (
            <tr key={entry.id}>
              <Td className="font-mono text-xs">{entry.action}</Td>
              <Td className="text-xs text-ink-muted">
                {entry.subjectType ? `${entry.subjectType} ${entry.subjectId ?? ''}` : '—'}
              </Td>
              <Td className="text-xs">{formatDateTime(entry.createdAt)}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
