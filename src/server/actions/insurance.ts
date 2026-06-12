'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { getInsuranceAdapter } from '@/lib/adapters/insurance';

export type FormState = { error?: string } | undefined;

const policySchema = z.object({
  vehicleId: z.string().min(1),
  provider: z.string().min(1).max(80),
  policyNumber: z.string().min(1).max(60),
  coverageStart: z.string().min(1),
  coverageEnd: z.string().min(1),
});

export async function createPolicyAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrg('admin');
  const parsed = policySchema.safeParse({
    vehicleId: formData.get('vehicleId'),
    provider: String(formData.get('provider') ?? '').trim(),
    policyNumber: String(formData.get('policyNumber') ?? '').trim(),
    coverageStart: formData.get('coverageStart'),
    coverageEnd: formData.get('coverageEnd'),
  });
  if (!parsed.success) return { error: 'Fill in all policy fields.' };

  const vehicle = await db.vehicle.findFirst({
    where: { id: parsed.data.vehicleId, orgId: ctx.org.id },
  });
  if (!vehicle) return { error: 'Vehicle not found in your fleet.' };

  const policy = await db.policy.create({
    data: {
      orgId: ctx.org.id,
      vehicleId: vehicle.id,
      provider: parsed.data.provider,
      policyNumber: parsed.data.policyNumber,
      coverageStart: new Date(parsed.data.coverageStart),
      coverageEnd: new Date(parsed.data.coverageEnd),
      status: 'unverified',
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'policy.created',
    subjectType: 'policy',
    subjectId: policy.id,
  });
  revalidatePath('/insurance');
  revalidatePath(`/vehicles/${vehicle.id}`);
  return undefined;
}

/**
 * Verify a policy through the insurance adapter (mock now, Canopy in 2.7).
 * The result feeds the assignment guard via the policy's status.
 */
export async function verifyPolicyAction(policyId: string) {
  const ctx = await requireOrg('member');
  const policy = await db.policy.findFirst({ where: { id: policyId, orgId: ctx.org.id } });
  if (!policy) throw new Error('Policy not found');

  const adapter = getInsuranceAdapter();
  const result = await adapter.verifyPolicy({
    policyNumber: policy.policyNumber,
    provider: policy.provider,
    coverageStart: policy.coverageStart,
    coverageEnd: policy.coverageEnd,
  });

  await db.policy.update({
    where: { id: policy.id },
    data: {
      status: result.status,
      verifiedAt: result.status === 'verified' ? new Date() : null,
      vendorRef: result.vendorRef,
    },
  });
  await db.verificationEvent.create({
    data: {
      orgId: ctx.org.id,
      kind: 'insurance',
      subjectType: 'policy',
      subjectId: policy.id,
      outcome: result.status === 'verified' ? 'passed' : 'failed',
      vendor: adapter.vendor,
      vendorRef: result.vendorRef,
      detail: result.detail,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: `policy.verification.${result.status}`,
    subjectType: 'policy',
    subjectId: policy.id,
  });
  revalidatePath('/insurance');
  revalidatePath(`/vehicles/${policy.vehicleId}`);
}
