import { describe, expect, it } from 'vitest';
import { checkRentalEligibility, type GuardInput } from '@/lib/guard';

const start = new Date('2026-07-01');
const end = new Date('2026-07-05');

function baseInput(): GuardInput {
  return {
    driver: { identityStatus: 'verified', licenseExpiry: new Date('2030-01-01') },
    vehicle: { status: 'active' },
    policies: [
      {
        status: 'verified',
        coverageStart: new Date('2026-01-01'),
        coverageEnd: new Date('2027-01-01'),
      },
    ],
    overlappingRentals: 0,
    startsAt: start,
    endsAt: end,
  };
}

describe('assignment guard (task 1.8)', () => {
  it('passes when driver is verified and insurance covers the period', () => {
    const result = checkRentalEligibility(baseInput());
    expect(result.ok).toBe(true);
    expect(result.reasons).toHaveLength(0);
  });

  it('blocks an unverified driver with a clear reason', () => {
    const input = baseInput();
    input.driver.identityStatus = 'pending';
    const result = checkRentalEligibility(input);
    expect(result.ok).toBe(false);
    expect(result.reasons.join(' ')).toMatch(/identity is not verified/i);
  });

  it('blocks when no verified policy covers the rental window', () => {
    const input = baseInput();
    input.policies = [
      {
        status: 'lapsed',
        coverageStart: new Date('2025-01-01'),
        coverageEnd: new Date('2026-01-01'),
      },
    ];
    const result = checkRentalEligibility(input);
    expect(result.ok).toBe(false);
    expect(result.reasons.join(' ')).toMatch(/no verified insurance/i);
  });

  it('blocks when a verified policy expires mid-rental', () => {
    const input = baseInput();
    input.policies = [
      {
        status: 'verified',
        coverageStart: new Date('2026-01-01'),
        coverageEnd: new Date('2026-07-03'),
      },
    ];
    expect(checkRentalEligibility(input).ok).toBe(false);
  });

  it('blocks unavailable vehicles and overlapping bookings', () => {
    const input = baseInput();
    input.vehicle.status = 'maintenance';
    input.overlappingRentals = 1;
    const result = checkRentalEligibility(input);
    expect(result.ok).toBe(false);
    expect(result.reasons.length).toBe(2);
  });

  it('blocks an expired license and inverted date ranges', () => {
    const input = baseInput();
    input.driver.licenseExpiry = new Date('2026-07-02');
    input.startsAt = end;
    input.endsAt = start;
    const result = checkRentalEligibility(input);
    expect(result.ok).toBe(false);
  });

  it('reports ALL failing reasons at once', () => {
    const input = baseInput();
    input.driver.identityStatus = 'unverified';
    input.policies = [];
    const result = checkRentalEligibility(input);
    expect(result.reasons.length).toBe(2);
  });
});
