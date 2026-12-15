import { describe, expect, it } from 'vitest';
import { SWISS_PROVIDER_KEYS } from '@/generated/providers';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { swissProvidersForViewport, townAt } from './catalogCoverage';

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

describe('swissProvidersForViewport', () => {
  const view = (lat: number, lng: number, half = 0.01) => ({ south: lat - half, west: lng - half * 1.5, north: lat + half, east: lng + half * 1.5 });

  it('lists the operators of the town in view, not all seven Swiss ones', () => {
    // Bird left Zürich on 7 December 2026; Bern and Winterthur have Voi alone, St. Gallen Dott.
    expect(swissProvidersForViewport(view(47.3769, 8.5417))).toEqual(['bolt', 'dott', 'hopp', 'lime', 'voi', 'publibike']);
    expect(swissProvidersForViewport(view(46.948, 7.4474))).toEqual(['voi']);
    expect(swissProvidersForViewport(view(47.4997, 8.7241))).toEqual(['voi']);
    expect(swissProvidersForViewport(view(47.4239, 9.3748))).toEqual(['dott']);
    expect(swissProvidersForViewport(view(47.5596, 7.5886))).toContain('bird');
  });

  it('takes the town whose centre is nearest a view holding none, not every padded box it meets', () => {
    // Central Winterthur, 2 km from its centre: Zürich's and Frauenfeld's boxes meet the view too.
    expect(swissProvidersForViewport(view(47.49, 8.735, 0.004))).toEqual(['voi']);
  });

  it('joins the towns whose centres a wide view holds, and lists none outside Switzerland', () => {
    expect(swissProvidersForViewport({ south: 45.8, west: 5.9, north: 47.8, east: 10.5 }))
      .toEqual(['bolt', 'bird', 'dott', 'hopp', 'lime', 'voi', 'publibike']);
    expect(swissProvidersForViewport(view(48.8566, 2.3522))).toEqual([]);
  });

  it('gives each town a known Swiss operator at least', () => {
    for (const area of SWISS_SCOOTER_AREAS) {
      expect(area.providers.length, area.id).toBeGreaterThan(0);
      for (const provider of area.providers) expect(SWISS_PROVIDER_KEYS, area.id).toContain(provider);
    }
  });
});
