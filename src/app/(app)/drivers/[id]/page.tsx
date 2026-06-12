import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDate, formatDateTime, formatMoney } from '@/lib/format';
import {
  PageHeader,
  Card,
  StatusPill,
  Table,
  Td,
  ButtonLink,
  Field,
  inputClass,
  buttonClass,
} from '@/components/ui';
import { updateDriverAction } from '@/server/actions/drivers';

export default async function DriverDetailPage({ params }: { params: { id: string } }) {
  const ctx = await requireOrg('member');
  const driver = await db.driver.findFirst({
    where: { id: params.id, orgId: ctx.org.id },
    include: {
      rentals: { orderBy: { startsAt: 'desc' }, include: { vehicle: true } },
      verificationEvents: { orderBy: { createdAt: 'desc' }, take: 10 },
      payments: { orderBy: { createdAt: 'desc' }, take: 10 },
    },
  });
  if (!driver) notFound();

  const activeRental = driver.rentals.find((r) => r.status === 'active');

  return (
    <div className="space-y-6">
      <PageHeader
        title={driver.name}
        subtitle="Driver (renter) — a paying customer, not a staff member."
        action={
          driver.identityStatus !== 'verified' ? (
            <ButtonLink href={`/drivers/${driver.id}/verify`}>Verify identity</ButtonLink>
          ) : undefined
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card title="Identity">
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-muted">Status</dt>
              <dd>
                <StatusPill status={driver.identityStatus} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Consent recorded</dt>
              <dd>{driver.identityConsentAt ? formatDateTime(driver.identityConsentAt) : 'No'}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-muted">Vendor reference</dt>
              <dd className="font-mono text-xs">{driver.identityVendorRef ?? '—'}</dd>
            </div>
          </dl>
          <p className="mt-3 text-xs text-ink-faint">
            Only the verification outcome and a vendor reference are stored. Raw biometric images
            never touch this system.
          </p>
        </Card>

        <Card title="Contact & license">
          <form action={updateDriverAction.bind(null, driver.id)} className="space-y-3 text-sm">
            <p className="text-ink-muted">{driver.email}</p>
            <Field label="Phone">
              <input name="phone" defaultValue={driver.phone ?? ''} className={inputClass} />
            </Field>
            <div className="grid grid-cols-3 gap-2">
              <Field label="License #">
                <input
                  name="licenseNumber"
                  defaultValue={driver.licenseNumber ?? ''}
                  className={inputClass}
                />
              </Field>
              <Field label="State">
                <input
                  name="licenseState"
                  defaultValue={driver.licenseState ?? ''}
                  maxLength={2}
                  className={inputClass}
                />
              </Field>
              <Field label="Expiry">
                <input
                  name="licenseExpiry"
                  type="date"
                  defaultValue={
                    driver.licenseExpiry ? driver.licenseExpiry.toISOString().slice(0, 10) : ''
                  }
                  className={inputClass}
                />
              </Field>
            </div>
            <button type="submit" className={buttonClass('secondary')}>
              Save
            </button>
          </form>
        </Card>

        <Card title="Current rental">
          {activeRental ? (
            <div className="text-sm">
              <Link
                href={`/vehicles/${activeRental.vehicleId}`}
                className="font-medium text-brand-600 hover:underline"
              >
                {activeRental.vehicle.year} {activeRental.vehicle.make} {activeRental.vehicle.model}
              </Link>
              <p className="mt-1 text-ink-muted">
                {formatDate(activeRental.startsAt)} – {formatDate(activeRental.endsAt)}
              </p>
              <p className="mt-1 text-ink-muted">Total {formatMoney(activeRental.totalCents)}</p>
            </div>
          ) : (
            <p className="text-sm text-ink-faint">No active rental.</p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Rental history">
          {driver.rentals.length === 0 ? (
            <p className="text-sm text-ink-faint">No rentals yet.</p>
          ) : (
            <Table headers={['Vehicle', 'Dates', 'Status', 'Total']}>
              {driver.rentals.map((r) => (
                <tr key={r.id}>
                  <Td>
                    <Link
                      href={`/vehicles/${r.vehicleId}`}
                      className="text-brand-600 hover:underline"
                    >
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
                </tr>
              ))}
            </Table>
          )}
        </Card>

        <Card title="Verification trail">
          {driver.verificationEvents.length === 0 ? (
            <p className="text-sm text-ink-faint">No verification events.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {driver.verificationEvents.map((e) => (
                <li
                  key={e.id}
                  className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 p-3"
                >
                  <div>
                    <p className="font-medium capitalize">
                      {e.kind} — {e.outcome}
                    </p>
                    <p className="text-xs text-ink-muted">
                      {formatDateTime(e.createdAt)} · vendor: {e.vendor}
                    </p>
                    {e.detail ? <p className="mt-1 text-xs text-ink-faint">{e.detail}</p> : null}
                  </div>
                  <StatusPill
                    status={
                      e.outcome === 'passed'
                        ? 'verified'
                        : e.outcome === 'failed'
                          ? 'failed'
                          : 'pending'
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Money to/from this driver">
        <p className="mb-3 text-xs text-ink-faint">
          Drivers pay in (charges, deposits). The only money out to a driver is a refund or a
          deposit release. Drivers never receive payouts.
        </p>
        {driver.payments.length === 0 ? (
          <p className="text-sm text-ink-faint">No payments yet.</p>
        ) : (
          <Table headers={['Type', 'Direction', 'Amount', 'Status', 'Date']}>
            {driver.payments.map((p) => (
              <tr key={p.id}>
                <Td className="capitalize">{p.type.replace(/_/g, ' ')}</Td>
                <Td>{p.direction === 'in' ? 'Driver → Platform' : 'Platform → Driver'}</Td>
                <Td className="tabular-nums">{formatMoney(p.amountCents)}</Td>
                <Td>
                  <StatusPill status={p.status} />
                </Td>
                <Td className="text-xs">{formatDate(p.createdAt)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
