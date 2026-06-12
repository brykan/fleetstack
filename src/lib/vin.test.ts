import { describe, expect, it } from 'vitest';
import { validateVin, vinModelYear } from '@/lib/vin';

describe('validateVin', () => {
  it('accepts known-valid VINs', () => {
    expect(validateVin('1M8GDM9AXKP042788').valid).toBe(true); // canonical 'X' check digit
    expect(validateVin('1HGCM82633A004352').valid).toBe(true);
    expect(validateVin('JH4KA7561PC008269').valid).toBe(true);
    expect(validateVin('1FTFW1ET9DFC10312').valid).toBe(true);
  });

  it('is case- and whitespace-insensitive', () => {
    expect(validateVin(' 1hgcm82633a004352 ').valid).toBe(true);
  });

  it('rejects wrong length', () => {
    const result = validateVin('1HGCM82633A00435');
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/17 characters/);
  });

  it('rejects I, O, Q', () => {
    expect(validateVin('1HGCM82633A0O4352').valid).toBe(false);
  });

  it('rejects a bad check digit', () => {
    const result = validateVin('1HGCM82643A004352'); // 9th char tampered
    expect(result.valid).toBe(false);
    expect(result.error).toMatch(/Check digit/);
  });
});

describe('vinModelYear', () => {
  it('decodes recent year codes', () => {
    const now = new Date('2026-06-12');
    expect(vinModelYear('1FTFW1ET9DFC10312', now)).toBe(2013); // D
    expect(vinModelYear('1HGCM82633A004352', now)).toBe(2003); // 3
  });
});
