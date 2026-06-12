/**
 * Insurance verification adapter (tasks 1.6 / 2.7).
 *
 * Phase 1 ships the mock: it verifies a policy when its coverage window is
 * current, and marks it lapsed otherwise. Phase 2 replaces the internals with
 * Canopy Connect (carrier-verified policy pulls) behind the same interface.
 */

export type PolicyCheckInput = {
  policyNumber: string;
  provider: string;
  coverageStart: Date;
  coverageEnd: Date;
};

export type PolicyCheckResult = {
  status: 'verified' | 'lapsed';
  vendorRef: string;
  detail: string;
};

export interface InsuranceAdapter {
  vendor: string;
  verifyPolicy(input: PolicyCheckInput): Promise<PolicyCheckResult>;
}

class MockInsuranceAdapter implements InsuranceAdapter {
  vendor = 'mock';

  async verifyPolicy(input: PolicyCheckInput): Promise<PolicyCheckResult> {
    const now = new Date();
    const current = input.coverageStart <= now && input.coverageEnd >= now;
    return {
      status: current ? 'verified' : 'lapsed',
      vendorRef: `mock_ins_${input.policyNumber}`,
      detail: current
        ? `Policy ${input.policyNumber} with ${input.provider} confirmed in force (simulated carrier check).`
        : `Policy ${input.policyNumber} is outside its coverage window (simulated carrier check).`,
    };
  }
}

export function getInsuranceAdapter(): InsuranceAdapter {
  const which = process.env.INSURANCE_ADAPTER ?? 'mock';
  switch (which) {
    case 'mock':
      return new MockInsuranceAdapter();
    // case 'canopy': return new CanopyConnectAdapter();
    default:
      throw new Error(`Unknown INSURANCE_ADAPTER: ${which}`);
  }
}
