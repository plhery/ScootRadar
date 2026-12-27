import { describe, expect, it } from 'vitest';
import { PRICES_BEFORE_TAX } from '@/generated/countries';
import { providerKeyForSystemId } from '@/generated/providers';
import {
  LISTED_PRICES, RECHECK_AFTER_DAYS, STALE_AFTER_DAYS, listedPriceAge, listedPriceLookup, listedPriceSystem, withListedPricing,
  type ListedPrice,
} from './listedPrices';
import { REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_SYSTEMS } from './regionalScooterSystems';
import { WEEKDAYS } from './rentalCurfews';
import { formatRidePrice } from './ridePrice';
import type { Vehicle } from './types';

const at = (iso: string) => Date.parse(iso);

const CHICAGO: ListedPrice = {
  systems: ['lime_us_chicago'],
  currency: 'USD',
  unlock_fee_minor_units: 100,
  minute_fee_minor_units: 39,
  plus_tax: true,
  source: 'operator',
  url: 'https://www.li.me/en-us/locations/chicago',
  quote: '$1 to unlock, $0.39/min',
  checked: '2026-10-18',
};

describe('listedPriceLookup', () => {
  const lookup = listedPriceLookup([
    CHICAGO,
    { ...CHICAGO, systems: ['bird_il_israel'], currency: 'ILS', unlock_fee_minor_units: 500, minute_fee_minor_units: 70, plus_tax: false },
    // Ashdod, inside the same feed, charges less.
    {
      ...CHICAGO,
      systems: ['bird_il_israel'],
      bounds: { south: 31.75, west: 34.6, north: 31.85, east: 34.7 },
      currency: 'ILS',
      unlock_fee_minor_units: 400,
      minute_fee_minor_units: 60,
      plus_tax: false,
    },
  ], 180);

  it("gives a system's scooters its listed price, with the day it was checked", () => {
    expect(lookup('lime_us_chicago', 41.88, -87.63, at('2026-10-18T12:00:00Z'))).toEqual({
      currency: 'USD',
      unlock_fee_minor_units: 100,
      minute_fee_minor_units: 39,
      plus_tax: true,
      listed_on: '2026-10-18',
    });
    expect(lookup('lime_us_seattle', 47.6, -122.33, at('2026-10-18T12:00:00Z'))).toBeUndefined();
  });

  it('says "from" where the operator gives a range a minute', () => {
    const range = listedPriceLookup([{ ...CHICAGO, minute_fee_from: true }], 180);
    expect(range('lime_us_chicago', 41.88, -87.63, at('2026-10-18T12:00:00Z'))).toMatchObject({ minute_fee_minor_units: 39, minute_fee_from: true });
    expect(lookup('lime_us_chicago', 41.88, -87.63, at('2026-10-18T12:00:00Z'))).not.toHaveProperty('minute_fee_from');
  });

  it('prefers the price for the part of a system the scooter is in', () => {
    const now = at('2026-10-18T12:00:00Z');
    expect(lookup('bird_il_israel', 31.8, 34.65, now)?.unlock_fee_minor_units).toBe(400);
    expect(lookup('bird_il_israel', 32.08, 34.78, now)?.unlock_fee_minor_units).toBe(500);
    expect(lookup('bird_il_israel', 32.08, 34.78, now)?.plus_tax).toBeUndefined();
  });

  it("gives a price for an operator's own area to the vehicles said to be in it, wherever they are", () => {
    const areas = listedPriceLookup([{ ...CHICAGO, area: 'south-side', minute_fee_minor_units: 25 }, CHICAGO], 180);
    const rate = (area?: string) => areas('lime_us_chicago', 41.88, -87.63, at('2026-10-18T12:00:00Z'), undefined, 'scooter', area)?.minute_fee_minor_units;
    expect([rate('south-side'), rate('loop'), rate()]).toEqual([25, 39, 39]);
  });

  it('drops a price once it is older than the limit', () => {
    expect(lookup('lime_us_chicago', 41.88, -87.63, at('2027-04-16T23:59:00Z'))).toBeDefined();
    expect(lookup('lime_us_chicago', 41.88, -87.63, at('2027-04-17T00:00:00Z'))).toBeUndefined();
  });

  it("goes before the feed's price on the days it is for, by the clock of its zone", () => {
    const weekends = listedPriceLookup([{ ...CHICAGO, systems: ['beryl_gb_brighton'], days: ['sat', 'sun'],
      timeZone: 'Europe/London', currency: 'GBP', minute_fee_minor_units: 22, plus_tax: false, checked: '2026-10-23' }], 180);
    const feed = { currency: 'GBP', unlock_fee_minor_units: 100, minute_fee_minor_units: 20 };
    // Friday 23:30 in UTC is already Saturday in London, on summer time until 25 October.
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2026-10-23T22:59:00Z'), feed)).toBe(feed);
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2026-10-23T23:30:00Z'), feed)).toEqual({
      currency: 'GBP', unlock_fee_minor_units: 100, minute_fee_minor_units: 22, listed_on: '2026-10-23' });
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2026-10-25T23:30:00Z'), feed)?.minute_fee_minor_units).toBe(22);
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2026-10-26T00:30:00Z'), feed)).toBe(feed);
    // Nor on a weekday where the feed gives none, and the feed's price once the listed one is too old.
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2026-10-26T12:00:00Z'))).toBeUndefined();
    expect(weekends('beryl_gb_brighton', 50.82, -0.14, at('2027-04-24T12:00:00Z'), feed)).toBe(feed);
  });

  it('gives a price listed for a kind of bike to that kind alone, and never the scooters\' to a bike', () => {
    const kinds = listedPriceLookup([CHICAGO, { ...CHICAGO, vehicle_type: 'ebike', minute_fee_minor_units: 30 }], 180);
    const rate = (kind?: string) => kinds('lime_us_chicago', 41.88, -87.63, at('2026-10-18T12:00:00Z'), undefined, kind)?.minute_fee_minor_units;
    expect([rate(), rate('scooter'), rate('ebike'), rate('bike')]).toEqual([39, 39, 30, undefined]);
  });

  it('counts whole days since the check', () => {
    expect(listedPriceAge(CHICAGO, at('2026-10-18T23:00:00Z'))).toBe(0);
    expect(listedPriceAge(CHICAGO, at('2027-01-16T00:00:00Z'))).toBe(90);
  });
});

