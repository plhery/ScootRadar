import { describe, expect, it } from 'vitest';
import type { ScooterCluster } from '@/lib/types';
import { countClusterKinds, providersOn, tickedCluster, vehicleTicked, type ProviderTicks } from './providerKinds';

const ALL = ['publibike', 'lime', 'bolt'];
const ticks = (scootersOff: string[] = [], bikesOff: string[] = []): ProviderTicks => ({
  scooters: new Set(ALL.filter(provider => !scootersOff.includes(provider))),
  bikes: new Set(ALL.filter(provider => !bikesOff.includes(provider))),
});
// Zürich in Both: PubliBike 4 scooters and 10 bikes, Lime 6 scooters and 2 bikes, Bolt 5 scooters.
const zurich: ScooterCluster = {
  id: 'ch:zurich', lat: 47.37, lng: 8.54, count: 27, bikes: 12, city: 'Zürich',
  providers: { publibike: 14, lime: 8, bolt: 5 }, bikeProviders: { publibike: 10, lime: 2 },
};

describe('a vehicle under the ticks', () => {
  it('follows the ticks of its own type', () => {
    expect(vehicleTicked({ provider: 'publibike', vehicle_type: 'bike' }, ticks([], ['publibike']))).toBe(false);
    expect(vehicleTicked({ provider: 'publibike' }, ticks([], ['publibike']))).toBe(true);
    expect(vehicleTicked({ provider: 'lime' }, ticks(['lime']))).toBe(false);
  });
});

describe('the counts of each type in a group', () => {
  it('splits each provider\'s vehicles by its bikeProviders', () => {
    const scooters: Record<string, number> = {};
    const bikes: Record<string, number> = {};
    countClusterKinds(zurich, 'both', scooters, bikes);
    expect(scooters).toEqual({ publibike: 4, lime: 6, bolt: 5 });
    expect(bikes).toEqual({ publibike: 10, lime: 2 });
  });

  it('counts an answer from before bikeProviders as bikes with Bikes chosen and as scooters otherwise', () => {
    const legacy: ScooterCluster = { id: 'x', lat: 0, lng: 0, count: 3, providers: { publibike: 3 } };
    const scooters: Record<string, number> = {};
    const bikes: Record<string, number> = {};
    countClusterKinds(legacy, 'bike', scooters, bikes);
    countClusterKinds(legacy, 'both', scooters, bikes);
    expect(bikes).toEqual({ publibike: 3 });
    expect(scooters).toEqual({ publibike: 3 });
  });
});

describe('a group as the ticks leave it', () => {
  it('keeps it whole with everything ticked', () => {
    expect(tickedCluster(zurich, 'both', ticks())).toEqual(zurich);
  });

  it('drops one provider\'s bikes and keeps its scooters', () => {
    expect(tickedCluster(zurich, 'both', ticks([], ['publibike']))).toEqual({
      ...zurich, count: 17, bikes: 2, providers: { publibike: 4, lime: 8, bolt: 5 }, bikeProviders: { lime: 2 },
    });
  });

  it('drops one provider\'s scooters and keeps its bikes', () => {
    expect(tickedCluster(zurich, 'both', ticks(['publibike']))).toEqual({
      ...zurich, count: 23, providers: { publibike: 10, lime: 8, bolt: 5 },
    });
  });

  it('carries no bike count where every bike is off', () => {
    const left = tickedCluster(zurich, 'both', ticks([], ALL));
    expect(left).toEqual({ id: 'ch:zurich', lat: 47.37, lng: 8.54, count: 15, city: 'Zürich', providers: { publibike: 4, lime: 6, bolt: 5 } });
    expect(left).not.toHaveProperty('bikes');
    expect(left).not.toHaveProperty('bikeProviders');
  });

  it('is gone where nothing is left', () => {
    expect(tickedCluster(zurich, 'both', ticks(ALL, ALL))).toBeNull();
  });

  it('judges an answer from before bikeProviders by the bikes\' ticks with Bikes chosen', () => {
    const legacy: ScooterCluster = { id: 'x', lat: 0, lng: 0, count: 3, providers: { publibike: 3 } };
    expect(tickedCluster(legacy, 'bike', ticks(['publibike']))).toEqual(legacy);
    expect(tickedCluster(legacy, 'bike', ticks([], ['publibike']))).toBeNull();
  });
});

describe('the providers on in a mode', () => {
  it('are the type\'s ticks, or with Both either type\'s', () => {
    const t = ticks(['lime'], ['bolt']);
    expect([...providersOn('scooter', t)].sort()).toEqual(['bolt', 'publibike']);
    expect([...providersOn('bike', t)].sort()).toEqual(['lime', 'publibike']);
    expect([...providersOn('both', t)].sort()).toEqual(ALL.slice().sort());
  });

  it('are with Both those on for a type they have here', () => {
    // Bolt rents no bikes in Zürich: with its scooters off it is off, though its bikes stay ticked.
    const here = { scooters: new Set(['publibike', 'lime', 'bolt']), bikes: new Set(['publibike', 'lime', 'nextbike']) };
    expect([...providersOn('both', ticks(['bolt']), here)].sort()).toEqual(['lime', 'publibike']);
    // One of both types is on in either set.
    expect([...providersOn('both', ticks(['publibike'], ['lime']), here)].sort()).toEqual(['bolt', 'lime', 'publibike']);
    expect([...providersOn('both', ticks(['publibike'], ['publibike']), here)].sort()).toEqual(['bolt', 'lime']);
    // One of bikes alone goes with its bikes, and one of neither here, as one of another town, with either.
    const withMore = { scooters: new Set(['nextbike', 'dott']), bikes: new Set<string>() };
    expect([...providersOn('both', withMore, here)]).toEqual(['dott']);
    // With Scooters or Bikes the type's ticks, whoever is here.
    expect([...providersOn('scooter', ticks(['bolt']), here)].sort()).toEqual(['lime', 'publibike']);
  });
});
