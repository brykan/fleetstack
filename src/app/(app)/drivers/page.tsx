import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { PageHeader, Table, Td, StatusPill, EmptyState, ButtonLink } from '@/components/ui';

export default async function DriversPage() {
  const ctx = await requireOrg('member');
  const drivers = await db.driver.findMany({
    where: { orgId: ctx.org.id },
    orderBy: { createdAt: 'desc' },
    include: {
      rentals: { where: { status: 'active' }, include: { vehicle: true } },
    },
  });

  return (
    <div>
      <PageHeader
        title="Drivers"
        subtitle="Drivers are renters: the paying customers who book and drive your cars. They are not staff and never receive payouts."
        action={<ButtonLink href="/drivers/new">Add driver</ButtonLink>}
      />
      {drivers.length === 0 ? (
        <EmptyState title="No drivers yet" hint="Add a driver to start booking rentals." />
      ) : (
        <Table headers={['Name', 'Contact', 'Identity', 'License expiry', 'Current rental']}>
          {drivers.map((d) => (
            <tr key={d.id} className="hover:bg-surface-muted">
              <Td>
                <Link
                  href={`/drivers/${d.id}`}
                  className="font-medium text-brand-600 hover:underline"
                >
                  {d.name}
                </Link>
              </Td>
              <Td className="text-ink-muted">{d.email}</Td>
              <Td>
                <StatusPill status={d.identityStatus} />
              </Td>
              <Td>{formatDate(d.licenseExpiry)}</Td>
              <Td>
                {d.rentals[0] ? (
                  <Link
                    href={`/vehicles/${d.rentals[0].vehicleId}`}
                    className="text-brand-600 hover:underline"
                  >
                    {d.rentals[0].vehicle.year} {d.rentals[0].vehicle.make}{' '}
                    {d.rentals[0].vehicle.model}
                  </Link>
                ) : (
                  <span className="text-ink-faint">—</span>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
