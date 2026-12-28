import { describe, expect, it } from 'vitest';
import { PROVIDER_KEYS } from '@/generated/providers';
import { DEPARTED_AREAS, FAREWELL_DAYS, departedProvidersForViewport, farewellHolds, feedLeft, type DepartedArea } from '@/lib/departedProviders';
import { withUnsupported } from '@/lib/unsupportedProviders';
import type { ScooterResponse } from '@/lib/types';

const ZURICH = { south: 47.36, north: 47.39, west: 8.52, east: 8.57 };
const KLOTEN = { south: 47.445, north: 47.46, west: 8.57, east: 8.6 };
const BASEL = { south: 47.55, north: 47.57, west: 7.58, east: 7.61 };
const ROME = { south: 41.88, north: 41.91, west: 12.47, east: 12.51 };
const BRUXELLES = { south: 50.835, north: 50.86, west: 4.33, east: 4.38 };
const DAY = 86_400_000;
const at = (date: string) => Date.parse(`${date}T12:00:00Z`);

const answer = (): Pick<ScooterResponse, 'meta'> => ({
  meta: { generatedAt: '2026-12-15T12:00:00.000Z', partial: false, stale: false, failedSources: [], sources: {}, truncated: false,
    totalVehicles: 0, mode: 'vehicles', zoom: 15 },
});

