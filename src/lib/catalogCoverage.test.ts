import { describe, expect, it } from 'vitest';
import { townAt } from './catalogCoverage';

describe('townAt', () => {
  it('names the town whose box holds the point, the smallest where boxes overlap, towns of bikes alone too', () => {
    expect(townAt(47.3769, 8.5417)).toBe('ch:zurich');
    expect(townAt(-41.2092, 174.9081)).toBe('nz:wgn:Lower Hutt');
    expect(townAt(-43.6414, 172.4794)).toBe('nz:can:Lincoln');
    expect(townAt(48.8566, 2.3522)).toMatch(/Paris/);
    // The middle of the Atlantic.
    expect(townAt(30, -40)).toBeUndefined();
  });
});
