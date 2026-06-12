import { describe, expect, it } from 'vitest';
import { roleAtLeast, isRole } from '@/lib/roles';

describe('role hierarchy', () => {
  it('orders member < admin < owner', () => {
    expect(roleAtLeast('owner', 'admin')).toBe(true);
    expect(roleAtLeast('admin', 'member')).toBe(true);
    expect(roleAtLeast('member', 'admin')).toBe(false);
    expect(roleAtLeast('admin', 'owner')).toBe(false);
    expect(roleAtLeast('member', 'member')).toBe(true);
  });

  it('validates role strings', () => {
    expect(isRole('owner')).toBe(true);
    expect(isRole('superuser')).toBe(false);
  });
});
