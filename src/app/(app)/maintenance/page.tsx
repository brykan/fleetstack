import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDate, formatMoney } from '@/lib/format';
import { PageHeader, Table, Td, StatusPill, EmptyState } from '@/components/ui';
import { updateWorkOrderStatusAction } from '@/server/actions/maintenance';
import { NewWorkOrderForm } from './work-order-form';
import { buttonClass } from '@/components/ui';

const NEXT_STATUS: Record<string, { label: string; to: string } | undefined> = {
  open: { label: 'Start', to: 'in_progress' },
  in_progress: { label: 'Mark done', to: 'done' },
  blocked: { label: 'Unblock', to: 'in_progress' },
};

export default async function MaintenancePage() {
  const ctx = await requireOrg('member');
  const [workOrders, vehicles] = await Promise.all([
    db.workOrder.findMany({
      where: { orgId: ctx.org.id },
      orderBy: [{ status: 'asc' }, { dueAt: 'asc' }],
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
        title="Maintenance"
        subtitle="Work orders and service history across the fleet."
      />

      <NewWorkOrderForm
        vehicles={vehicles.map((v) => ({ id: v.id, label: `${v.year} ${v.make} ${v.model}` }))}
      />

      {workOrders.length === 0 ? (
        <EmptyState title="No work orders" hint="Create one to track service." />
      ) : (
        <Table headers={['Title', 'Vehicle', 'Status', 'Due', 'Cost', 'Actions']}>
          {workOrders.map((w) => {
            const overdue = w.dueAt && w.status !== 'done' && w.dueAt < new Date();
            const next = NEXT_STATUS[w.status];
            return (
              <tr key={w.id} className="hover:bg-surface-muted">
                <Td>
                  <span className="font-medium">{w.title}</span>
                  {w.description ? <p className="text-xs text-ink-faint">{w.description}</p> : null}
                </Td>
                <Td>
                  <Link
                    href={`/vehicles/${w.vehicleId}`}
                    className="text-brand-600 hover:underline"
                  >
                    {w.vehicle.year} {w.vehicle.make} {w.vehicle.model}
                  </Link>
                </Td>
                <Td>
                  <StatusPill status={w.status} />
                </Td>
                <Td className={overdue ? 'font-medium text-red-600' : ''}>
                  {formatDate(w.dueAt)}
                  {overdue ? ' (overdue)' : ''}
                </Td>
                <Td className="tabular-nums">{w.costCents > 0 ? formatMoney(w.costCents) : '—'}</Td>
                <Td>
                  {next ? (
                    <form action={updateWorkOrderStatusAction.bind(null, w.id, next.to)}>
                      <button type="submit" className={buttonClass('secondary')}>
                        {next.label}
                      </button>
                    </form>
                  ) : null}
                </Td>
              </tr>
            );
          })}
        </Table>
      )}
    </div>
  );
}
