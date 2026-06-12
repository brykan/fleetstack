/**
 * Identity verification adapter (task 1.5).
 *
 * Interface mirrors a hosted vendor flow (Stripe Identity / Persona): the app
 * starts a verification session, the DRIVER completes license capture plus a
 * camera-only liveness selfie inside the vendor's flow, and the vendor reports
 * pass/fail. We store ONLY the outcome, consent timestamp, and a vendor
 * reference -- never raw biometric images.
 *
 * The mock adapter simulates the vendor callback so the full product flow
 * (consent -> capture -> result -> VerificationEvent -> driver status) works
 * end to end without vendor keys. Set IDENTITY_ADAPTER in .env to swap.
 */

export type IdentitySession = { vendorRef: string; vendor: string };
export type IdentityOutcome = { outcome: 'passed' | 'failed'; detail: string };

export interface IdentityAdapter {
  vendor: string;
  /** Begin a verification session for a driver. */
  start(driverId: string): Promise<IdentitySession>;
  /**
   * Resolve a session's outcome. The mock accepts a simulated result; real
   * adapters would receive this via webhook and ignore `simulate`.
   */
  complete(vendorRef: string, simulate?: 'pass' | 'fail'): Promise<IdentityOutcome>;
}

class MockIdentityAdapter implements IdentityAdapter {
  vendor = 'mock';

  async start(driverId: string): Promise<IdentitySession> {
    return { vendorRef: `mock_idv_${driverId}_${Date.now()}`, vendor: this.vendor };
  }

  async complete(vendorRef: string, simulate: 'pass' | 'fail' = 'pass'): Promise<IdentityOutcome> {
    if (simulate === 'fail') {
      return {
        outcome: 'failed',
        detail: 'Liveness check failed: presented image did not pass active liveness (simulated).',
      };
    }
    return {
      outcome: 'passed',
      detail: `License and live selfie matched (simulated). Ref ${vendorRef}.`,
    };
  }
}

export function getIdentityAdapter(): IdentityAdapter {
  const which = process.env.IDENTITY_ADAPTER ?? 'mock';
  switch (which) {
    case 'mock':
      return new MockIdentityAdapter();
    // case 'stripe-identity': return new StripeIdentityAdapter();
    // case 'persona': return new PersonaAdapter();
    default:
      throw new Error(`Unknown IDENTITY_ADAPTER: ${which}`);
  }
}
