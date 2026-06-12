'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { decodeVin, validateVin, type DecodedVin } from '@/lib/vin';
import { saveUpload } from '@/lib/storage';

export type VinDecodeState =
  | { status: 'idle' }
  | { status: 'error'; error: string }
  | { status: 'decoded'; decoded: DecodedVin };

/** Step 1 of the onboarding wizard: validate the check digit, then decode. */
export async function decodeVinAction(vin: string): Promise<VinDecodeState> {
  await requireOrg('admin');
  const validation = validateVin(vin);
  if (!validation.valid) return { status: 'error', error: validation.error ?? 'Invalid VIN' };
  const decoded = await decodeVin(vin);
  return { status: 'decoded', decoded };
}

const wizardSchema = z.object({
  vin: z.string().length(17),
  make: z.string().min(1),
  model: z.string(),
  year: z.coerce.number().int().min(1980).max(2030),
  trim: z.string().optional(),
  color: z.string().optional(),
  licensePlate: z.string().optional(),
  odometer: z.coerce.number().int().min(0),
  dailyRateCents: z.coerce.number().int().min(0),
  checklist: z.string(), // JSON of safety checklist
  checklistPassed: z.coerce.boolean(),
});

export type WizardResult = { ok: true; vehicleId: string } | { ok: false; error: string };

/**
 * Final submit of the 4-step vehicle onboarding wizard (1.3): VIN decode,
 * photos, registration doc, safety checklist. New vehicles start `onboarding`.
 */
export async function createVehicleFromWizard(formData: FormData): Promise<WizardResult> {
  const ctx = await requireOrg('admin');

  const parsed = wizardSchema.safeParse({
    vin: String(formData.get('vin') ?? '')
      .toUpperCase()
      .trim(),
    make: formData.get('make'),
    model: formData.get('model') ?? '',
    year: formData.get('year'),
    trim: formData.get('trim') ?? undefined,
    color: formData.get('color') ?? undefined,
    licensePlate: formData.get('licensePlate') ?? undefined,
    odometer: formData.get('odometer') ?? 0,
    dailyRateCents: formData.get('dailyRateCents') ?? 0,
    checklist: formData.get('checklist') ?? '{}',
    checklistPassed: formData.get('checklistPassed') ?? false,
  });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.errors[0]?.message ?? 'Invalid vehicle data' };
  }
  const vinCheck = validateVin(parsed.data.vin);
  if (!vinCheck.valid) return { ok: false, error: vinCheck.error ?? 'Invalid VIN' };

  const duplicate = await db.vehicle.findUnique({
    where: { orgId_vin: { orgId: ctx.org.id, vin: parsed.data.vin } },
  });
  if (duplicate)
    return { ok: false, error: 'A vehicle with this VIN already exists in your fleet.' };

  const photoUrls: string[] = [];
  for (const entry of formData.getAll('photos')) {
    if (entry instanceof File && entry.size > 0) {
      photoUrls.push(await saveUpload(entry, ctx.org.id));
    }
  }
  let registrationDocUrl: string | null = null;
  const registration = formData.get('registration');
  if (registration instanceof File && registration.size > 0) {
    registrationDocUrl = await saveUpload(registration, ctx.org.id);
  }

  const vehicle = await db.vehicle.create({
    data: {
      orgId: ctx.org.id,
      vin: parsed.data.vin,
      make: parsed.data.make,
      model: parsed.data.model,
      year: parsed.data.year,
      trim: parsed.data.trim || null,
      color: parsed.data.color || null,
      licensePlate: parsed.data.licensePlate || null,
      odometer: parsed.data.odometer,
      dailyRateCents: parsed.data.dailyRateCents,
      status: 'onboarding',
      photos: JSON.stringify(photoUrls),
      registrationDocUrl,
    },
  });
  await db.inspection.create({
    data: {
      orgId: ctx.org.id,
      vehicleId: vehicle.id,
      kind: 'safety',
      checklist: parsed.data.checklist,
      passed: parsed.data.checklistPassed,
      inspectedBy: ctx.user.name,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'vehicle.onboarded',
    subjectType: 'vehicle',
    subjectId: vehicle.id,
    detail: { vin: vehicle.vin },
  });
  revalidatePath('/vehicles');
  return { ok: true, vehicleId: vehicle.id };
}

/** Move an onboarding vehicle into active service. Admin+. */
export async function activateVehicleAction(vehicleId: string) {
  const ctx = await requireOrg('admin');
  const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, orgId: ctx.org.id } });
  if (!vehicle) throw new Error('Vehicle not found');
  if (vehicle.status !== 'onboarding' && vehicle.status !== 'maintenance') {
    throw new Error('Only onboarding or maintenance vehicles can be activated');
  }
  await db.vehicle.update({ where: { id: vehicle.id }, data: { status: 'active' } });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'vehicle.activated',
    subjectType: 'vehicle',
    subjectId: vehicle.id,
  });
  revalidatePath(`/vehicles/${vehicle.id}`);
  revalidatePath('/vehicles');
}

export async function retireVehicleAction(vehicleId: string) {
  const ctx = await requireOrg('admin');
  const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, orgId: ctx.org.id } });
  if (!vehicle) throw new Error('Vehicle not found');
  await db.vehicle.update({ where: { id: vehicle.id }, data: { status: 'retired' } });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'vehicle.retired',
    subjectType: 'vehicle',
    subjectId: vehicle.id,
  });
  revalidatePath('/vehicles');
  redirect('/vehicles');
}

const editSchema = z.object({
  color: z.string().optional(),
  licensePlate: z.string().optional(),
  odometer: z.coerce.number().int().min(0),
  dailyRateCents: z.coerce.number().int().min(0),
});

export async function updateVehicleAction(vehicleId: string, formData: FormData) {
  const ctx = await requireOrg('admin');
  const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, orgId: ctx.org.id } });
  if (!vehicle) throw new Error('Vehicle not found');
  const parsed = editSchema.parse({
    color: formData.get('color') ?? undefined,
    licensePlate: formData.get('licensePlate') ?? undefined,
    odometer: formData.get('odometer') ?? 0,
    dailyRateCents: formData.get('dailyRateCents') ?? 0,
  });
  await db.vehicle.update({
    where: { id: vehicle.id },
    data: {
      color: parsed.color || null,
      licensePlate: parsed.licensePlate || null,
      odometer: parsed.odometer,
      dailyRateCents: parsed.dailyRateCents,
    },
  });
  revalidatePath(`/vehicles/${vehicle.id}`);
}
