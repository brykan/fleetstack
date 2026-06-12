/**
 * The canonical money model, enforced in code (see BUILD_PLAN.md "Money model").
 *
 * - Money IN comes from a Driver (rental charge, deposit hold) or is retained
 *   by the platform (application fee).
 * - Money OUT goes to the Operator (payout) or back to a Driver, and a
 *   Driver's ONLY outbound types are `refund` and `deposit_release`.
 *
 * This module is pure (no DB) so it is unit-testable and reusable from the
 * seed script. The single DB write path is src/server/payments.ts, which
 * calls assertLegalPayment before every insert.
 */

export const PAYMENT_TYPES = [
  'rental_charge',
  'deposit_hold',
  'platform_fee',
  'operator_payout',
  'refund',
  'deposit_release',
] as const;
export type PaymentType = (typeof PAYMENT_TYPES)[number];

export type Direction = 'in' | 'out';
export type CounterpartyType = 'driver' | 'operator' | 'platform';

/** The only legal (direction, counterparty) pair for each payment type. */
export const PAYMENT_RULES: Record<
  PaymentType,
  { direction: Direction; counterparty: CounterpartyType }
> = {
  rental_charge: { direction: 'in', counterparty: 'driver' },
  deposit_hold: { direction: 'in', counterparty: 'driver' },
  platform_fee: { direction: 'in', counterparty: 'platform' },
  operator_payout: { direction: 'out', counterparty: 'operator' },
  refund: { direction: 'out', counterparty: 'driver' },
  deposit_release: { direction: 'out', counterparty: 'driver' },
};

export type PaymentInput = {
  type: PaymentType;
  direction: Direction;
  counterpartyType: CounterpartyType;
  amountCents: number;
  driverId?: string | null;
};

export class IllegalPaymentError extends Error {}

/**
 * Throws when a payment violates the money model. In particular: no payout,
 * transfer, or earnings balance may ever be directed at a Driver.
 */
export function assertLegalPayment(input: PaymentInput): void {
  const rule = PAYMENT_RULES[input.type];
  if (!rule) throw new IllegalPaymentError(`Unknown payment type: ${input.type}`);
  if (input.amountCents <= 0) {
    throw new IllegalPaymentError('Payment amount must be positive');
  }
  if (input.direction !== rule.direction || input.counterpartyType !== rule.counterparty) {
    throw new IllegalPaymentError(
      `Illegal payment: type "${input.type}" must be direction "${rule.direction}" ` +
        `with counterparty "${rule.counterparty}"`,
    );
  }
  if (input.counterpartyType === 'driver' && !input.driverId) {
    throw new IllegalPaymentError('Driver-counterparty payments must reference a driver');
  }
  if (input.counterpartyType !== 'driver' && input.driverId) {
    throw new IllegalPaymentError('Only driver-counterparty payments may reference a driver');
  }
}

/** Convenience: the standard platform application fee (10%). */
export function platformFeeCents(rentalTotalCents: number): number {
  return Math.round(rentalTotalCents * 0.1);
}