describe('withListedPricing', () => {
  const system = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(candidate => candidate.id === id)!;
  const scooter = (lat: number, lng: number, pricing?: Vehicle['pricing']): Vehicle => ({
    provider: 'lime', lat, lng, battery: null, range_m: null, vehicle_id: 'a', deep_link: null, distance_m: null,
    ...(pricing ? { pricing } : {}),
  });
  const now = at('2026-10-28T18:00:00Z');

  it("gives an app map's scooters the price listed for its system", () => {
    expect(withListedPricing(system('voi_gb_app_348'), [scooter(51.51, -0.59)], now)[0].pricing).toEqual({
      currency: 'GBP', unlock_fee_minor_units: 100, minute_fee_minor_units: 22, listed_on: '2026-10-28',
    });
  });

  it("gives a Lime market's refresh groups the market's price", () => {
    const group = system('lime_gb_app_birmingham_000');
    expect(listedPriceSystem(group)).toBe('lime_gb_app_birmingham');
    expect(withListedPricing(group, [scooter(52.48, -1.9)], now)[0].pricing?.minute_fee_minor_units).toBe(20);
  });

  it("never gives a bike its app's listed scooter price (docs/bikes-beta.md)", () => {
    const bikes = [{ ...scooter(51.51, -0.59), vehicle_type: 'ebike' }, scooter(51.51, -0.59)];
    expect(withListedPricing(system('voi_gb_app_348'), bikes, now).map(vehicle => vehicle.pricing?.minute_fee_minor_units)).toEqual([undefined, 22]);
  });

  it("gives Bolt's Swiss scooters the price its feed lists, \"from\" in Zürich, which has two, where they came without one", () => {
    const price = (id: string, lat: number, lng: number, pricing?: Vehicle['pricing']) =>
      withListedPricing({ id }, [scooter(lat, lng, pricing)], at('2026-12-22T12:00:00Z'))[0].pricing;
    expect(price('bolt_zurich', 47.377, 8.542)).toEqual({
      currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 42, minute_fee_from: true, listed_on: '2026-12-22' });
    expect(price('bolt_basel', 47.56, 7.589)).toEqual({
      currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 45, listed_on: '2026-12-22' });
    const lake = { currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 48 };
    expect(price('bolt_zurich', 47.26, 8.6, lake)).toBe(lake);
  });

  it("gives Voi's and Dott's Swiss scooters and bikes the price of their town where they came without one", () => {
    const price = (id: string, lat: number, lng: number, kind?: string) => {
      const pricing = withListedPricing({ id }, [{ ...scooter(lat, lng), ...(kind ? { vehicle_type: kind } : {}) }], at('2026-12-23T12:00:00Z'))[0].pricing;
      return pricing && [pricing.currency, pricing.unlock_fee_minor_units, pricing.minute_fee_minor_units];
    };
    // Zürich, Winterthur, Bern and Frauenfeld at 42 centimes; Basel, Biel and Effretikon at 39; Schaffhausen without an unlock fee.
    for (const [lat, lng] of [[47.377, 8.542], [47.5, 8.724], [46.948, 7.447], [47.556, 8.897]]) {
      expect(price('voiscooters.com', lat, lng)).toEqual(['CHF', 100, 42]);
      expect(price('voiscooters.com', lat, lng, 'ebike')).toEqual(['CHF', 100, 42]);
    }
    for (const [lat, lng] of [[47.56, 7.589], [47.137, 7.247], [47.426, 8.687]]) expect(price('voiscooters.com', lat, lng)).toEqual(['CHF', 100, 39]);
    expect(price('voiscooters.com', 47.697, 8.634)).toEqual(['CHF', 0, 39]);
    expect(price('dott_zurich', 47.377, 8.542)).toEqual(['CHF', 100, 41]);
    expect(price('dott_basel', 47.56, 7.589)).toEqual(['CHF', 100, 39]);
    expect(price('dott_st-gallen', 47.424, 9.377)).toEqual(['CHF', 120, 45]);
    expect(price('dott_st-gallen', 47.424, 9.377, 'ebike')).toEqual(['CHF', 120, 45]);
    expect(price('dott_rorschach', 47.478, 9.495)).toEqual(['CHF', 120, 45]);
    expect(price('dott_romanshorn', 47.566, 9.379)).toEqual(['CHF', 150, 45]);
  });

  it("gives Lime's Swiss scooters their town's price when they come from the rider map, which has none", () => {
    const price = (id: string, lat: number, lng: number, kind?: string) => {
      const pricing = withListedPricing({ id }, [{ ...scooter(lat, lng), ...(kind ? { vehicle_type: kind } : {}) }], at('2026-12-23T12:00:00Z'))[0].pricing;
      return pricing && [pricing.currency, pricing.unlock_fee_minor_units, pricing.minute_fee_minor_units];
    };
    expect(price('lime_ch_app_zurich', 47.377, 8.542)).toEqual(['CHF', 100, 42]);
    expect(price('lime_ch_app_zurich', 47.377, 8.542, 'ebike')).toEqual(['CHF', 100, 42]);
    // The feed itself has its plans: one that no price can be told of stays without.
    expect(price('lime_zurich', 47.377, 8.542)).toBeUndefined();
    expect(price('lime_ch_app_basel', 47.56, 7.589)).toEqual(['CHF', 100, 46]);
    expect(price('lime_ch_app_uster', 47.347, 8.72)).toEqual(['CHF', 100, 49]);
    expect(price('lime_ch_app_uster', 47.347, 8.72, 'ebike')).toBeUndefined();
  });

  it("gives esel.ac's bikes the price of its feed's free plan, which has no minute price to read", () => {
    const bike = { ...scooter(50.7766, 6.0834), vehicle_type: 'bike' };
    expect(withListedPricing({ id: 'esel_de_aachen' }, [bike], at('2026-12-23T12:00:00Z'))[0].pricing).toEqual({
      currency: 'EUR', unlock_fee_minor_units: 0, minute_fee_minor_units: 0, listed_on: '2026-12-23' });
  });

  it('gives the bikes of a share whose feed names a pass as their plan the price of its pay-as-you-go one, by kind', () => {
    const price = (id: string, vehicle_type: 'bike' | 'ebike') => {
      const { currency, unlock_fee_minor_units: unlock, minute_fee_minor_units: minute, plus_tax } =
        withListedPricing({ id }, [{ ...scooter(43.65, -79.38), vehicle_type }], at('2026-12-24T12:00:00Z'))[0].pricing!;
      return [currency, unlock, minute, plus_tax];
    };
    expect(price('bike_share_toronto_ca_toronto', 'bike')).toEqual(['CAD', 100, 12, true]);
    expect(price('bike_share_toronto_ca_toronto', 'ebike')).toEqual(['CAD', 100, 20, true]);
    expect(price('pogoh_us_pittsburgh', 'bike')).toEqual(['USD', 100, 19, true]);
    expect(price('pogoh_us_pittsburgh', 'ebike')).toEqual(['USD', 100, 32, true]);
    // Hamilton's plan says its price in words alone.
    expect(price('sobi_hamilton_ca_hamilton', 'bike')).toEqual(['CAD', 0, 15, true]);
  });

  it('leaves a price the scooter has, and a system with none listed', () => {
    const own = { currency: 'GBP', unlock_fee_minor_units: 0, minute_fee_minor_units: 25 };
    expect(withListedPricing(system('voi_gb_app_348'), [scooter(51.51, -0.59, own)], now)[0].pricing).toBe(own);
    const london = [scooter(51.5, -0.12)];
    expect(withListedPricing(system('voi_gb_app_327'), london, now)).toBe(london);
  });
});

