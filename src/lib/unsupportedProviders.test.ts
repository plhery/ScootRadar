import { describe, expect, it } from 'vitest';
import { PROVIDER_KEYS, providerKeyForSystemId } from '@/generated/providers';
import { providerHealth } from '@/lib/dataHealth';
import { REGIONAL_SCOOTER_SYSTEMS } from '@/lib/regionalScooterSystems';
import type { ScooterResponse } from '@/lib/types';
import { UNSUPPORTED_AREAS, unsupportedProvidersForViewport, withUnsupported } from '@/lib/unsupportedProviders';

const DRAMMEN = { south: 59.735, north: 59.75, west: 10.19, east: 10.23 };
const JYVASKYLA = { south: 62.23, north: 62.25, west: 25.73, east: 25.76 };
// Ryde's public feed (Entur) is read in Oslo, and Skyss's map in Bergen.
const OSLO = { south: 59.9, north: 59.93, west: 10.72, east: 10.78 };
const BERGEN = { south: 60.38, north: 60.4, west: 5.31, east: 5.34 };
const ZURICH = { south: 47.36, north: 47.39, west: 8.52, east: 8.57 };

const answer = (meta: Partial<ScooterResponse['meta']> = {}): Pick<ScooterResponse, 'meta'> => ({
  meta: { generatedAt: '2026-12-14T12:00:00.000Z', partial: false, stale: false, failedSources: [], sources: {}, truncated: false,
    totalVehicles: 0, mode: 'vehicles', zoom: 15, ...meta },
});

describe('the providers ScootRadar no longer shows', () => {
  it('lists Ryde\'s 64 towns once read through the bridge, none of them still in the catalogs', () => {
    expect(UNSUPPORTED_AREAS).toHaveLength(64);
    expect(new Set(UNSUPPORTED_AREAS.map(area => area.id)).size).toBe(UNSUPPORTED_AREAS.length);
    const catalogued = new Set(REGIONAL_SCOOTER_SYSTEMS.map(system => system.id));
    for (const area of UNSUPPORTED_AREAS) {
      expect(PROVIDER_KEYS).toContain(area.provider);
      expect(area.bounds.south).toBeLessThan(area.bounds.north);
      expect(area.bounds.west).toBeLessThan(area.bounds.east);
      expect(catalogued.has(area.id)).toBe(false);
      // The apps built before meta.unsupported find the provider from the id, as of a failed feed.
      expect(providerKeyForSystemId(area.id)).toBe(area.provider);
    }
  });

  it('names Ryde where only its bridge read it, beside others or alone, and not for bikes', () => {
    expect(unsupportedProvidersForViewport(DRAMMEN)).toEqual(['ryde']);
    expect(unsupportedProvidersForViewport(JYVASKYLA)).toEqual(['ryde']);
    expect(unsupportedProvidersForViewport(DRAMMEN, new Set(['bike']))).toEqual([]);
    expect(unsupportedProvidersForViewport(DRAMMEN, new Set(['scooter', 'bike']))).toEqual(['ryde']);
  });

  it('leaves Ryde out where a feed of its own is still read, and names nobody elsewhere', () => {
    expect(unsupportedProvidersForViewport(OSLO)).toEqual([]);
    expect(unsupportedProvidersForViewport(BERGEN)).toEqual([]);
    expect(unsupportedProvidersForViewport(ZURICH)).toEqual([]);
  });

  it('adds them to an answer, with their areas as failed sources for the apps built before, partial as it was', () => {
    const drammen = withUnsupported(answer({ failedSources: ['norway:voi_no_drammen'] }), DRAMMEN);
    expect(drammen.meta.unsupported).toEqual(['ryde']);
    expect(drammen.meta.failedSources).toEqual(['norway:voi_no_drammen', 'unsupported:ryde_app_no_drammen']);
    expect(drammen.meta.partial).toBe(false);
    // Elsewhere the answer is the same one.
    const zurich = answer();
    expect(withUnsupported(zurich, ZURICH)).toBe(zurich);
  });

  it('is not read as a provider down by the apps that know meta.unsupported', () => {
    const { meta } = withUnsupported(answer(), JYVASKYLA);
    expect(providerHealth({ meta, viewportProviders: ['voi', 'ryde'], inView: new Set(['voi']) })).toEqual({ down: [], unknown: false });
  });
});
