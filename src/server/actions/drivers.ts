'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { getIdentityAdapter } from '@/lib/adapters/identity';

export type FormState = { error?: string } | undefined;

const driverSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  licenseNumber: z.string().max(30).optional(),
  licenseState: z.string().max(2).optional(),
  licenseExpiry: z.string().optional(),
});

/** Drivers are RENTERS (paying customers). They never have payout fields. */
export async function createDriverAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const ctx = await requireOrg('member');
  const parsed = driverSchema.safeParse({
    name: String(formData.get('name') ?? '').trim(),
    email: String(formData.get('email') ?? '')
      .toLowerCase()
      .trim(),
    phone: String(formData.get('phone') ?? '').trim() || undefined,
    licenseNumber: String(formData.get('licenseNumber') ?? '').trim() || undefined,
    licenseState:
      String(formData.get('licenseState') ?? '')
        .trim()
        .toUpperCase() || undefined,
    licenseExpiry: String(formData.get('licenseExpiry') ?? '') || undefined,
  });
  if (!parsed.success) return { error: 'Check the driver name and email.' };

  const existing = await db.driver.findUnique({
    where: { orgId_email: { orgId: ctx.org.id, email: parsed.data.email } },
  });
  if (existing) return { error: 'A driver with this email already exists.' };

  const driver = await db.driver.create({
    data: {
      orgId: ctx.org.id,
      name: parsed.data.name,
      email: parsed.data.email,
      phone: parsed.data.phone ?? null,
      licenseNumber: parsed.data.licenseNumber ?? null,
      licenseState: parsed.data.licenseState ?? null,
      licenseExpiry: parsed.data.licenseExpiry ? new Date(parsed.data.licenseExpiry) : null,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'driver.created',
    subjectType: 'driver',
    subjectId: driver.id,
  });
  redirect(`/drivers/${driver.id}`);
}

export async function updateDriverAction(driverId: string, formData: FormData) {
  const ctx = await requireOrg('member');
  const driver = await db.driver.findFirst({ where: { id: driverId, orgId: ctx.org.id } });
  if (!driver) throw new Error('Driver not found');
  const licenseExpiry = String(formData.get('licenseExpiry') ?? '');
  await db.driver.update({
    where: { id: driver.id },
    data: {
      phone: String(formData.get('phone') ?? '').trim() || null,
      licenseNumber: String(formData.get('licenseNumber') ?? '').trim() || null,
      licenseState:
        String(formData.get('licenseState') ?? '')
          .trim()
          .toUpperCase() || null,
      licenseExpiry: licenseExpiry ? new Date(licenseExpiry) : null,
    },
  });
  revalidatePath(`/drivers/${driver.id}`);
}

/**
 * Start identity verification (1.5). Requires recorded consent. Creates a
 * vendor session and a `started` VerificationEvent. We store the vendor
 * reference and consent timestamp only -- never biometric images.
 */
export async function startIdentityVerificationAction(driverId: string, consent: boolean) {
  const ctx = await requireOrg('member');
  if (!consent) throw new Error('Consent is required before starting identity verification');
  const driver = await db.driver.findFirst({ where: { id: driverId, orgId: ctx.org.id } });
  if (!driver) throw new Error('Driver not found');

  const adapter = getIdentityAdapter();
  const session = await adapter.start(driver.id);

  await db.driver.update({
    where: { id: driver.id },
    data: {
      identityStatus: 'pending',
      identityVendorRef: session.vendorRef,
      identityConsentAt: new Date(),
    },
  });
  await db.verificationEvent.create({
    data: {
      orgId: ctx.org.id,
      kind: 'identity',
      subjectType: 'driver',
      subjectId: driver.id,
      driverId: driver.id,
      outcome: 'started',
      vendor: session.vendor,
      vendorRef: session.vendorRef,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'driver.identity.started',
    subjectType: 'driver',
    subjectId: driver.id,
  });
  revalidatePath(`/drivers/${driver.id}`);
  return { vendorRef: session.vendorRef };
}

/**
 * Resolve the verification outcome. With the mock adapter this is called from
 * the in-app capture flow; with a real vendor it is the webhook handler's job.
 */
export async function completeIdentityVerificationAction(
  driverId: string,
  simulate: 'pass' | 'fail',
) {
  const ctx = await requireOrg('member');
  const driver = await db.driver.findFirst({ where: { id: driverId, orgId: ctx.org.id } });
  if (!driver) throw new Error('Driver not found');
  if (!driver.identityVendorRef) throw new Error('No verification session in progress');

  const adapter = getIdentityAdapter();
  const result = await adapter.complete(driver.identityVendorRef, simulate);

  await db.driver.update({
    where: { id: driver.id },
    data: { identityStatus: result.outcome === 'passed' ? 'verified' : 'failed' },
  });
  await db.verificationEvent.create({
    data: {
      orgId: ctx.org.id,
      kind: 'identity',
      subjectType: 'driver',
      subjectId: driver.id,
      driverId: driver.id,
      outcome: result.outcome,
      vendor: adapter.vendor,
      vendorRef: driver.identityVendorRef,
      detail: result.detail,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: `driver.identity.${result.outcome}`,
    subjectType: 'driver',
    subjectId: driver.id,
  });
  revalidatePath(`/drivers/${driver.id}`);
  return { outcome: result.outcome };
}
