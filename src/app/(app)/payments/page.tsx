import Link from 'next/link';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { formatDate, formatMoney } from '@/lib/format';
import { PageHeader, Card, MetricCard, Table, Td, StatusPill, EmptyState } from '@/components/ui';

function counterpartyLabel(p: { counterpartyType: string; direction: string }) {
  if (p.counterpartyType === 'driver') {
    return p.direction === 'in' ? 'Driver → Platform' : 'Platform → Driver';
  }
  if (p.counterpartyType === 'operator') return 'Platform → Operator';
  return 'Retained by Platform';
}

export default async function PaymentsPage() {
  const ctx = await requireOrg('member');
  const payments = await db.payment.findMany({
    where: { orgId: ctx.org.id },
    orderBy: { createdAt: 'desc' },
    include: { driver: true, rental: true },
  });

  const sum = (filter: (p: (typeof payments)[number]) => boolean) =>
    payments.filter(filter).reduce((acc, p) => acc + p.amountCents, 0);

  const moneyIn = sum(
    (p) => p.direction === 'in' && p.type !== 'platform_fee' && p.status !== 'failed',
  );
  const fees = sum((p) => p.type === 'platform_fee');
  const payouts = sum((p) => p.type === 'operator_payout');
  const backToDrivers = sum((p) => p.type === 'refund' || p.type === 'deposit_release');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        subtitle="The ledger view of the money model: drivers pay in; the operator receives payouts; the only money back to a driver is a refund or deposit release."
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Money in (from drivers)"
          value={formatMoney(moneyIn)}
          hint="Rental charges + deposit holds"
        />
        <MetricCard
          label="Platform fees"
          value={formatMoney(fees)}
          hint="Application fee retained"
        />
        <MetricCard
          label="Operator payouts"
          value={formatMoney(payouts)}
          hint="Settled to your bank"
        />
        <MetricCard
          label="Returned to drivers"
          value={formatMoney(backToDrivers)}
          hint="Refunds + deposit releases only"
        />
      </div>

      <Card title="Ledger">
        <p className="mb-3 text-xs text-ink-faint">
          Recorded through the mock payments adapter. Phase 2 wires Stripe Connect: drivers become
          Stripe customers, the operator becomes a connected account, and every row here reconciles
          to Stripe. The write path already enforces that no payout can target a driver.
        </p>
        {payments.length === 0 ? (
          <EmptyState title="No payments yet" />
        ) : (
          <Table headers={['Type', 'Counterparty', 'Direction', 'Amount', 'Status', 'Date']}>
            {payments.map((p) => (
              <tr key={p.id} className="hover:bg-surface-muted">
                <Td className="capitalize">{p.type.replace(/_/g, ' ')}</Td>
                <Td>
                  {p.driver ? (
                    <Link
                      href={`/drivers/${p.driver.id}`}
                      className="text-brand-600 hover:underline"
                    >
                      {p.driver.name}
                    </Link>
                  ) : p.counterpartyType === 'operator' ? (
                    ctx.org.name
                  ) : (
                    'FleetStack'
                  )}
                  <p className="text-xs text-ink-faint">{counterpartyLabel(p)}</p>
                </Td>
                <Td>
                  <span className={p.direction === 'in' ? 'text-emerald-700' : 'text-ink'}>
                    {p.direction === 'in' ? '+' : '−'}
                  </span>
                </Td>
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