describe('the providers gone from a town', () => {
  it('lists each town with its provider, the day it left, a source and bounds a view can meet', () => {
    expect(FAREWELL_DAYS).toBe(30);
    expect(new Set(DEPARTED_AREAS.map(area => area.id)).size).toBe(DEPARTED_AREAS.length);
    for (const area of DEPARTED_AREAS) {
      expect(PROVIDER_KEYS).toContain(area.provider);
      expect(area.left).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(area.checked).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(area.source).toMatch(/^https:\/\//);
      expect(area.city.trim()).not.toBe('');
      expect(area.bounds.south).toBeLessThan(area.bounds.north);
      expect(area.bounds.west).toBeLessThan(area.bounds.east);
    }
  });

  it('takes a feed for that of a town its operator has left from that day on, unless its bikes stay', () => {
    const area = (id: string, left: string, bikesStay?: boolean): DepartedArea => ({ id, provider: 'spin', city: 'Rome', country: 'IT', bounds: ROME,
      left, source: 'https://example.com', checked: left, ...(bikesStay ? { bikesStay } : {}) });
    const areas = [area('spin_us_san_francisco', '2026-12-01'), area('dott_be_bruxelles', '2026-12-18', true)];
    const left = (id: string, day: string) => feedLeft(id, at(day), areas);
    expect(left('us:spin_us_san_francisco', '2026-11-30')).toBe(false);
    expect(left('us:spin_us_san_francisco', '2026-12-01')).toBe(true);
    // Past the month the map lists it as gone, while its feed is still read.
    expect(left('us:spin_us_san_francisco', '2027-01-20')).toBe(true);
    expect(left('us:lime_us_san_francisco', '2026-12-24')).toBe(false);
    expect(left('belgium:dott_be_bruxelles', '2026-12-24')).toBe(false);
  });

  it('names Bird in Zürich and Kloten for about a month from 7 December 2026, the day it left', () => {
    expect(departedProvidersForViewport(ZURICH, at('2026-12-15'))).toEqual([{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }]);
    expect(departedProvidersForViewport(KLOTEN, at('2026-12-15'))).toEqual([{ provider: 'bird', city: 'Kloten', left: '2026-12-07' }]);
    // Not before it left, nor after its month.
    expect(departedProvidersForViewport(ZURICH, at('2026-12-06'))).toEqual([]);
    expect(departedProvidersForViewport(ZURICH, Date.parse('2027-01-05T23:59:59Z'))).toHaveLength(1);
    expect(departedProvidersForViewport(ZURICH, Date.parse('2027-01-06T00:00:00Z'))).toEqual([]);
    // Scooters' alone.
    expect(departedProvidersForViewport(ZURICH, at('2026-12-15'), new Set(['bike']))).toEqual([]);
    expect(departedProvidersForViewport(ZURICH, at('2026-12-15'), new Set(['scooter', 'bike']))).toHaveLength(1);
  });

  it('names nobody where the provider still runs, as Bird in Basel', () => {
    expect(departedProvidersForViewport(BASEL, at('2026-12-15'))).toEqual([]);
    // Even with a departure of Bird's listed over Basel, where its feed is still read.
    const area: DepartedArea = { id: 'bird-test', provider: 'bird', city: 'Basel', country: 'CH', bounds: BASEL, left: '2026-12-10',
      source: 'https://example.com', checked: '2026-12-15' };
    expect(departedProvidersForViewport(BASEL, at('2026-12-15'), undefined, [area])).toEqual([]);
  });

  it('names Dott in Bruxelles, whose feed is still read for its e-bikes, from 18 December 2026, the day its scooters went', () => {
    expect(departedProvidersForViewport(BRUXELLES, at('2026-12-21')))
      .toEqual([{ provider: 'dott', city: 'Bruxelles', left: '2026-12-18', bikesStay: true }]);
    expect(departedProvidersForViewport(BRUXELLES, at('2026-12-17'))).toEqual([]);
    expect(departedProvidersForViewport(BRUXELLES, Date.parse('2027-01-17T00:00:00Z')).map(({ provider }) => provider)).toEqual(['bolt']);
    // Its e-bikes stay: a view of bikes alone names nobody gone.
    expect(departedProvidersForViewport(BRUXELLES, at('2026-12-21'), new Set(['bike']))).toEqual([]);
  });

  it('names Spin and Voi, whose feeds were retired on 22 December 2026, for the rest of their month, and not Zeus in Neustadt, whose month was over', () => {
    const about = (lat: number, lng: number) => ({ south: lat - 0.01, north: lat + 0.01, west: lng - 0.01, east: lng + 0.01 });
    const day = at('2026-12-22');
    for (const [provider, city, left, box] of [
      ['spin', 'Minneapolis', '2026-11-30', about(44.9778, -93.265)], ['spin', 'St. Paul', '2026-11-30', about(44.9537, -93.09)],
      ['spin', 'St. George', '2026-11-30', about(37.0965, -113.5684)], ['spin', 'Salt Lake City', '2026-12-01', about(40.7646, -111.8421)],
      ['voi', 'Gävle', '2026-11-29', about(60.67245, 17.11683)],
    ] as const) {
      expect(departedProvidersForViewport(box, day), city).toEqual([{ provider, city, left }]);
      expect(departedProvidersForViewport(box, at('2027-01-01')), city).toEqual([]);
    }
    expect(departedProvidersForViewport(about(49.3501, 8.1389), day)).toEqual([]);
  });

  it('says that Dott has gone from Gladbeck, whose free-floating scooters end before the city\'s stations begin, and not from the towns around', () => {
    const phone = (lat: number, lng: number) => ({ south: lat - 0.05, north: lat + 0.05, west: lng - 0.0335, east: lng + 0.0335 });
    const gone = [{ provider: 'dott', city: 'Gladbeck', left: '2026-12-24' }];
    expect(departedProvidersForViewport(phone(51.5683, 6.999), at('2026-12-23'))).toEqual([]);
    expect(departedProvidersForViewport(phone(51.5683, 6.999), at('2026-12-30'))).toEqual(gone);
    expect(departedProvidersForViewport(phone(51.5683, 6.999), at('2027-01-25'))).toEqual([]);
    // Herten and Recklinghausen, where Dott goes on.
    for (const [lat, lng] of [[51.5942, 7.1386], [51.6141, 7.1979]]) expect(departedProvidersForViewport(phone(lat, lng), at('2026-12-30'))).toEqual([]);
  });

  it('names Bird in its 27 towns emptied since 28 November 2026 until they are read again on 4 January', () => {
    const phone = (lat: number, lng: number) => ({ south: lat - 0.05, north: lat + 0.05, west: lng - 0.0335, east: lng + 0.0335 });
    const towns = [
      ['Agen', '2026-12-01', 44.2033, 0.6163], ['Ajaccio', '2026-12-03', 41.9192, 8.7386], ['Blois', '2026-12-02', 47.5861, 1.3359],
      ['Châlons-en-Champagne', '2026-12-02', 48.9566, 4.3523], ['Laval', '2026-12-06', 48.0706, -0.7733],
      ['Vichy', '2026-12-03', 46.1278, 3.4266], ['Cascais', '2026-12-04', 38.6969, -9.4204], ['Covilhã', '2026-12-01', 40.2806, -7.5045],
      ['Maia', '2026-12-01', 41.233, -8.6222], ['Olhão', '2026-12-04', 37.027, -7.8411], ['Portimão', '2026-12-07', 37.1376, -8.5368],
      ['St. Louis', '2026-11-28', 38.627, -90.1994], ['Ogden', '2026-12-01', 41.2226, -111.97166],
      // Where others rent too: Bird stood there with 0 until 25 December, or with a warning that its data failed. From the centres of
      // Mesa and Scottsdale a phone's view reaches Tempe, where Bird still rents, so theirs are a little east and north of them.
      ['Long Beach', '2026-11-30', 33.76696, -118.18923], ['Santa Monica', '2026-11-30', 34.0195, -118.4912],
      ['Culver City', '2026-11-28', 34.0211, -118.3965], ['Sacramento', '2026-11-30', 38.58157, -121.4944],
      ['Mesa', '2026-11-30', 33.41272, -111.83], ['Scottsdale', '2026-11-30', 33.56, -111.92567],
      ['Yonkers', '2026-12-21', 40.93121, -73.89875], ['Innsbruck', '2026-12-01', 47.2651, 11.3988],
      ['Coimbra', '2026-12-02', 40.2112, -8.4291], ['Lisboa', '2026-12-07', 38.7078, -9.1366],
      ['Almada', '2026-12-05', 38.6831, -9.1576], ['Porto', '2026-12-06', 41.1502, -8.6103],
      ['Matosinhos', '2026-12-04', 41.1807, -8.6822], ['Oeiras', '2026-12-10', 38.6926, -9.3123],
    ] as const;
    // Spin left Santa Monica too.
    const birdGone = (lat: number, lng: number, now: number) => departedProvidersForViewport(phone(lat, lng), now).filter(gone => gone.provider === 'bird');
    for (const [city, left, lat, lng] of towns) {
      for (const now of [at('2026-12-25'), Date.parse('2027-01-04T23:59:59Z')]) {
        expect(birdGone(lat, lng, now), city).toEqual([{ provider: 'bird', city, left }]);
      }
      expect(birdGone(lat, lng, Date.parse('2027-01-05T00:00:00Z')), city).toEqual([]);
    }
    expect(DEPARTED_AREAS.filter(area => area.until && !OVER_NEW_YEAR[area.id] && area.id !== 'bird_fr_cherbourg').map(area => area.city)).toEqual(towns.map(([city]) => city));
  });

  // Their emptied feeds are read until then: thirty days would have ended on 31 December, and left them at 0 without a word.
  const OVER_NEW_YEAR: Record<string, [until: string, lat: number, lng: number]> = {
    bird_us_dallas: ['2027-01-04', 32.7767, -96.797], bird_us_los_angeles: ['2027-01-04', 34.0522, -118.2437],
    bird_us_new_york: ['2027-01-04', 40.8448, -73.8648], bird_it_rome: ['2027-01-15', 41.8967, 12.4822],
    spin_us_san_francisco: ['2027-01-04', 37.7793, -122.4193], spin_us_app_santa_monica: ['2027-01-04', 34.0195, -118.4912],
    spin_us_app_sdsu: ['2027-01-04', 32.7757, -117.0719], spin_us_san_diego: ['2027-01-04', 32.8801, -117.234],
    spin_us_davis: ['2027-01-04', 38.5449, -121.7405],
  };

  it('says that Bird has left Cherbourg, whose last scooter stayed in its feed until 24 December', () => {
    const view = { south: 49.5924, north: 49.6924, west: -1.6579, east: -1.5909 };
    for (const now of [at('2026-12-28'), Date.parse('2027-01-13T23:59:59Z')]) {
      expect(departedProvidersForViewport(view, now)).toEqual([{ provider: 'bird', city: 'Cherbourg-en-Cotentin', left: '2026-12-01' }]);
    }
    expect(departedProvidersForViewport(view, Date.parse('2027-01-14T00:00:00Z'))).toEqual([]);
  });

  it('names Bird and Spin in nine places they left on 1 December until their feeds come out, over New Year too', () => {
    for (const [id, [until, lat, lng]] of Object.entries(OVER_NEW_YEAR)) {
      const area = DEPARTED_AREAS.find(entry => entry.id === id)!;
      const named = (now: number) => departedProvidersForViewport({ south: lat - 0.05, north: lat + 0.05, west: lng - 0.0335, east: lng + 0.0335 }, now)
        .some(gone => gone.provider === area.provider && gone.left === '2026-12-01');
      expect([area.until, named(at('2027-01-02')), named(Date.parse(`${until}T23:59:59Z`))], id).toEqual([until, true, true]);
      expect(named(Date.parse(`${until}T23:59:59Z`) + 1000), id).toBe(false);
    }
  });

  it('says that Dott still rents bikes in Bruxelles, as Bolt will, and of no operator that left its town', () => {
    expect(DEPARTED_AREAS.filter(area => area.bikesStay).map(area => area.id)).toEqual(['dott_be_bruxelles', 'lime_il_tel_aviv-holon', 'bolt_be_bruxelles']);
    expect(withUnsupported(answer(), BRUXELLES, undefined, at('2026-12-21')).meta.departed).toMatchObject([{ provider: 'dott', bikesStay: true }]);
    for (const box of [ZURICH, ROME]) {
      expect(withUnsupported(answer(), box, undefined, at('2026-12-15')).meta.departed![0]).not.toHaveProperty('bikesStay');
    }
    // Bolt from the ban on shared scooters of 1 January 2027; the map shows its last scooters for as long as any are in view.
    expect(departedProvidersForViewport(BRUXELLES, at('2027-01-02'))).toEqual([
      { provider: 'bolt', city: 'Bruxelles', left: '2027-01-01', bikesStay: true },
      { provider: 'dott', city: 'Bruxelles', left: '2026-12-18', bikesStay: true },
    ]);
  });

  it('names those whose permits end with 2026 from 1 January 2027 on, not a day before, and in Holon alone of the towns their feeds cover', () => {
    const phone = (lat: number, lng: number) => ({ south: lat - 0.01, north: lat + 0.01, west: lng - 0.005, east: lng + 0.005 });
    const HOLON = phone(32.0193, 34.7804);
    const gone = (box: typeof HOLON, now: number) => departedProvidersForViewport(box, now).map(({ provider, city, bikesStay }) => [provider, city, bikesStay]);
    for (const [box, named] of [
      [phone(27.9506, -82.4572), [['spin', 'Tampa', undefined]]], [phone(59.8586, 17.6387), [['lime', 'Uppsala', undefined]]],
      [HOLON, [['lime', 'Holon', true], ['bird', 'Holon', undefined], ['dott', 'Holon', undefined]]],
    ] as const) {
      expect(gone(box, Date.parse('2026-12-31T23:59:59Z'))).toEqual([]);
      expect(gone(box, Date.parse('2027-01-01T00:00:00Z')).toSorted()).toEqual([...named].toSorted());
      expect(gone(box, Date.parse('2027-01-31T00:00:00Z'))).toEqual([]);
    }
    // Tel Aviv, Bat Yam and Rishon LeZion keep them, and their zones.
    for (const [lat, lng] of [[32.0853, 34.7818], [32.0155, 34.7505], [32.024, 34.752], [31.9636, 34.8101]]) expect(gone(phone(lat, lng), at('2027-01-02'))).toEqual([]);
    expect(['israel:lime_il_tel_aviv', 'israel:dott_il_tel_aviv', 'israel:bird_il_israel'].filter(id => feedLeft(id, at('2027-01-02')))).toEqual([]);
    expect(['us:spin_us_tampa', 'sweden:lime_se_uppsala', 'belgium:bolt_be_bruxelles'].filter(id => feedLeft(id, at('2027-01-02')))).toEqual(['us:spin_us_tampa', 'sweden:lime_se_uppsala']);
  });

  it('names the town nearest the view\'s centre where a view meets two', () => {
    const wide = { south: 47.3, north: 47.5, west: 8.45, east: 8.65 };
    expect(departedProvidersForViewport(wide, at('2026-12-15'))).toEqual([{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }]);
    expect(departedProvidersForViewport(ROME, at('2026-12-15'))).toEqual([{ provider: 'bird', city: 'Roma', left: '2026-12-01' }]);
  });

  it('names nobody in a view of a neighbour\'s town the area\'s box reaches, where the provider never ran', () => {
    // A phone's view on a town's centre, at the zoom a chosen town opens at.
    const phone = (lat: number, lng: number) => ({ south: lat - 0.05, north: lat + 0.05, west: lng - 0.0335, east: lng + 0.0335 });
    const day = at('2026-12-21');
    for (const [lat, lng] of [[47.499, 8.7241], [47.34, 8.72], [47.2297, 8.6722]]) {
      expect(departedProvidersForViewport(phone(lat, lng), day)).toEqual([]);
    }
    expect(departedProvidersForViewport(phone(47.3769, 8.5417), day)).toEqual([{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }]);
    // Streets of Zürich with no town's centre in view, and the Bronx, which the area names New York.
    expect(departedProvidersForViewport({ south: 47.385, north: 47.395, west: 8.51, east: 8.52 }, day)).toHaveLength(1);
    expect(departedProvidersForViewport(phone(40.84, -73.87), day)).toEqual([{ provider: 'bird', city: 'New York', left: '2026-12-01' }]);
  });

  it('holds the window from the start of the day it left, in UTC', () => {
    const area = { left: '2026-12-07' };
    expect(farewellHolds(area, Date.parse('2026-12-06T23:59:59Z'))).toBe(false);
    expect(farewellHolds(area, Date.parse('2026-12-07T00:00:00Z'))).toBe(true);
    expect(farewellHolds(area, Date.parse('2026-12-07T00:00:00Z') + 30 * DAY - 1)).toBe(true);
    expect(farewellHolds(area, Date.parse('2026-12-07T00:00:00Z') + 30 * DAY)).toBe(false);
    // Or to the end of the day the area says, shorter or longer.
    for (const until of ['2026-12-20', '2027-01-20']) {
      expect(farewellHolds({ ...area, until }, Date.parse(`${until}T23:59:59Z`))).toBe(true);
      expect(farewellHolds({ ...area, until }, Date.parse(`${until}T00:00:00Z`) + DAY)).toBe(false);
    }
  });

  it('adds them to an answer as meta.departed, with no failed source the apps built before would read as a provider down', () => {
    const zurich = withUnsupported(answer(), ZURICH, undefined, at('2026-12-15'));
    expect(zurich.meta.departed).toEqual([{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }]);
    expect(zurich.meta.failedSources).toEqual([]);
    expect(zurich.meta.partial).toBe(false);
    expect(withUnsupported(answer(), ZURICH, new Set(['bike']), at('2026-12-15')).meta).not.toHaveProperty('departed');
  });
});
