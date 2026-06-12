import { describe, expect, it } from 'vitest';
import { assertLegalPayment, IllegalPaymentError } from '@/lib/money';

describe('money model invariants', () => {
  it('NEVER allows a payout directed at a driver', () => {
    expect(() =>
      assertLegalPayment({
        type: 'operator_payout',
        direction: 'out',
        counterpartyType: 'driver',
        amountCents: 10000,
        driverId: 'drv_1',
      }),
    ).toThrow(IllegalPaymentError);
  });

  it('rejects any outbound driver payment that is not refund/deposit_release', () => {
    expect(() =>
      assertLegalPayment({
        type: 'rental_charge',
        direction: 'out',
        counterpartyType: 'driver',
        amountCents: 5000,
        driverId: 'drv_1',
      }),
    ).toThrow(IllegalPaymentError);
  });

  it('allows refunds and deposit releases to a driver', () => {
    expect(() =>
      assertLegalPayment({
        type: 'refund',
        direction: 'out',
        counterpartyType: 'driver',
        amountCents: 2500,
        driverId: 'drv_1',
      }),
    ).not.toThrow();
    expect(() =>
      assertLegalPayment({
        type: 'deposit_release',
        direction: 'out',
        counterpartyType: 'driver',
        amountCents: 30000,
        driverId: 'drv_1',
      }),
    ).not.toThrow();
  });

  it('allows operator payouts to the operator', () => {
    expect(() =>
      assertLegalPayment({
        type: 'operator_payout',
        direction: 'out',
        counterpartyType: 'operator',
        amountCents: 90000,
      }),
    ).not.toThrow();
  });

  it('requires a driver reference on driver-counterparty payments', () => {
    expect(() =>
      assertLegalPayment({
        type: 'rental_charge',
        direction: 'in',
        counterpartyType: 'driver',
        amountCents: 5000,
      }),
    ).toThrow(IllegalPaymentError);
  });

  it('rejects non-positive amounts', () => {
    expect(() =>
      assertLegalPayment({
        type: 'platform_fee',
        direction: 'in',
        counterpartyType: 'platform',
        amountCents: 0,
      }),
    ).toThrow(IllegalPaymentError);
  });
});
