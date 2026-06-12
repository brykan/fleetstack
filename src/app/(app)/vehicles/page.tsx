import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { roleAtLeast } from '@/lib/roles';
import { formatMoney } from '@/lib/format';
import { PageHeader, Table, Td, StatusPill, EmptyState, ButtonLink } from '@/components/ui';

const FILTERS = ['all', 'active', 'rented', 'onboarding', 'maintenance', 'retired'] as const;

export default async function VehiclesPage({
  searchParams,
}: {
  searchParams: { status?: string };
}) {
  const ctx = await requireOrg('member');
  const status = FILTERS.includes(searchParams.status as (typeof FILTERS)[number])
    ? searchParams.status
    : 'all';

  const vehicles = await db.vehicle.findMany({
    where: { orgId: ctx.org.id, ...(status !== 'all' ? { status } : {}) },
    orderBy: { createdAt: 'desc' },
    include: { policies: { where: { status: 'verified' } } },
  });

  return (
    <div>
      <PageHeader
        title="Vehicles"
        subtitle={`${vehicles.length} vehicle${vehicles.length === 1 ? '' : 's'}`}
        action={
          roleAtLeast(ctx.role, 'admin') ? (
            <ButtonLink href="/vehicles/new">Add vehicle</ButtonLink>
          ) : undefined
        }
      />
      <div className="mb-4 flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Link
            key={f}
            href={f === 'all' ? '/vehicles' : `/vehicles?status=${f}`}
            className={
              'rounded-full px-3 py-1 text-sm ' +
              (status === f
                ? 'bg-brand-600 text-white'
                : 'border border-slate-300 bg-surface text-ink-muted hover:bg-surface-muted')
            }
          >
            {f}
          </Link>
        ))}
      </div>
      {vehicles.length === 0 ? (
        <EmptyState title="No vehicles match this filter" hint="Add a vehicle to get started." />
      ) : (
        <Table headers={['Vehicle', 'VIN', 'Status', 'Insurance', 'Odometer', 'Daily rate']}>
          {vehicles.map((v) => (
            <tr key={v.id} className="hover:bg-surface-muted">
              <Td>
                <Link
                  href={`/vehicles/${v.id}`}
                  className="font-medium text-brand-600 hover:underline"
                >
                  {v.year} {v.make} {v.model}
                </Link>
              </Td>
              <Td className="font-mono text-xs text-ink-muted">{v.vin}</Td>
              <Td>
                <StatusPill status={v.status} />
              </Td>
              <Td>
                <StatusPill status={v.policies.length > 0 ? 'verified' : 'unverified'} />
              </Td>
              <Td className="tabular-nums">{v.odometer.toLocaleString()} mi</Td>
              <Td className="tabular-nums">{formatMoney(v.dailyRateCents)}/day</Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
