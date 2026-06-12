import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { roleAtLeast } from '@/lib/roles';
import { formatDate, formatMoney } from '@/lib/format';
import { checklistLabel } from '@/lib/checklist';
import {
  PageHeader,
  Card,
  StatusPill,
  Table,
  Td,
  buttonClass,
  Field,
  inputClass,
} from '@/components/ui';
import {
  activateVehicleAction,
  retireVehicleAction,
  updateVehicleAction,
} from '@/server/actions/vehicles';
import { verifyPolicyAction } from '@/server/actions/insurance';

export default async function VehicleDetailPage({ params }: { params: { id: string } }) {
  const ctx = await requireOrg('member');
  const vehicle = await db.vehicle.findFirst({
    where: { id: params.id, orgId: ctx.org.id },
    include: {
      policies: { orderBy: { coverageEnd: 'desc' } },
      inspections: { orderBy: { createdAt: 'desc' }, take: 5 },
      workOrders: { orderBy: { createdAt: 'desc' }, take: 5 },
      rentals: { orderBy: { startsAt: 'desc' }, take: 5, include: { driver: true } },
    },
  });
  if (!vehicle) notFound();

  const photos = JSON.parse(vehicle.photos) as string[];
  const isAdmin = roleAtLeast(ctx.role, 'admin');

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${vehicle.year} ${vehicle.make} ${vehicle.model}`}
        subtitle={`VIN ${vehicle.vin}`}
        action={
          isAdmin ? (
            <div className="flex gap-2">
              {(vehicle.status === 'onboarding' || vehicle.status === 'maintenance') && (
                <form action={activateVehicleAction.bind(null, vehicle.id)}>
                  <button type="submit" className={buttonClass('primary')}>
                    Activate
                  </button>
                </form>
              )}
              {vehicle.status !== 'retired' && (
                <form action={retireVehicleAction.bind(null, vehicle.id)}>
                  <button type="submit" className={buttonClass('danger')}>
                    Retire
                  </button>
                </form>
              )}
            </div>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Status & specs">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Status</dt>
              <dd>
                <StatusPill status={vehicle.status} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Trim</dt>
              <dd>{vehicle.trim ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Color</dt>
              <dd>{vehicle.color ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Plate</dt>
              <dd>{vehicle.licensePlate ?? '—'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Odometer</dt>
              <dd>{vehicle.odometer.toLocaleString()} mi</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Daily rate</dt>
              <dd>{formatMoney(vehicle.dailyRateCents)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Registration</dt>
              <dd>
                {vehicle.registrationDocUrl ? (
                  <a className="text-brand-600 hover:underline" href={vehicle.registrationDocUrl}>
                    View document
                  </a>
                ) : (
                  'Not uploaded'
                )}
              </dd>
            </div>
          </dl>
        </Card>

        <Card title="Photos">
          {photos.length === 0 ? (
            <p className="text-sm text-ink-faint">No photos uploaded.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {photos.map((src) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={src}
                  src={src}
                  alt="Vehicle"
                  className="h-28 w-full rounded-lg object-cover"
                />
              ))}
            </div>
          )}
        </Card>

        <Card title="Insurance">
          {vehicle.policies.length === 0 ? (
            <p className="text-sm text-ink-faint">
              No policy on file.{' '}
              <Link href="/insurance" className="text-brand-600 hover:underline">
                Add one
              </Link>{' '}
              before this vehicle can be rented.
            </p>
          ) : (
            <ul className="space-y-3 text-sm">
              {vehicle.policies.map((p) => (
                <li key={p.id} className="rounded-lg border border-slate-200 p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{p.provider}</span>
                    <StatusPill status={p.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    #{p.policyNumber} · {formatDate(p.coverageStart)} – {formatDate(p.coverageEnd)}
                  </p>
                  {p.status !== 'verified' && (
                    <form action={verifyPolicyAction.bind(null, p.id)} className="mt-2">
                      <button type="submit" className={buttonClass('secondary')}>
                        Verify with carrier
                      </button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {isAdmin && (
        <Card title="Edit details">
          <form
            action={updateVehicleAction.bind(null, vehicle.id)}
            className="grid max-w-2xl gap-4 sm:grid-cols-4"
          >
            <Field label="Color">
              <input name="color" defaultValue={vehicle.color ?? ''} className={inputClass} />
            </Field>
            <Field label="Plate">
              <input
                name="licensePlate"
                defaultValue={vehicle.licensePlate ?? ''}
                className={inputClass}
              />
            </Field>
            <Field label="Odometer (mi)">
              <input
                name="odometer"
                type="number"
                defaultValue={vehicle.odometer}
                className={inputClass}
              />
            </Field>
            <Field label="Daily rate (cents)">
              <input
                name="dailyRateCents"
                type="number"
                defaultValue={vehicle.dailyRateCents}
                className={inputClass}
              />
            </Field>
            <div className="sm:col-span-4">
              <button type="submit" className={buttonClass('secondary')}>
                Save changes
              </button>
            </div>
          </form>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Recent inspections">
          {vehicle.inspections.length === 0 ? (
            <p className="text-sm text-ink-faint">No inspections recorded.</p>
          ) : (
            <ul className="space-y-3 text-sm">
              {vehicle.inspections.map((insp) => {
                const checklist = JSON.parse(insp.checklist) as Record<string, string>;
                const failed = Object.entries(checklist).filter(([, v]) => v === 'fail');
                return (
                  <li key={insp.id} className="rounded-lg border border-slate-200 p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-medium capitalize">{insp.kind} inspection</span>
                      <StatusPill status={insp.passed ? 'done' : 'failed'} />
                    </div>
                    <p className="mt-1 text-xs text-ink-muted">
                      {formatDate(insp.createdAt)} · {insp.inspectedBy ?? 'Unknown'}
                      {failed.length > 0 &&
                        ` · Failed: ${failed.map(([k]) => checklistLabel(k)).join(', ')}`}
                    </p>
                    {insp.notes ? (
                      <p className="mt-1 text-xs text-ink-muted">{insp.notes}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Rental history">
          {vehicle.rentals.length === 0 ? (
            <p className="text-sm text-ink-faint">Never rented.</p>
          ) : (
            <Table headers={['Driver', 'Dates', 'Status', 'Total']}>
              {vehicle.rentals.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link
                      href={`/drivers/${r.driverId}`}
                      className="text-brand-600 hover:underline"
                    >
                      {r.driver.name}
                    </Link>
                  </Td>
                  <Td className="text-xs">
                    {formatDate(r.startsAt)} – {formatDate(r.endsAt)}
                  </Td>
                  <Td>
                    <StatusPill status={r.status} />
                  </Td>
                  <Td className="tabular-nums">{formatMoney(r.totalCents)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </div>
    </div>
  );
}
