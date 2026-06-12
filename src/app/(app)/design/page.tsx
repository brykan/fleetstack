/** Component gallery (Phase 0.7 acceptance): renders every primitive. */
import {
  Card,
  MetricCard,
  PageHeader,
  StatusPill,
  Table,
  Td,
  EmptyState,
  ButtonLink,
  buttonClass,
  Field,
  inputClass,
  FormError,
} from '@/components/ui';
import { WizardShell } from '@/components/wizard';
import { ModalButton } from '@/components/modal';

const STATUSES = [
  'active',
  'rented',
  'onboarding',
  'maintenance',
  'retired',
  'verified',
  'pending',
  'unverified',
  'failed',
  'lapsed',
  'booked',
  'completed',
  'cancelled',
  'open',
  'in_progress',
  'blocked',
  'done',
  'succeeded',
  'held',
];

export default function DesignPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Design system"
        subtitle="Gallery of shared primitives (Phase 0.7)"
        action={<ButtonLink href="/overview">Primary action</ButtonLink>}
      />

      <Card title="Metric cards">
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricCard label="Active vehicles" value="12" hint="of 15 total" />
          <MetricCard label="Utilization" value="78%" hint="last 30 days" />
          <MetricCard label="Revenue" value="$8,420" hint="this month" />
        </div>
      </Card>

      <Card title="Status pills">
        <div className="flex flex-wrap gap-2">
          {STATUSES.map((s) => (
            <StatusPill key={s} status={s} />
          ))}
        </div>
      </Card>

      <Card title="Table">
        <Table headers={['Vehicle', 'Status', 'Rate']}>
          <tr>
            <Td>2013 Ford F-150</Td>
            <Td>
              <StatusPill status="maintenance" />
            </Td>
            <Td>$89/day</Td>
          </tr>
          <tr>
            <Td>2003 Honda Accord</Td>
            <Td>
              <StatusPill status="rented" />
            </Td>
            <Td>$59/day</Td>
          </tr>
        </Table>
      </Card>

      <Card title="Wizard shell">
        <WizardShell steps={['VIN', 'Photos', 'Registration', 'Inspection']} current={1}>
          <p className="text-sm text-ink-muted">Step content renders here.</p>
        </WizardShell>
      </Card>

      <Card title="Form fields, errors, buttons, modal">
        <div className="max-w-sm space-y-4">
          <Field label="Text input" hint="With a hint line.">
            <input className={inputClass} placeholder="Placeholder" />
          </Field>
          <FormError error="This is what a form error looks like." />
          <div className="flex gap-2">
            <button className={buttonClass('primary')}>Primary</button>
            <button className={buttonClass('secondary')}>Secondary</button>
            <button className={buttonClass('danger')}>Danger</button>
            <ModalButton label="Open modal" title="Example modal" variant="secondary">
              <p className="text-sm text-ink-muted">Modal body content.</p>
            </ModalButton>
          </div>
        </div>
      </Card>

      <EmptyState title="Empty state" hint="Shown when a list has no rows." />
    </div>
  );
}
