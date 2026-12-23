import { describe, expect, it } from 'vitest';
import departed from '../../data/departed-providers.json';
import { PROVIDERS } from '@/generated/providers';
import { LANDING_NEAREST, LANDING_SCOOTERS_NEARBY, LANDING_SNAPSHOT_DATE } from '@/lib/landingSnapshot';

describe('the snapshot behind the landing page', () => {
  it('lists each provider once, nearest first', () => {
    const providers = LANDING_NEAREST.map(scooter => scooter.provider);
    expect(new Set(providers).size).toBe(providers.length);
    for (const provider of providers) expect(PROVIDERS[provider]).toBeDefined();

    const distances = LANDING_NEAREST.map(scooter => scooter.distanceM);
    expect(distances).toEqual([...distances].sort((a, b) => a - b));
  });

  it('opens on a scooter the page can walk to, and has one it can price', () => {
    const [nearest] = LANDING_NEAREST;
    expect(nearest.shows).toContain('walk');
    expect(LANDING_NEAREST.some(scooter => scooter.pricing)).toBe(true);
  });

  it('knows which providers have left Zürich since', () => {
    // When this fails, set or drop `gone`, and take the name out of the first card's sentence (landingCopy.ts).
    const [lat, lng] = [47.3763, 8.5395];
    const today = new Date().toISOString().slice(0, 10);
    const left = departed.providers.filter(({ areas }) => areas.some(({ left, bounds }) => left <= today &&
      lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east)).map(({ provider }) => provider);
    expect(LANDING_NEAREST.filter(({ gone }) => gone).map(({ provider }) => provider))
      .toEqual(LANDING_NEAREST.map(({ provider }) => provider as string).filter(provider => left.includes(provider)));
  });

  it('only shows a fact the provider published', () => {
    for (const scooter of LANDING_NEAREST) {
      expect(scooter.shows.length).toBeGreaterThan(0);
      if (scooter.shows.includes('battery')) expect(scooter.battery).not.toBeNull();
      if (scooter.shows.includes('range')) expect(scooter.rangeM).not.toBeNull();
      if (scooter.shows.includes('price')) expect(scooter.pricing).not.toBeNull();
    }
  });

  it('has the count of its captures, and a day', () => {
    expect(LANDING_SCOOTERS_NEARBY).toBeGreaterThan(0);
    expect(LANDING_SNAPSHOT_DATE).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(LANDING_SNAPSHOT_DATE))).toBe(false);
  });
});
