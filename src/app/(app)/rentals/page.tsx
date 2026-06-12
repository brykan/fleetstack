import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDate, formatMoney } from '@/lib/format';
import {
  PageHeader,
  Table,
  Td,
  StatusPill,
  EmptyState,
  ButtonLink,
  buttonClass,
} from '@/components/ui';
import { completeRentalAction, cancelRentalAction } from '@/server/actions/rentals';

export default async function RentalsPage() {
  const ctx = await requireOrg('member');
  const rentals = await db.rental.findMany({
    where: { orgId: ctx.org.id },
    orderBy: { startsAt: 'desc' },
    include: { driver: true, vehicle: true },
  });

  return (
    <div>
      <PageHeader
        title="Rentals"
        subtitle="A rental links a verified driver to an insured vehicle for a period."
        action={<ButtonLink href="/rentals/new">New rental</ButtonLink>}
      />
      {rentals.length === 0 ? (
        <EmptyState title="No rentals yet" hint="Book a verified driver into an insured vehicle." />
      ) : (
        <Table headers={['Driver', 'Vehicle', 'Dates', 'Status', 'Total', 'Actions']}>
          {rentals.map((r) => (
            <tr key={r.id} className="hover:bg-surface-muted">
              <Td>
                <Link
                  href={`/drivers/${r.driverId}`}
                  className="font-medium text-brand-600 hover:underline"
                >
                  {r.driver.name}
                </Link>
              </Td>
              <Td>
                <Link href={`/vehicles/${r.vehicleId}`} className="text-brand-600 hover:underline">
                  {r.vehicle.year} {r.vehicle.make} {r.vehicle.model}
                </Link>
              </Td>
              <Td className="text-xs">
                {formatDate(r.startsAt)} – {formatDate(r.endsAt)}
              </Td>
              <Td>
                <StatusPill status={r.status} />
              </Td>
              <Td className="tabular-nums">{formatMoney(r.totalCents)}</Td>
              <Td>
                <div className="flex gap-2">
                  {r.status === 'active' && (
                    <form action={completeRentalAction.bind(null, r.id)}>
                      <button type="submit" className={buttonClass('secondary')}>
                        Complete
                      </button>
                    </form>
                  )}
                  {r.status === 'booked' && (
                    <form action={cancelRentalAction.bind(null, r.id)}>
                      <button type="submit" className={buttonClass('secondary')}>
                        Cancel
                      </button>
                    </form>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
