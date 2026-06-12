import { notFound } from 'next/navigation';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { PageHeader } from '@/components/ui';
import { IdentityVerificationFlow } from './verification-flow';

export default async function VerifyDriverPage({ params }: { params: { id: string } }) {
  const ctx = await requireOrg('member');
  const driver = await db.driver.findFirst({ where: { id: params.id, orgId: ctx.org.id } });
  if (!driver) notFound();

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        title={`Verify ${driver.name}`}
        subtitle="License capture plus a live camera selfie. File upload is disabled for the selfie step."
      />
      <IdentityVerificationFlow driverId={driver.id} driverName={driver.name} />
    </div>
  );
}
