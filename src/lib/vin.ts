/**
 * VIN validation and decoding (task 1.3).
 *
 * - validateVin: ISO 3779 check-digit validation, pure and unit-tested.
 * - decodeVin: tries the free NHTSA vPIC API, falls back to a small offline
 *   decoder (WMI + model-year character) when the network is unavailable.
 */

export const VIN_LENGTH = 17;

const TRANSLITERATION: Record<string, number> = {
  A: 1,
  B: 2,
  C: 3,
  D: 4,
  E: 5,
  F: 6,
  G: 7,
  H: 8,
  J: 1,
  K: 2,
  L: 3,
  M: 4,
  N: 5,
  P: 7,
  R: 9,
  S: 2,
  T: 3,
  U: 4,
  V: 5,
  W: 6,
  X: 7,
  Y: 8,
  Z: 9,
  '0': 0,
  '1': 1,
  '2': 2,
  '3': 3,
  '4': 4,
  '5': 5,
  '6': 6,
  '7': 7,
  '8': 8,
  '9': 9,
};

const WEIGHTS = [8, 7, 6, 5, 4, 3, 2, 10, 0, 9, 8, 7, 6, 5, 4, 3, 2];

export type VinValidation = { valid: boolean; error?: string };

export function validateVin(raw: string): VinValidation {
  const vin = raw.trim().toUpperCase();
  if (vin.length !== VIN_LENGTH) {
    return { valid: false, error: `VIN must be ${VIN_LENGTH} characters (got ${vin.length})` };
  }
  if (/[IOQ]/.test(vin)) {
    return { valid: false, error: 'VIN cannot contain the letters I, O, or Q' };
  }
  if (!/^[A-HJ-NPR-Z0-9]+$/.test(vin)) {
    return { valid: false, error: 'VIN contains invalid characters' };
  }
  let sum = 0;
  for (let i = 0; i < VIN_LENGTH; i++) {
    const value = TRANSLITERATION[vin[i]!];
    if (value === undefined) return { valid: false, error: 'VIN contains invalid characters' };
    sum += value * WEIGHTS[i]!;
  }
  const remainder = sum % 11;
  const expected = remainder === 10 ? 'X' : String(remainder);
  if (vin[8] !== expected) {
    return { valid: false, error: `Check digit mismatch (expected ${expected} in position 9)` };
  }
  return { valid: true };
}

const YEAR_CODES = 'ABCDEFGHJKLMNPRSTVWXY123456789';

/** Model year from VIN position 10. Returns the most recent plausible year. */
export function vinModelYear(vin: string, now = new Date()): number | null {
  const code = vin.toUpperCase()[9];
  if (!code) return null;
  const idx = YEAR_CODES.indexOf(code);
  if (idx === -1) return null;
  // Codes cycle every 30 years; 'A' = 1980, 2010, 2040...
  let year = 1980 + idx;
  while (year + 30 <= now.getFullYear() + 1) year += 30;
  return year;
}

const WMI_MAKES: Record<string, string> = {
  '1HG': 'Honda',
  '2HG': 'Honda',
  JHM: 'Honda',
  JH4: 'Acura',
  '1FT': 'Ford',
  '1FA': 'Ford',
  '1FM': 'Ford',
  '3FA': 'Ford',
  '1G1': 'Chevrolet',
  '1GC': 'Chevrolet',
  '1C4': 'Jeep',
  '1C6': 'Ram',
  '4T1': 'Toyota',
  '5TD': 'Toyota',
  JTD: 'Toyota',
  '2T1': 'Toyota',
  '5YJ': 'Tesla',
  '7SA': 'Tesla',
  '1N4': 'Nissan',
  JN1: 'Nissan',
  WBA: 'BMW',
  WBS: 'BMW',
  WDB: 'Mercedes-Benz',
  WDD: 'Mercedes-Benz',
  '1VW': 'Volkswagen',
  '3VW': 'Volkswagen',
  WVW: 'Volkswagen',
  KM8: 'Hyundai',
  '5NP': 'Hyundai',
  KNA: 'Kia',
  KND: 'Kia',
  '1M8': 'Motor Coach Industries',
};

export type DecodedVin = {
  vin: string;
  make: string;
  model: string;
  year: number | null;
  trim: string | null;
  source: 'nhtsa' | 'offline';
};

function offlineDecode(vin: string): DecodedVin {
  const upper = vin.toUpperCase();
  return {
    vin: upper,
    make: WMI_MAKES[upper.slice(0, 3)] ?? 'Unknown',
    model: '',
    year: vinModelYear(upper),
    trim: null,
    source: 'offline',
  };
}

/**
 * Decode via NHTSA vPIC (free, no key). Falls back to the offline decoder on
 * any network failure so vehicle onboarding never hard-blocks on a vendor.
 */
export async function decodeVin(vin: string): Promise<DecodedVin> {
  const validation = validateVin(vin);
  if (!validation.valid) throw new Error(validation.error);
  const upper = vin.trim().toUpperCase();

  if (process.env.VIN_DECODER === 'offline') return offlineDecode(upper);

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://vpic.nhtsa.dot.gov/api/vehicles/DecodeVinValues/${upper}?format=json`,
      { signal: controller.signal, next: { revalidate: 0 } },
    );
    clearTimeout(timer);
    if (!res.ok) throw new Error(`vPIC returned ${res.status}`);
    const data = (await res.json()) as {
      Results?: Array<{ Make?: string; Model?: string; ModelYear?: string; Trim?: string }>;
    };
    const row = data.Results?.[0];
    if (!row?.Make) throw new Error('vPIC returned no make');
    return {
      vin: upper,
      make: titleCase(row.Make),
      model: row.Model ?? '',
      year: row.ModelYear ? Number(row.ModelYear) : vinModelYear(upper),
      trim: row.Trim || null,
      source: 'nhtsa',
    };
  } catch {
    return offlineDecode(upper);
  }
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .split(/\s+/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}