describe('data/listed-prices.json', () => {
  const systems = new Map([...REGIONAL_SCOOTER_SYSTEMS, ...REGIONAL_BIKE_SYSTEMS].map(system => [listedPriceSystem(system), system]));

  it('asks for a recheck well before a price is dropped', () => {
    expect(RECHECK_AFTER_DAYS).toBeGreaterThan(0);
    expect(STALE_AFTER_DAYS).toBeGreaterThan(RECHECK_AFTER_DAYS);
  });

  it.each(LISTED_PRICES.map(entry => [entry.systems.join(', '), entry] as const))('%s is a well-formed price', (_, entry) => {
    expect(entry.systems.length).toBeGreaterThan(0);
    expect(entry.currency).toMatch(/^[A-Z]{3}$/);
    expect(Number.isInteger(entry.unlock_fee_minor_units) && entry.unlock_fee_minor_units >= 0).toBe(true);
    expect(Number.isInteger(entry.minute_fee_minor_units) && entry.minute_fee_minor_units >= 0).toBe(true);
    // A minute that costs nothing is a free ride, in the page's own words.
    if (entry.minute_fee_minor_units === 0) expect([entry.unlock_fee_minor_units, entry.quote]).toEqual([0, expect.stringMatching(/\bfree\b/i)]);
    expect(entry.minute_fee_from ?? true).toBe(true);
    expect(entry.read_by_hand ?? true).toBe(true);
    expect([undefined, 'ebike', 'bike']).toContain(entry.vehicle_type);
    expect(['operator', 'city']).toContain(entry.source);
    expect(entry.url).toMatch(/^https:\/\//);
    expect(entry.quote.trim()).not.toBe('');
    expect(entry.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    // Days come with the zone whose days they are, and a zone only with days.
    expect(entry.timeZone === undefined).toBe(entry.days === undefined);
    for (const day of entry.days ?? []) expect(WEEKDAYS).toContain(day);
    if (entry.timeZone) expect(() => new Intl.DateTimeFormat('en-GB', { timeZone: entry.timeZone })).not.toThrow();
    expect(Date.parse(`${entry.checked}T00:00:00Z`)).toBeLessThanOrEqual(Date.now());
    for (const id of entry.systems) {
      expect(providerKeyForSystemId(id), id).toBeTruthy();
      const system = systems.get(id);
      if (system) {
        // Tax comes on top where the country's prices are given before it.
        expect(entry.plus_tax, id).toBe(PRICES_BEFORE_TAX.has(system.country));
      } else {
        // Not in a country catalog: a Swiss system from sharedmobility.ch, such as bird-zurich, bolt_zurich or voiscooters.com.
        expect(id, `${id} is in no catalog`).toMatch(/^[a-z]+[-_][a-z-]+$|^voiscooters\.com$/);
        expect(entry.currency).toBe('CHF');
        expect(entry.plus_tax).toBe(false);
      }
    }
  });

  const luup = (id: string, lat: number, lng: number, vehicle_type?: 'ebike', area?: string) => {
    const vehicle: Vehicle = { provider: 'luup', vehicle_id: `${id}:station:port:1`, lat, lng, battery: null, range_m: null,
      deep_link: null, distance_m: null, ...vehicle_type && { vehicle_type } };
    const [{ pricing }] = withListedPricing({ id }, [vehicle], at('2026-12-27T00:00:00Z'), area);
    expect(pricing, id).toMatchObject({ currency: 'JPY', unlock_fee_minor_units: 5000, listed_on: expect.any(String) });
    expect(formatRidePrice(pricing!.unlock_fee_minor_units, 'JPY', 'en', 'US')).toBe('¥50');
    return formatRidePrice(pricing!.minute_fee_minor_units, 'JPY', 'en', 'US');
  };

  it.each([undefined, 'ebike'] as const)("gives LUUP's scooters and e-bikes their town's price, in whole yen: 25 a minute in Tokyo, 20 in Osaka, 15 elsewhere (%s)", kind => {
    const { luup_jp_shibuya: tokyo, luup_jp_osaka: osaka, ...others } = Object.fromEntries(REGIONAL_SCOOTER_SYSTEMS
      .filter(system => system.provider === 'luup').map(({ id, center: [lat, lng] }) => [id, luup(id, lat, lng, kind)]));
    expect([tokyo, osaka]).toEqual(['¥25', '¥20']);
    expect(Object.keys(others)).toHaveLength(17);
    expect(new Set(Object.values(others))).toEqual(new Set(['¥15']));
  });

  it.each([undefined, 'ebike'] as const)("keeps LUUP's lower price for the ports it says are in its region of Tokyo's east (%s)", kind => {
    // At Nishiarai Station, on the far bank of the Arakawa: the place alone never gives the lower price.
    const tokyo = (area?: string) => luup('luup_jp_shibuya', 35.7774, 139.7903, kind, area);
    expect([tokyo('tokyo-east'), tokyo('shibuya'), tokyo()]).toEqual(['¥15', '¥25', '¥25']);
  });

  it('gives each system at most one price for the whole of it, for each kind of vehicle', () => {
    const whole = LISTED_PRICES.filter(entry => !entry.bounds && !entry.area && !entry.days)
      .flatMap(entry => entry.systems.map(system => `${system} ${entry.vehicle_type ?? 'scooter'}`));
    expect(whole.length).toBe(new Set(whole).size);
  });
});
