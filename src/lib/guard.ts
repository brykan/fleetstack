/**
 * The assignment guard (task 1.8): a rental may only be created when the
 * driver's identity is verified AND the vehicle's insurance is verified for
 * the rental period. Pure function so it is trivially unit-testable; the
 * createRental server action is its only caller and surfaces the reasons.
 */

export type GuardDriver = {
  identityStatus: string;
  licenseExpiry: Date | null;
};

export type GuardVehicle = {
  status: string;
};

export type GuardPolicy = {
  status: string;
  coverageStart: Date;
  coverageEnd: Date;
};

export type GuardInput = {
  driver: GuardDriver;
  vehicle: GuardVehicle;
  policies: GuardPolicy[];
  overlappingRentals: number;
  startsAt: Date;
  endsAt: Date;
};

export type GuardResult = { ok: boolean; reasons: string[] };

export function checkRentalEligibility(input: GuardInput): GuardResult {
  const reasons: string[] = [];

  if (input.endsAt <= input.startsAt) {
    reasons.push('Rental end must be after the start.');
  }

  if (input.driver.identityStatus !== 'verified') {
    reasons.push(
      `Driver identity is not verified (status: ${input.driver.identityStatus}). ` +
        'Complete identity verification before booking.',
    );
  }

  if (input.driver.licenseExpiry && input.driver.licenseExpiry < input.endsAt) {
    reasons.push("Driver's license expires before the rental ends.");
  }

  if (input.vehicle.status !== 'active') {
    reasons.push(`Vehicle is not available (status: ${input.vehicle.status}).`);
  }

  const covered = input.policies.some(
    (p) =>
      p.status === 'verified' && p.coverageStart <= input.startsAt && p.coverageEnd >= input.endsAt,
  );
  if (!covered) {
    reasons.push(
      'Vehicle has no verified insurance policy covering the rental period. ' +
        'Verify coverage before booking.',
    );
  }

  if (input.overlappingRentals > 0) {
    reasons.push('Vehicle is already booked for an overlapping period.');
  }

  return { ok: reasons.length === 0, reasons };
}
