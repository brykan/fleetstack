import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDateTime, formatMoney } from '@/lib/format';
import { PageHeader, Card, MetricCard, StatusPill, EmptyState } from '@/components/ui';

export default async function OverviewPage() {
  const ctx = await requireOrg('member');
  const now = new Date();
  const soon = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  const [
    vehicles,
    activeRentals,
    revenueAgg,
    outstandingAgg,
    overdueWorkOrders,
    lapsedPolicies,
    pendingDrivers,
    expiringLicenses,
    recentAudit,
  ] = await Promise.all([
    db.vehicle.findMany({ where: { orgId: ctx.org.id, status: { not: 'retired' } } }),
    db.rental.count({ where: { orgId: ctx.org.id, status: 'active' } }),
    db.payment.aggregate({
      where: { orgId: ctx.org.id, type: 'rental_charge', status: 'succeeded' },
      _sum: { amountCents: true },
    }),
    db.payment.aggregate({
      where: { orgId: ctx.org.id, type: 'deposit_hold', status: 'held' },
      _sum: { amountCents: true },
    }),
    db.workOrder.findMany({
      where: { orgId: ctx.org.id, status: { not: 'done' }, dueAt: { lt: now } },
      include: { vehicle: true },
    }),
    db.policy.findMany({
      where: { orgId: ctx.org.id, OR: [{ status: 'lapsed' }, { coverageEnd: { lt: now } }] },
      include: { vehicle: true },
    }),
    db.driver.findMany({
      where: { orgId: ctx.org.id, identityStatus: { in: ['pending', 'unverified', 'failed'] } },
    }),
    db.driver.findMany({
      where: { orgId: ctx.org.id, licenseExpiry: { gte: now, lte: soon } },
    }),
    db.auditLog.findMany({
      where: { orgId: ctx.org.id },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
  ]);

  const rentableCount = vehicles.filter(
    (v) => v.status === 'active' || v.status === 'rented',
  ).length;
  const utilization = rentableCount > 0 ? Math.round((activeRentals / rentableCount) * 100) : 0;

  const attention: { label: string; href: string; severity: 'red' | 'amber' }[] = [
    ...lapsedPolicies.map((p) => ({
      label: `Insurance lapsed: ${p.vehicle.year} ${p.vehicle.make} ${p.vehicle.model} (${p.provider})`,
      href: `/vehicles/${p.vehicleId}`,
      severity: 'red' as const,
    })),
    ...overdueWorkOrders.map((w) => ({
      label: `Overdue service: ${w.title} — ${w.vehicle.year} ${w.vehicle.make} ${w.vehicle.model}`,
      href: '/maintenance',
      severity: 'red' as const,
    })),
    ...pendingDrivers.map((d) => ({
      label: `Identity ${d.identityStatus}: ${d.name}`,
      href: `/drivers/${d.id}`,
      severity: 'amber' as const,
    })),
    ...expiringLicenses.map((d) => ({
      label: `License expires soon: ${d.name}`,
      href: `/drivers/${d.id}`,
      severity: 'amber' as const,
    })),
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Overview" subtitle={`${ctx.org.name} at a glance`} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Fleet"
          value={String(vehicles.length)}
          hint={`${rentableCount} rentable, ${vehicles.filter((v) => v.status === 'maintenance').length} in maintenance`}
        />
        <MetricCard
          label="Utilization"
          value={`${utilization}%`}
          hint={`${activeRentals} active rental${activeRentals === 1 ? '' : 's'}`}
        />
        <MetricCard
          label="Revenue collected"
          value={formatMoney(revenueAgg._sum.amountCents ?? 0)}
          hint="Rental charges, all time"
        />
        <MetricCard
          label="Deposits held"
          value={formatMoney(outstandingAgg._sum.amountCents ?? 0)}
          hint="Outstanding holds"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card title={`Needs attention (${attention.length})`}>
          {attention.length === 0 ? (
            <EmptyState
              title="All clear"
              hint="No lapsed coverage, overdue service, or pending identity checks."
            />
          ) : (
            <ul className="space-y-2">
              {attention.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className={
                      'block rounded-lg border px-3 py-2 text-sm hover:bg-surface-muted ' +
                      (item.severity === 'red'
                        ? 'border-red-200 text-red-800'
                        : 'border-amber-200 text-amber-800')
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent activity">
          {recentAudit.length === 0 ? (
            <p className="text-sm text-ink-faint">No activity recorded yet.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {recentAudit.map((entry) => (
                <li
                  key={entry.id}
                  className="flex items-center justify-between gap-3 border-b border-slate-100 pb-2 last:border-0"
                >
                  <span className="font-mono text-xs text-ink-muted">{entry.action}</span>
                  <span className="shrink-0 text-xs text-ink-faint">
                    {formatDateTime(entry.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Fleet status">
        <div className="flex flex-wrap gap-3">
          {vehicles.map((v) => (
            <Link
              key={v.id}
              href={`/vehicles/${v.id}`}
              className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm hover:bg-surface-muted"
            >
              <span>
                {v.year} {v.make} {v.model}
              </span>
              <StatusPill status={v.status} />
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
