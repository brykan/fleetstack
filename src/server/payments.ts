/**
 * The single write path for Payment rows. Every insert is validated against
 * the canonical money model first -- there is no other code path that writes
 * to the Payment table.
 */
import { db } from '@/lib/db';
import { assertLegalPayment, type PaymentInput } from '@/lib/money';

export async function createPayment(
  input: PaymentInput & {
    orgId: string;
    rentalId?: string | null;
    status?: string;
    vendorRef?: string | null;
  },
) {
  assertLegalPayment(input);
  return db.payment.create({
    data: {
      orgId: input.orgId,
      rentalId: input.rentalId ?? null,
      driverId: input.driverId ?? null,
      type: input.type,
      direction: input.direction,
      counterpartyType: input.counterpartyType,
      amountCents: input.amountCents,
      status: input.status ?? 'pending',
      vendorRef: input.vendorRef ?? null,
    },
  });
}
