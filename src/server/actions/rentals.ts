'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/db';
import { requireOrg } from '@/lib/auth';
import { writeAudit } from '@/lib/audit';
import { checkRentalEligibility } from '@/lib/guard';

export type RentalFormState = { blocked?: string[]; error?: string } | undefined;

const rentalSchema = z.object({
  driverId: z.string().min(1),
  vehicleId: z.string().min(1),
  startsAt: z.string().min(1),
  endsAt: z.string().min(1),
  depositCents: z.coerce.number().int().min(0).default(0),
});

/**
 * Create a rental (task 1.8). The assignment guard is a HARD block: no rental
 * exists unless the driver's identity is verified AND the vehicle has verified
 * insurance covering the period. Reasons are surfaced to the user verbatim.
 */
export async function createRentalAction(
  _prev: RentalFormState,
  formData: FormData,
): Promise<RentalFormState> {
  const ctx = await requireOrg('member');
  const parsed = rentalSchema.safeParse({
    driverId: formData.get('driverId'),
    vehicleId: formData.get('vehicleId'),
    startsAt: formData.get('startsAt'),
    endsAt: formData.get('endsAt'),
    depositCents: formData.get('depositCents') ?? 0,
  });
  if (!parsed.success) return { error: 'Select a driver, vehicle, and date range.' };

  const startsAt = new Date(parsed.data.startsAt);
  const endsAt = new Date(parsed.data.endsAt);

  const [driver, vehicle] = await Promise.all([
    db.driver.findFirst({ where: { id: parsed.data.driverId, orgId: ctx.org.id } }),
    db.vehicle.findFirst({
      where: { id: parsed.data.vehicleId, orgId: ctx.org.id },
      include: { policies: true },
    }),
  ]);
  if (!driver || !vehicle) return { error: 'Driver or vehicle not found.' };

  const overlappingRentals = await db.rental.count({
    where: {
      vehicleId: vehicle.id,
      status: { in: ['booked', 'active'] },
      startsAt: { lt: endsAt },
      endsAt: { gt: startsAt },
    },
  });

  // Treat a currently-rented vehicle as active for guard purposes when the
  // requested window does not overlap (the overlap check handles conflicts).
  const guardVehicleStatus = vehicle.status === 'rented' ? 'active' : vehicle.status;

  const guard = checkRentalEligibility({
    driver: { identityStatus: driver.identityStatus, licenseExpiry: driver.licenseExpiry },
    vehicle: { status: guardVehicleStatus },
    policies: vehicle.policies.map((p) => ({
      status: p.status,
      coverageStart: p.coverageStart,
      coverageEnd: p.coverageEnd,
    })),
    overlappingRentals,
    startsAt,
    endsAt,
  });
  if (!guard.ok) {
    await writeAudit({
      orgId: ctx.org.id,
      actorId: ctx.user.id,
      action: 'rental.blocked',
      subjectType: 'driver',
      subjectId: driver.id,
      detail: { reasons: guard.reasons, vehicleId: vehicle.id },
    });
    return { blocked: guard.reasons };
  }

  const days = Math.max(1, Math.ceil((endsAt.getTime() - startsAt.getTime()) / 86400000));
  const rental = await db.rental.create({
    data: {
      orgId: ctx.org.id,
      vehicleId: vehicle.id,
      driverId: driver.id,
      startsAt,
      endsAt,
      status: startsAt <= new Date() ? 'active' : 'booked',
      rateCentsPerDay: vehicle.dailyRateCents,
      depositCents: parsed.data.depositCents,
      totalCents: days * vehicle.dailyRateCents,
    },
  });
  if (rental.status === 'active') {
    await db.vehicle.update({ where: { id: vehicle.id }, data: { status: 'rented' } });
  }
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'rental.created',
    subjectType: 'rental',
    subjectId: rental.id,
    detail: { driverId: driver.id, vehicleId: vehicle.id },
  });
  redirect('/rentals');
}

export async function completeRentalAction(rentalId: string) {
  const ctx = await requireOrg('member');
  const rental = await db.rental.findFirst({ where: { id: rentalId, orgId: ctx.org.id } });
  if (!rental) throw new Error('Rental not found');
  await db.rental.update({ where: { id: rental.id }, data: { status: 'completed' } });
  await db.vehicle.update({ where: { id: rental.vehicleId }, data: { status: 'active' } });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'rental.completed',
    subjectType: 'rental',
    subjectId: rental.id,
  });
  revalidatePath('/rentals');
}

export async function cancelRentalAction(rentalId: string) {
  const ctx = await requireOrg('member');
  const rental = await db.rental.findFirst({ where: { id: rentalId, orgId: ctx.org.id } });
  if (!rental) throw new Error('Rental not found');
  if (rental.status !== 'booked') throw new Error('Only future bookings can be cancelled');
  await db.rental.update({ where: { id: rental.id }, data: { status: 'cancelled' } });
  await writeAudit({
    orgId: ctx.org.id,
    actorId: ctx.user.id,
    action: 'rental.cancelled',
    subjectType: 'rental',
    subjectId: rental.id,
  });
  revalidatePath('/rentals');
}
