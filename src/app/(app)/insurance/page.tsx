import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { roleAtLeast } from '@/lib/roles';
import { formatDate } from '@/lib/format';
import { PageHeader, Table, Td, StatusPill, EmptyState, buttonClass } from '@/components/ui';
import { verifyPolicyAction } from '@/server/actions/insurance';
import { NewPolicyForm } from './policy-form';

export default async function InsurancePage() {
  const ctx = await requireOrg('member');
  const [policies, vehicles] = await Promise.all([
    db.policy.findMany({
      where: { orgId: ctx.org.id },
      orderBy: { coverageEnd: 'desc' },
      include: { vehicle: true },
    }),
    db.vehicle.findMany({
      where: { orgId: ctx.org.id, status: { not: 'retired' } },
      orderBy: { make: 'asc' },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Insurance"
        subtitle="Coverage is verified against the carrier (Canopy Connect in Phase 2; mock carrier check today). Verified coverage feeds the assignment guard."
      />

      {roleAtLeast(ctx.role, 'admin') && (
        <NewPolicyForm
          vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.year} ${v.make} ${v.model}` }))}
        />
      )}

      {policies.length === 0 ? (
        <EmptyState
          title="No policies on file"
          hint="Attach a policy to a vehicle to enable rentals."
        />
      ) : (
        <Table headers={['Vehicle', 'Provider', 'Policy #', 'Coverage', 'Status', 'Actions']}>
          {policies.map((p) => (
            <tr key={p.id} className="hover:bg-surface-muted">
              <Td>
                <Link href={`/vehicles/${p.vehicleId}`} className="text-brand-600 hover:underline">
                  {p.vehicle.year} {p.vehicle.make} {p.vehicle.model}
                </Link>
              </Td>
              <Td>{p.provider}</Td>
              <Td className="font-mono text-xs">{p.policyNumber}</Td>
              <Td className="text-xs">
                {formatDate(p.coverageStart)} – {formatDate(p.coverageEnd)}
              </Td>
              <Td>
                <StatusPill status={p.status} />
              </Td>
              <Td>
                <form action={verifyPolicyAction.bind(null, p.id)}>
                  <button type="submit" className={buttonClass('secondary')}>
                    {p.status === 'verified' ? 'Re-verify' : 'Verify with carrier'}
                  </button>
                </form>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
