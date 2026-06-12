import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { NewRentalForm } from './rental-form';

export default async function NewRentalPage() {
  const ctx = await requireOrg('member');
  const [drivers, vehicles] = await Promise.all([
    db.driver.findMany({ where: { orgId: ctx.org.id }, orderBy: { name: 'asc' } }),
    db.vehicle.findMany({
      where: { orgId: ctx.org.id, status: { in: ['active', 'rented'] } },
      orderBy: { make: 'asc' },
      include: { policies: { where: { status: 'verified' } } },
    }),
  ]);

  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="New rental"
        subtitle="Booking is blocked unless the driver's identity is verified AND the vehicle's insurance is verified for the period."
      />
      <NewRentalForm
        drivers={drivers.map((d) => ({
          id: d.id,
          name: d.name,
          identityStatus: d.identityStatus,
        }))}
        vehicles={vehicles.map((v) => ({
          id: v.id,
          label: `${v.year} ${v.make} ${v.model}`,
          insured: v.policies.length > 0,
        }))}
      />
    </div>
  );
}
