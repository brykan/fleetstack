'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { CHECKLIST_ITEMS } from '@/lib/checklist';

export type FormState = { error?: string } | undefined;

/** Record a safety/condition inspection on a vehicle (1.7). */
export async function recordInspectionAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = await requireOrg('member');
  const vehicleId = String(formData.get('vehicleId') ?? '');
  const vehicle = await db.vehicle.findFirst({ where: { id: vehicleId, orgId: ctx.org.id } });
  if (!vehicle) return { error: 'Vehicle not found.' };

  const checklist: Record<string, string> = {};
  let passed = true;
  for (const item of CHECKLIST_ITEMS) {
    const value = formData.get(`check_${item}`) === 'on' ? 'pass' : 'fail';
    checklist[item] = value;
    if (value === 'fail') passed = false;
  }
  await db.inspection.create({
    data: {
      orgId: ctx.org.id,
      vehicleId: vehicle.id,
      kind: String(formData.get('kind') ?? 'safety'),
      checklist: JSON.stringify(checklist),
      passed,
      notes: String(formData.get('notes') ?? '').trim() || null,
      inspectedBy: ctx.user.name,
    },
  });
  revalidatePath(`/vehicles/${vehicle.id}`);
  revalidatePath('/maintenance');
  return undefined;
}

const workOrderSchema = z.object({
  vehicleId: z.string().min(1),
  title: z.string().min(2).max(140),
  description: z.string().max(2000).optional(),
  dueAt: z.string().optional(),
  costCents: z.coerce.number().int().min(0).default(0),
});

export async function createWorkOrderAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const ctx = await requireOrg('member');
  const parsed = workOrderSchema.safeParse({
    vehicleId: formData.get('vehicleId'),
    title: String(formData.get('title') ?? '').trim(),
    description: String(formData.get('description') ?? '').trim() || undefined,
    dueAt: String(formData.get('dueAt') ?? '') || undefined,
    costCents: formData.get('costCents') ?? 0,
  });
  if (!parsed.success) return { error: 'Work orders need a vehicle and a title.' };

  const vehicle = await db.vehicle.findFirst({
    where: { id: parsed.data.vehicleId, orgId: ctx.org.id },
  });
  if (!vehicle) return { error: 'Vehicle not found.' };

  const workOrder = await db.workOrder.create({
    data: {
      orgId: ctx.org.id,
      vehicleId: vehicle.id,
      title: parsed.data.title,
      description: parsed.data.description ?? null,
      dueAt: parsed.data.dueAt ? new Date(parsed.data.dueAt) : null,
      costCents: parsed.data.costCents,
    },
  });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'work_order.created',
    subjectType: 'work_order',
    subjectId: workOrder.id,
  });
  revalidatePath('/maintenance');
  return undefined;
}

const WORK_ORDER_STATUSES = ['open', 'in_progress', 'blocked', 'done'] as const;

export async function updateWorkOrderStatusAction(workOrderId: string, status: string) {
  const ctx = await requireOrg('member');
  if (!(WORK_ORDER_STATUSES as readonly string[]).includes(status)) {
    throw new Error('Invalid work order status');
  }
  const workOrder = await db.workOrder.findFirst({
    where: { id: workOrderId, orgId: ctx.org.id },
  });
  if (!workOrder) throw new Error('Work order not found');
  await db.workOrder.update({ where: { id: workOrder.id }, data: { status } });
  revalidatePath('/maintenance');
  revalidatePath(`/vehicles/${workOrder.vehicleId}`);
}
