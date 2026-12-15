import { describe, expect, it } from 'vitest';
import { PROVIDER_KEYS, providerKeyForSystemId } from '@/generated/providers';
import { providerHealth } from '@/lib/dataHealth';
import { REGIONAL_SCOOTER_SYSTEMS } from '@/lib/regionalScooterSystems';
import type { ScooterResponse } from '@/lib/types';
import {
  NOT_YET_AREAS, NOT_YET_BRANDS, type NotYetArea, UNSUPPORTED_AREAS, notYetBrandsForViewport, unsupportedProvidersForViewport, withUnsupported,
} from '@/lib/unsupportedProviders';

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
    // Elsewhere the answer is the same one: in Zürich once Bird's month there is over (departedProviders.test.ts).
    const zurich = answer();
    expect(withUnsupported(zurich, ZURICH, undefined, Date.parse('2027-02-01T12:00:00Z'))).toBe(zurich);
  });

  it('is not read as a provider down by the apps that know meta.unsupported', () => {
    const { meta } = withUnsupported(answer(), JYVASKYLA);
    expect(providerHealth({ meta, viewportProviders: ['voi', 'ryde'], inView: new Set(['voi']) })).toEqual({ down: [], unknown: false });
  });
});

describe('the brands ScootRadar doesn’t show yet', () => {
  const area = (id: string, brand: string, name: string, bounds: NotYetArea['bounds']): NotYetArea =>
    ({ id, brand: { id: brand, name }, city: 'Somewhere', country: 'CH', bounds });

  it('lists each town with a first-party source, the day it was checked, and bounds a view can meet', () => {
    const ids = new Set<string>();
    for (const brand of NOT_YET_BRANDS) {
      expect(brand.id).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(brand.name.trim()).toBe(brand.name);
      for (const town of brand.areas) {
        expect(ids.has(town.id)).toBe(false);
        ids.add(town.id);
        expect(town.source).toMatch(/^https:\/\//);
        expect(town.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(town.bounds.south).toBeLessThan(town.bounds.north);
        expect(town.bounds.west).toBeLessThan(town.bounds.east);
      }
    }
    expect(NOT_YET_AREAS).toHaveLength(ids.size);
  });

  it('still names each brand in its town: one the map shows there since leaves the list', () => {
    for (const town of NOT_YET_AREAS) {
      expect(notYetBrandsForViewport(town.bounds).map(brand => brand.id), `${town.id}: shown there now?`).toContain(town.brand.id);
    }
  });

  it('names a brand by its own name where a town of its meets the view, once, sorted, and not for bikes', () => {
    const areas = [
      area('zeus_ch_a', 'zeus', 'Zeus', ZURICH),
      area('trott_ch_a', 'trott', 'Trott’', { ...ZURICH, west: 8.55, east: 8.6 }),
      area('trott_ch_b', 'trott', 'Trott’', { south: 47.37, north: 47.38, west: 8.53, east: 8.54 }),
    ];
    expect(notYetBrandsForViewport(ZURICH, undefined, areas)).toEqual([{ id: 'trott', name: 'Trott’' }, { id: 'zeus', name: 'Zeus' }]);
    expect(notYetBrandsForViewport(ZURICH, new Set(['bike']), areas)).toEqual([]);
    expect(notYetBrandsForViewport(OSLO, undefined, areas)).toEqual([]);
  });

  it('leaves out a brand whose feed is read here, and one no longer shown here, which says more', () => {
    // Lime's own feed is read in Zürich (sharedmobility.ch); Ryde in Drammen only through the bridge, until 14 December 2026.
    expect(notYetBrandsForViewport(ZURICH, undefined, [area('lime_ch_zurich', 'lime', 'Lime', ZURICH)])).toEqual([]);
    expect(notYetBrandsForViewport(DRAMMEN, undefined, [area('ryde_no_drammen', 'ryde', 'Ryde', DRAMMEN)])).toEqual([]);
  });

  it('adds them to an answer as meta.notYet without a failed source, so the apps before them say nothing', () => {
    const [town] = NOT_YET_AREAS;
    if (!town) return;
    const { meta } = withUnsupported(answer({ failedSources: [] }), town.bounds);
    expect(meta.notYet).toContainEqual(town.brand);
    expect(meta.failedSources.filter(source => source.includes(town.id))).toEqual([]);
  });
});
