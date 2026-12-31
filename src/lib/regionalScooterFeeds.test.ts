import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { skippedSources } from '@/lib/scooterSources';
import { discoveredFeedUrl, fetchScooters, independentCollectableFeeds } from './scooterFeeds';
import { upstreamJsonCache } from './upstreamJsonCache';
import { REGIONAL_SCOOTER_SYSTEMS, REGIONAL_SCOOTER_CITIES, regionalCityId, searchRegionalScooterCities, serviceAreas } from './regionalScooterSystems';
import { providersForViewport } from './catalogCoverage';
import { normalizeParkingLocations } from './parking';
import { buildCityOverview, querySnapshot, type FeedSnapshot } from './scooterSnapshots';
import { boundsContainPoint } from './geo';
import { activeSeasonalPause, feedPaused, providersOnBreak, springPaused } from './seasonalPauses';
import { systemServesPoint } from './townOutlines';

const berlin = { south: 52.49, north: 52.55, west: 13.37, east: 13.44 };
const rome = { south: 41.88, north: 41.93, west: 12.46, east: 12.53 };
const response = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => upstreamJsonCache.clear());
afterEach(() => { upstreamJsonCache.clear(); vi.unstubAllGlobals(); });

const town = (name: string) => REGIONAL_SCOOTER_CITIES.find(city => city.city === name)!;

describe('German and Italian scooter coverage', () => {
  it.each([['Munich', 'München, Germany'], ['Muenchen Deutschland', 'München, Germany'],
    ['Koln', 'Köln, Germany'], ['Rome', 'Roma, Italy'], ['Roma Italia', 'Roma, Italy'], ['Naples', 'Napoli, Italy'],
    ['Neapel', 'Napoli, Italy'], ['Palerme', 'Palermo, Italy'], ['Uppsala Sverige', 'Uppsala, Sweden'], ['Upsala', 'Uppsala, Sweden'],
    ['Kiiruna', 'Kiruna, Sweden'], ['Giron', 'Kiruna, Sweden'], ['Riga', 'Rīga, Latvia'], ['Riga Latvija', 'Rīga, Latvia'],
    ['Rīga Lettland', 'Rīga, Latvia'],
    ['Oswiecim', 'Oświęcim, Poland'], ['Knurow', 'Knurów, Poland'],
    ['Wrzesnia', 'Września, Poland'], ['Września Polska', 'Września, Poland'],
    ['Egilsstadir', 'Egilsstaðir, Iceland'], ['Egilstadir Island', 'Egilsstaðir, Iceland'], ['Fellabaer', 'Egilsstaðir, Iceland'],
    ['Hveragerdi', 'Hveragerði, Iceland'], ['Hveragerði Ísland', 'Hveragerði, Iceland'], ['Pecs', 'Pécs, Hungary'], ['Pécs Magyarország', 'Pécs, Hungary'],
    ['Fünfkirchen', 'Pécs, Hungary'], ['Funfkirchen Ungarn', 'Pécs, Hungary'], ['Békéscsaba', 'Békéscsaba, Hungary'],
    ['Bekescsaba Magyarország', 'Békéscsaba, Hungary'], ['Békešská Čaba', 'Békéscsaba, Hungary'],
    ['Bekesska Caba Ungarn', 'Békéscsaba, Hungary'], ['Faliraki', 'Faliraki, Greece'],
    ['Φαληράκι', 'Faliraki, Greece'], ['Rhodes', 'Rhodes, Greece'], ['Rodos Ellada', 'Rhodes, Greece'], ['Ρόδος', 'Rhodes, Greece'],
    ['ΡΟΔΟΣ', 'Rhodes, Greece'], ['Ροδος Ελλάδα', 'Rhodes, Greece'], ['Ialysos', 'Ialysos, Greece'], ['Ιαλυσός', 'Ialysos, Greece'],
    ['Kremasti', 'Ialysos, Greece'], ['Afandou', 'Afantou, Greece'], ['Kolympia Hellas', 'Kolymbia, Greece'],
    ['Kos', 'Kos, Greece'], ['Κως', 'Kos, Greece'], ['Psalidi', 'Kos, Greece'], ['Rethymno', 'Rethymno, Greece'],
    ['Ρέθυμνο', 'Rethymno, Greece'], ['Rethimno Griechenland', 'Rethymno, Greece'], ['Zakynthos', 'Zakynthos, Greece'],
    ['Zante Grèce', 'Zakynthos, Greece'], ['Ζάκυνθος', 'Zakynthos, Greece'], ['Piraeus', 'Piraeus, Greece'], ['Pireas', 'Piraeus, Greece'],
    ['Peiraias Hellas', 'Piraeus, Greece'], ['Πειραιάς', 'Piraeus, Greece'], ['Πειραια', 'Piraeus, Greece'],
    ['Argostoli', 'Argostoli, Greece'], ['Αργοστόλι', 'Argostoli, Greece'], ['Kefalonia', 'Argostoli, Greece'],
    ['Cephalonia Griechenland', 'Argostoli, Greece'], ['Κεφαλονιά', 'Argostoli, Greece'], ['Kefallonia Grèce', 'Argostoli, Greece'],
    ['Ioannina', 'Ioannina, Greece'], ['Giannena', 'Ioannina, Greece'], ['Ιωάννινα', 'Ioannina, Greece'], ['Γιάννενα', 'Ioannina, Greece'],
    ['Paphos', 'Paphos, Cyprus'], ['Pafos', 'Paphos, Cyprus'], ['Πάφος', 'Paphos, Cyprus'], ['ΠΑΦΟΣ', 'Paphos, Cyprus'],
    ['Pafos Kıbrıs', 'Paphos, Cyprus'], ['Paphos Zypern', 'Paphos, Cyprus'], ['Limassol', 'Limassol, Cyprus'],
    ['Lemesos', 'Limassol, Cyprus'], ['Λεμεσός', 'Limassol, Cyprus'], ['Λεμεσος Κύπρος', 'Limassol, Cyprus'],
    ['Limassol Kibris', 'Limassol, Cyprus'], ['Lemesos Kypros', 'Limassol, Cyprus'], ['Limassol Chypre', 'Limassol, Cyprus'],
    ['Mariehamn', 'Mariehamn, Finland'], ['Maarianhamina', 'Mariehamn, Finland'], ['Mariehamn Suomi', 'Mariehamn, Finland'],
    ['Maarianhamina Finnland', 'Mariehamn, Finland'], ['Åland', 'Mariehamn, Finland'], ['Aland Finlande', 'Mariehamn, Finland'],
    ['Ahvenanmaa Suomi', 'Mariehamn, Finland'], ['Rijeka', 'Rijeka, Croatia'], ['Fiume', 'Rijeka, Croatia'],
    ['Rijeka Hrvatska', 'Rijeka, Croatia'], ['Fiume Croazia', 'Rijeka, Croatia'], ['Rijeka Kroatien', 'Rijeka, Croatia'],
    ['Rijeka Croacia', 'Rijeka, Croatia'],
    ['Ostend', 'Oostende, Belgium'], ['Ostende Belgique', 'Oostende, Belgium'],
    ['Bredene', 'Oostende, Belgium'], ['Mechelen', 'Mechelen, Belgium'], ['Malines Belgique', 'Mechelen, Belgium'],
    ['Blankenberge', 'Blankenberge, Belgium'], ['Sint-Niklaas', 'Sint-Niklaas, Belgium'], ['Saint-Nicolas Belgique', 'Sint-Niklaas, Belgium'],
    ['Liège', 'Liège, Belgium'], ['Liege', 'Liège, Belgium'], ['Luik België', 'Liège, Belgium'], ['Lüttich', 'Liège, Belgium'],
    ['Liegi Belgio', 'Liège, Belgium'], ['Herstal', 'Herstal, Belgium'],
    ['Puerto del Carmen', 'Puerto del Carmen, Spain'], ['Tias', 'Puerto del Carmen, Spain'], ['Lanzarote Spain', 'Puerto del Carmen, Spain'], ['Catania', 'Catania, Italy'],
    ['Corralejo', 'Corralejo, Spain'], ['La Oliva España', 'Corralejo, Spain'], ['Altea', 'Altea, Spain'], ['Albir', 'L\'Albir, Spain'],
    ['El Albir Spain', 'L\'Albir, Spain'], ['Alfaz del Pi', 'L\'Alfàs del Pi, Spain'], ['L\'Alfas del Pi', 'L\'Alfàs del Pi, Spain'],
    ['La Nucia', 'La Nucía, Spain'], ['Polop', 'La Nucía, Spain'], ['La Mata', 'Torrevieja, Spain'],
    ['Frekhaug', 'Knarvik, Norway'],
    ['Catane Italie', 'Catania, Italy'], ['Kyiv', 'Kyiv, Ukraine'], ['Kiev', 'Kyiv, Ukraine'], ['Kiew Ukraine', 'Kyiv, Ukraine'],
    ['Київ', 'Kyiv, Ukraine'], ['Київ Україна', 'Kyiv, Ukraine'], ['Киев', 'Kyiv, Ukraine'], ['Kyiv Ucraina', 'Kyiv, Ukraine']])('finds %s', (query, name) => {
    expect(searchRegionalScooterCities(query)[0].display_name).toBe(name);
  });
  it('does not silently ignore a conflicting country or expose the aggregate feed as a city', () => {
    expect(searchRegionalScooterCities('Berlin Italy')).toEqual([]);
    expect(searchRegionalScooterCities('Germany')).toEqual([]);
    expect(searchRegionalScooterCities('Pforzheim')[0].display_name).toBe('Pforzheim, Germany');
    expect(REGIONAL_SCOOTER_CITIES.some(city => city.city === 'Baden-Württemberg')).toBe(false);
  });
  it('keeps reviewed IDs, coordinates and country membership consistent', () => {
    expect(new Set(REGIONAL_SCOOTER_SYSTEMS.map(system => system.id)).size).toBe(REGIONAL_SCOOTER_SYSTEMS.length);
    const areas = REGIONAL_SCOOTER_SYSTEMS.flatMap(system => serviceAreas(system).map(area => ({ system, area, town: regionalCityId(system, area) })));
    // The areas of each town by centre: most of the 21,800 do not hold their own, and searching all of them for each
    // took 0.6 s alone and past 5 s with two full runs at once (28 November).
    const sharing = new Map<string, typeof areas>();
    for (const entry of areas) {
      const key = `${entry.town} ${entry.area.center.join()}`;
      const list = sharing.get(key);
      if (list) list.push(entry); else sharing.set(key, [entry]);
    }
    for (const { system, area, town } of areas) {
      // An area at the edge of a town, as Ryde Stavanger's in Sandnes, at Forus, gives the
      // centre that the town's main area gives and holds.
      const centred = boundsContainPoint(area.bounds, ...area.center) || sharing.get(`${town} ${area.center.join()}`)!
        .some(other => boundsContainPoint(other.area.bounds, ...area.center));
      expect(centred, `${system.id}: ${area.city}`).toBe(true);
      expect(system.id).toContain(`_${system.country.toLowerCase()}_`);
    }
  });
  it.each([
    { id: 'dott_de_berlin', bounds: berlin, country: 'germany', v3: false },
    { id: 'bird_it_rome', bounds: rome, country: 'italy', v3: false },
    { id: 'hopp_se_kiruna', bounds: { south: 67.84, north: 67.86, west: 20.22, east: 20.3 }, country: 'sweden', v3: false },
    { id: 'bolt_de_karlsruhe', bounds: { south: 49, north: 49.02, west: 8.39, east: 8.42 }, country: 'germany', v3: true },
    { id: 'ride_mobility_lv_riga', bounds: { south: 56.94, north: 56.96, west: 24.1, east: 24.13 }, country: 'latvia', v3: true },
    // Zeus's own feeds call its standing scooters electric_assist.
    { id: 'zeus_de_regensburg', bounds: { south: 49.01, north: 49.02, west: 12.09, east: 12.11 }, country: 'germany', v3: false,
      propulsion: 'electric_assist' },
  ])('reads $id without unrelated country requests', async ({ id, bounds, country, v3, propulsion = 'electric' }) => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!;
    const base = new URL('.', system.discoveryUrl).toString();
    const statusName = v3 ? 'vehicle_status' : 'free_bike_status';
    const vehicle = { [v3 ? 'vehicle_id' : 'bike_id']: 'test', vehicle_type_id: 'scooter',
      lat: (bounds.south + bounds.north) / 2, lon: (bounds.west + bounds.east) / 2, current_fuel_percent: 0.72 };
    const fetchMock = vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) {
        const feeds = ['vehicle_types', statusName].map(name => ({ name, url: `${base}${name}.json` }));
        return response({ data: v3 ? { feeds } : { en: { feeds } } });
      }
      if (url === `${base}vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'scooter', form_factor: v3 ? 'scooter_standing' : 'scooter', propulsion_type: propulsion },
        { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'electric_assist' },
      ] } });
      if (url === `${base}${statusName}.json`) return response({ last_updated: v3 ? new Date().toISOString() : Date.now() / 1000,
        data: { [v3 ? 'vehicles' : 'bikes']: [vehicle, { ...vehicle, [v3 ? 'vehicle_id' : 'bike_id']: 'test-bike', vehicle_type_id: 'bike' },
          { ...vehicle, is_reserved: true }, { ...vehicle, lat: 0 }] } });
      throw new Error(`Unexpected upstream ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchScooters({ bounds, minBattery: 50, providers: new Set([system.provider]) });
    expect(result.vehicles).toHaveLength(1);
    expect(result.vehicles[0]).toMatchObject({ provider: system.provider, battery: 72 });
    expect(result.meta.sources).toEqual({ ...skippedSources(), [country]: 'fresh' });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    // The e-bike beside it is given only to a request asking for bikes, whatever the battery minimum.
    const both = await fetchScooters({ bounds, minBattery: 50, providers: new Set([system.provider]),
      vehicleKinds: new Set(['scooter', 'bike']) });
    expect(both.vehicles.map(vehicle => vehicle.vehicle_type ?? 'scooter').sort()).toEqual(['ebike', 'scooter']);
  });
  it('shows Voi\'s Oslo scooters minutes after the night ban, though the types it listed during the ban had no scooter', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      vi.setSystemTime(new Date('2026-10-17T02:50:00Z'));
      const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'voi_no_oslo')!;
      const base = new URL('.', system.discoveryUrl).toString();
      const bike = { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'electric_assist' };
      const scooter = { vehicle_type_id: 'scooter', form_factor: 'scooter_standing', propulsion_type: 'electric' };
      let banned = true;
      const fetchMock = vi.fn(async (url: string) => {
        if (url === system.discoveryUrl) return response({ version: '3.0', data: { feeds: ['vehicle_types', 'vehicle_status']
          .map(name => ({ name, url: `${base}${name}` })) } });
        if (url === `${base}vehicle_types`) return response({ version: '3.0', data: { vehicle_types: banned ? [bike] : [bike, scooter] } });
        if (url === `${base}vehicle_status`) return response({ last_updated: new Date().toISOString(), version: '3.0', data: {
          vehicles: banned ? [] : [{ vehicle_id: 'v1', vehicle_type_id: 'scooter', lat: 59.915, lon: 10.75, current_fuel_percent: 0.8 }] } });
        throw new Error(`Unexpected upstream ${url}`);
      });
      vi.stubGlobal('fetch', fetchMock);
      const oslo = () => fetchScooters({ bounds: { south: 59.91, north: 59.92, west: 10.74, east: 10.76 }, minBattery: 0,
        providers: new Set(['voi']) });
      const typeRequests = () => fetchMock.mock.calls.filter(([url]) => url === `${base}vehicle_types`).length;

      expect((await oslo()).vehicles).toEqual([]);
      vi.setSystemTime(new Date('2026-10-17T02:53:00Z'));
      expect((await oslo()).vehicles).toEqual([]);
      expect(typeRequests()).toBe(1);

      // 05:01 in Oslo: the ban is over, eleven minutes after the scooterless list was fetched.
      banned = false;
      vi.setSystemTime(new Date('2026-10-17T03:01:00Z'));
      expect((await oslo()).vehicles).toMatchObject([{ provider: 'voi', battery: 80 }]);
      expect(typeRequests()).toBe(2);
    } finally {
      vi.useRealTimers();
    }
  });
  it('prices each Hopp Pécs scooter from its own plan, in forints, never from the plans in other currencies', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hopp_hu_pecs')!;
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://api.hopp.bike/gbfs/hu-pecs/');
    const scooter = { bike_id: 'one', vehicle_type_id: 'vtp_120', lat: 46.072, lon: 18.229, hopp_battery_level: 46,
      pricing_plan_id: 'flt_331' };
    // Hopp's Pécs feed lists a Danish and an American plan before its own.
    const plan = (plan_id: string, currency: string, price: number, rate: number) => ({ plan_id, name: 'Hopp pricing', currency, price,
      is_taxable: false, per_min_price: [{ start: 0, interval: 1, rate }] });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}en/${name}.json` })) } } });
      if (url === `${base}en/vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'vtp_120', form_factor: 'scooter', propulsion_type: 'electric' }] } });
      if (url === `${base}en/free_bike_status.json`) return response({ last_updated: Date.now() / 1000, data: { bikes: [scooter,
        { ...scooter, bike_id: 'two', pricing_plan_id: 'flt_999' }, { ...scooter, bike_id: 'three', pricing_plan_id: undefined }] } });
      if (url === `${base}en/system_pricing_plans.json`) return response({ data: { plans: [plan('flt_426', 'DKK', 10, 2),
        plan('flt_438', 'USD', 3, 0.4), plan('flt_331', 'HUF', 272, 76)] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hopp']) });
    expect(result.meta.sources.hungary).toBe('fresh');
    expect(result.vehicles.every(vehicle => vehicle.battery === 46)).toBe(true);
    // An unknown plan or none leaves the price to Hopp's app.
    expect(Object.fromEntries(result.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.pricing ?? null]))).toEqual({
      'hopp_hu_pecs:one': { currency: 'HUF', unlock_fee_minor_units: 27_200, minute_fee_minor_units: 7_600 },
      'hopp_hu_pecs:two': null,
      'hopp_hu_pecs:three': null,
    });
  });
  it('prices Hopp\'s Greek scooters to the cent, though its feeds write 0.35 as 0.35000000000000003', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hopp_gr_kefalonia')!;
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://api.hopp.bike/gbfs/gr-kefalonia/');
    const scooter = { bike_id: 'one', vehicle_type_id: 'vtp_119', lat: 38.1754, lon: 20.4896, hopp_battery_level: 46,
      pricing_plan_id: 'flt_540', hopp_start_cost: 100, hopp_credits_per_min: 35 };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}en/${name}.json` })) } } });
      if (url === `${base}en/vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'vtp_119', form_factor: 'scooter', propulsion_type: 'electric' }] } });
      if (url === `${base}en/free_bike_status.json`) return response({ last_updated: Date.now() / 1000, data: { bikes: [scooter] } });
      // As Hopp Kefalonia publishes it.
      if (url === `${base}en/system_pricing_plans.json`) return response({ data: { plans: [{ plan_id: 'flt_540', name: 'Hopp pricing',
        description: '€1.00 to start and €0.35 per minute.', price: 1, currency: 'EUR', is_taxable: false,
        per_min_price: [{ start: 0, interval: 1, rate: 0.35000000000000003 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hopp']) });
    expect(result.meta.sources.greece).toBe('fresh');
    expect(result.vehicles).toMatchObject([{ vehicle_id: 'hopp_gr_kefalonia:one', battery: 46,
      pricing: { currency: 'EUR', unlock_fee_minor_units: 100, minute_fee_minor_units: 35 } }]);
  });
  it('prices each Hopp Limassol scooter from its own plan, EUR 1.20 or EUR 1.00 to start', async () => {
    // Hopp names the feed Hopp Cyprus; every scooter stands in Limassol.
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hopp_cy_cyprus')!;
    expect(system.city).toBe('Limassol');
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://api.hopp.bike/gbfs/cy-cyprus/');
    const scooter = { bike_id: 'one', vehicle_type_id: 'vtp_120', lat: 34.6785, lon: 33.0446, hopp_battery_level: 81,
      pricing_plan_id: 'flt_466', hopp_start_cost: 120, hopp_credits_per_min: 25 };
    // As Hopp Cyprus publishes them: two plans at EUR 1.00 to start, one at EUR 1.20.
    const plan = (plan_id: string, price: number) => ({ plan_id, name: 'Hopp pricing', description: '', price, currency: 'EUR',
      is_taxable: false, per_min_price: [{ start: 0, interval: 1, rate: 0.25 }] });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}en/${name}.json` })) } } });
      if (url === `${base}en/vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'vtp_119', form_factor: 'scooter', propulsion_type: 'electric' },
        { vehicle_type_id: 'vtp_120', form_factor: 'scooter', propulsion_type: 'electric' }] } });
      if (url === `${base}en/free_bike_status.json`) return response({ last_updated: Date.now() / 1000, data: { bikes: [scooter,
        { ...scooter, bike_id: 'two', vehicle_type_id: 'vtp_119', pricing_plan_id: 'flt_564', hopp_start_cost: 100 },
        { ...scooter, bike_id: 'three', pricing_plan_id: 'flt_470', hopp_start_cost: 100 }] } });
      if (url === `${base}en/system_pricing_plans.json`) return response({ data: { plans: [plan('flt_470', 1), plan('flt_564', 1),
        plan('flt_466', 1.2)] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hopp']) });
    expect(result.meta.sources.cyprus).toBe('fresh');
    expect(Object.fromEntries(result.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.pricing]))).toEqual({
      'hopp_cy_cyprus:one': { currency: 'EUR', unlock_fee_minor_units: 120, minute_fee_minor_units: 25 },
      'hopp_cy_cyprus:two': { currency: 'EUR', unlock_fee_minor_units: 100, minute_fee_minor_units: 25 },
      'hopp_cy_cyprus:three': { currency: 'EUR', unlock_fee_minor_units: 100, minute_fee_minor_units: 25 },
    });
  });
  it('prices each Hopp Mariehamn scooter at EUR 1.70 to start and EUR 0.42 a minute, and never shows the cars it declares', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hopp_fi_mariehamn')!;
    expect(system).toMatchObject({ country: 'FI', city: 'Mariehamn' });
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://api.hopp.bike/gbfs/fi-mariehamn/');
    const scooter = { bike_id: 'one', vehicle_type_id: 'vtp_120', lat: 60.0975, lon: 19.9346, hopp_battery_level: 71,
      pricing_plan_id: 'flt_457', hopp_start_cost: 170, hopp_credits_per_min: 42 };
    // As Hopp Mariehamn publishes them: two scooter types and two electric car types.
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}en/${name}.json` })) } } });
      if (url === `${base}en/vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'vtp_116', form_factor: 'car', propulsion_type: 'electric' },
        { vehicle_type_id: 'vtp_119', form_factor: 'scooter', propulsion_type: 'electric' },
        { vehicle_type_id: 'vtp_120', form_factor: 'scooter', propulsion_type: 'electric' },
        { vehicle_type_id: 'vtp_75', form_factor: 'car', propulsion_type: 'electric' }] } });
      if (url === `${base}en/free_bike_status.json`) return response({ last_updated: Date.now() / 1000, data: { bikes: [scooter,
        { ...scooter, bike_id: 'two', vehicle_type_id: 'vtp_119' },
        { ...scooter, bike_id: 'car', vehicle_type_id: 'vtp_116' }, { ...scooter, bike_id: 'van', vehicle_type_id: 'vtp_75' }] } });
      if (url === `${base}en/system_pricing_plans.json`) return response({ data: { plans: [{ plan_id: 'flt_457', name: 'Hopp pricing',
        description: '€1.70 to start and €0.42 per minute.', price: 1.7, currency: 'EUR', is_taxable: false,
        per_min_price: [{ start: 0, interval: 1, rate: 0.42 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hopp']) });
    expect(result.meta.sources.finland).toBe('fresh');
    expect(Object.fromEntries(result.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.pricing]))).toEqual({
      'hopp_fi_mariehamn:one': { currency: 'EUR', unlock_fee_minor_units: 170, minute_fee_minor_units: 42 },
      'hopp_fi_mariehamn:two': { currency: 'EUR', unlock_fee_minor_units: 170, minute_fee_minor_units: 42 },
    });
  });
  it('prices Beryl\'s scooters, e-bikes and bikes in Norwich each from its own pay-as-you-ride plan, which no vehicle or type names', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'beryl_gb_norwich')!;
    expect(system).toMatchObject({ country: 'GB', city: 'Norwich' });
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://beryl-gbfs-production.web.app/v2_2/Norwich/');
    const scooter = { bike_id: '69a8062d392642d1b65b2fb85830ba86', is_reserved: false, is_disabled: false, vehicle_type_id: 'scooter',
      lat: 52.639076232910156, lon: 1.2429759502410889, station_id: '1832', current_range_meters: 5000 };
    const plan = (plan_id: string, name: string, price: number, rate: number, vehicle_type_id: string) => ({ plan_id, name,
      description: name, currency: 'GBP', price, is_taxable: false, per_min_pricing: [{ start: 0, rate, interval: 1, vehicle_type_id }] });
    // As Beryl publishes them: plans for each kind of vehicle, by town number, under type ids the vehicles don't use.
    const plans = [plan('59-bike', 'Pay As You Ride', 1, 0.1, 'bike'), plan('59-ebike', 'Pay As You Ride', 1, 0.2, 'ebike'),
      plan('59-escooter', 'Pay As You Ride', 1, 0.22, 'escooter'), plan('1343-escooter', '50 Minute Bundle', 0, 0, 'escooter'),
      plan('1337-escooter', '50 Minute Bundle', 1, 0, 'escooter')];
    const fetchMock = vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}${name}.json` })) } } });
      if (url === `${base}vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'beryl_bike', form_factor: 'bicycle', propulsion_type: 'human', name: 'Beryl Bike' },
        { vehicle_type_id: 'bbe', form_factor: 'bicycle', propulsion_type: 'electric_assist', name: 'Beryl e-Bike' },
        { vehicle_type_id: 'scooter', form_factor: 'scooter', propulsion_type: 'electric', max_range_meters: 30000, name: 'Beryl e-Scooter' },
        { vehicle_type_id: 'e_cargo_bike', form_factor: 'cargo_bicycle', propulsion_type: 'electric_assist', name: 'Beryl e-Cargo Bike' }] } });
      if (url === `${base}free_bike_status.json`) return response({ last_updated: Math.floor(Date.now() / 1000), data: { bikes: [scooter,
        { ...scooter, bike_id: 'ebike', vehicle_type_id: 'bbe' }, { ...scooter, bike_id: 'bike', vehicle_type_id: 'beryl_bike' },
        { ...scooter, bike_id: 'cargo', vehicle_type_id: 'e_cargo_bike' }] } });
      if (url === `${base}system_pricing_plans.json`) return response({ data: { plans } });
      throw new Error(`Unexpected upstream ${url}`);
    });
    vi.stubGlobal('fetch', fetchMock);
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['beryl']) });
    expect(result.meta.sources.uk).toBe('fresh');
    expect(result.vehicles).toEqual([expect.objectContaining({ vehicle_id: `beryl_gb_norwich:${scooter.bike_id}`, range_m: 5000,
      pricing: { currency: 'GBP', unlock_fee_minor_units: 100, minute_fee_minor_units: 22 } })]);

    // The plan of each kind of bike, and none for a cargo bike, whose plan this town doesn't list.
    const rates = async () => {
      const { vehicles } = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['beryl']), vehicleKinds: new Set(['bike']) });
      return Object.fromEntries(vehicles.map(vehicle => [vehicle.vehicle_id?.split(':')[1], vehicle.pricing?.minute_fee_minor_units]));
    };
    expect(await rates()).toEqual({ ebike: 20, bike: 10, cargo: undefined });
    // Hereford and Bournemouth list one; Canterbury writes the name "Pay as You Ride".
    upstreamJsonCache.clear();
    plans.push(plan('59-cargo_ebike', 'Pay as You Ride', 1.5, 0.25, 'cargo_ebike'));
    expect(await rates()).toEqual({ ebike: 20, bike: 10, cargo: 25 });

    // Two such plans and the price could be either's: none is shown.
    upstreamJsonCache.clear();
    plans.push(plan('60-escooter', 'Pay As You Ride', 1.5, 0.25, 'escooter'));
    const unsure = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['beryl']) });
    expect(unsure.vehicles).toHaveLength(1);
    expect(unsure.vehicles[0].pricing).toBeUndefined();
  });
  it('prices Beryl\'s Brighton scooters, e-bikes and bikes at their weekend price at weekends, where its feed gives the weekday\'s', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'beryl_gb_brighton')!;
    const base = new URL('.', system.discoveryUrl).toString();
    const scooter = { bike_id: 'one', is_reserved: false, is_disabled: false, vehicle_type_id: 'scooter', lat: 50.8243, lon: -0.1427 };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ data: { en: { feeds: ['vehicle_types', 'free_bike_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}${name}.json` })) } } });
      if (url === `${base}vehicle_types.json`) return response({ data: { vehicle_types: [
        { vehicle_type_id: 'beryl_bike', form_factor: 'bicycle', propulsion_type: 'human', name: 'Beryl Bike' },
        { vehicle_type_id: 'bbe', form_factor: 'bicycle', propulsion_type: 'electric_assist', name: 'Beryl e-Bike' },
        { vehicle_type_id: 'scooter', form_factor: 'scooter', propulsion_type: 'electric', name: 'Beryl e-Scooter' }] } });
      if (url === `${base}free_bike_status.json`) return response({ last_updated: Math.floor(Date.now() / 1000), data: { bikes: [scooter,
        { ...scooter, bike_id: 'two', vehicle_type_id: 'bbe' }, { ...scooter, bike_id: 'three', vehicle_type_id: 'beryl_bike' }] } });
      // As Beryl's Brighton feed gives it every day.
      if (url === `${base}system_pricing_plans.json`) return response({ data: {
        plans: ([['escooter', 0.2], ['ebike', 0.14], ['bike', 0.06]] as const).map(([kind, rate]) => ({ plan_id: `1147-${kind}`, name: 'Pay As You Ride',
          currency: 'GBP', price: 1, is_taxable: false, per_min_pricing: [{ start: 0, rate, interval: 1, vehicle_type_id: kind }] })) } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      const priced = async (iso: string) => {
        vi.setSystemTime(new Date(iso));
        upstreamJsonCache.clear();
        const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['beryl']),
          vehicleKinds: new Set(['scooter', 'bike']) });
        return Object.fromEntries(result.vehicles.map(vehicle => [vehicle.vehicle_type ?? 'scooter', vehicle.pricing]));
      };
      const price = (rate: number, listed_on?: string) => ({ currency: 'GBP', unlock_fee_minor_units: 100, minute_fee_minor_units: rate,
        ...(listed_on ? { listed_on } : {}) });
      expect(await priced('2026-12-25T12:00:00Z')).toEqual({ scooter: price(20), ebike: price(14), bike: price(6) });
      expect(await priced('2026-12-26T12:00:00Z')).toEqual({
        scooter: price(22, '2026-12-22'), ebike: price(18, '2026-12-22'), bike: price(8, '2026-12-22') });
    } finally {
      vi.useRealTimers();
    }
  });
  it('reads Hoppy Rijeka\'s GBFS 3.0 feed: EUR 0 to start and EUR 0.19 a minute, range only, and a link to each scooter', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hoppy_hr_rijeka')!;
    expect(system).toMatchObject({ country: 'HR', city: 'Rijeka' });
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://hoppy.rideatom.com/gbfs/2304/v3.0/');
    // As Hoppy Rijeka publishes them on ATOM Mobility.
    const scooter = { vehicle_id: '4123108368186487605', lat: 45.3323, lon: 14.4385, is_reserved: false, is_disabled: false,
      rental_uris: { android: 'https://ride-hoppy.app.link/302484', ios: 'https://ride-hoppy.app.link/302484', web: 'https://ride-hoppy.app.link/' },
      vehicle_type_id: '4152', current_range_meters: 46800, pricing_plan_id: '4152' };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ version: '3.0', data: { feeds: ['vehicle_types', 'vehicle_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}${name}` })) } });
      if (url === `${base}vehicle_types`) return response({ data: { vehicle_types: [{ vehicle_type_id: '4152',
        form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 60000, default_pricing_plan_id: '4152' }] } });
      if (url === `${base}vehicle_status`) return response({ last_updated: new Date().toISOString(), data: { vehicles: [scooter,
        { ...scooter, vehicle_id: 'disabled', is_disabled: true }] } });
      if (url === `${base}system_pricing_plans`) return response({ data: { plans: [{ plan_id: '4152',
        name: [{ text: 'SEGW RIJEK ANRT_KSCEG_TIER1', language: 'en' }], currency: 'EUR', price: 0, is_taxable: false,
        description: [{ text: 'This is pricing plan for SEGW RIJEK ANRT_KSCEG_TIER1; Maximum distance is 60.00;', language: 'en' }],
        per_min_pricing: [{ start: 0, rate: 0.19, interval: 1 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hoppy']) });
    expect(result.meta.sources.croatia).toBe('fresh');
    expect(result.vehicles).toEqual([expect.objectContaining({
      provider: 'hoppy', vehicle_id: 'hoppy_hr_rijeka:4123108368186487605', battery: null, range_m: 46800,
      pricing: { currency: 'EUR', unlock_fee_minor_units: 0, minute_fee_minor_units: 19 },
      // The number at the end of the link is the one printed on the scooter, which outlives its rotating id.
      rental_uris: { android: 'https://ride-hoppy.app.link/302484', ios: 'https://ride-hoppy.app.link/302484', web: 'https://ride-hoppy.app.link/' },
    })]);
  });
  it('reads 3electra Kyiv\'s GBFS 3.0 feed: UAH 12 to start and UAH 5.60 a minute, and never the places in Peru it gives some', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'zelectra_ua_kyiv')!;
    expect(system).toMatchObject({ country: 'UA', city: 'Kyiv', provider: 'zelectra' });
    const base = new URL('.', system.discoveryUrl).toString();
    expect(base).toBe('https://zelectra.rideatom.com/gbfs/66/v3.0/');
    // As 3electra publishes them on ATOM Mobility.
    const scooter = { vehicle_id: '3761687905197830965', lat: 50.44467833333333, lon: 30.499063333333332, is_reserved: false, is_disabled: false,
      rental_uris: { android: 'https://zelectra.app.link/Z3106', ios: 'https://zelectra.app.link/Z3106', web: 'https://zelectra.app.link/' },
      vehicle_type_id: '1073', current_range_meters: 11500, pricing_plan_id: '1073' };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ version: '3.0', data: { feeds: ['vehicle_types', 'vehicle_status', 'system_pricing_plans']
        .map(name => ({ name, url: `${base}${name}` })) } });
      if (url === `${base}vehicle_types`) return response({ data: { vehicle_types: [
        { vehicle_type_id: '1073', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 25000, default_pricing_plan_id: '1073' },
        { vehicle_type_id: '96', form_factor: 'moped', propulsion_type: 'electric', max_range_meters: 90000, default_pricing_plan_id: '96' }] } });
      if (url === `${base}vehicle_status`) return response({ last_updated: new Date().toISOString(), data: { vehicles: [scooter,
        // The feed puts hundreds of its scooters in Lima, where it also draws four zones, and once put one in the Galápagos.
        { ...scooter, vehicle_id: 'lima', lat: -12.030745, lon: -77.046723 },
        { ...scooter, vehicle_id: 'galapagos', lat: 0.934758, lon: -90.477218 },
        { ...scooter, vehicle_id: 'moped', vehicle_type_id: '96', pricing_plan_id: '96' }] } });
      if (url === `${base}system_pricing_plans`) return response({ data: { plans: [{ plan_id: '1073',
        name: [{ text: 'Acton', language: 'en' }], currency: 'UAH', price: 12.0, is_taxable: false,
        description: [{ text: 'This is pricing plan for Acton; Maximum distance is 25.00;', language: 'en' }],
        per_min_pricing: [{ start: 0, rate: 5.6, interval: 1 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const kyiv = expect.objectContaining({
      provider: 'zelectra', vehicle_id: 'zelectra_ua_kyiv:3761687905197830965', battery: null, range_m: 11500,
      pricing: { currency: 'UAH', unlock_fee_minor_units: 1200, minute_fee_minor_units: 560 },
      // The code at the end of the link is the one printed on the scooter, which outlives its rotating id.
      rental_uris: { android: 'https://zelectra.app.link/Z3106', ios: 'https://zelectra.app.link/Z3106', web: 'https://zelectra.app.link/' },
    });
    // The cache collects within Kyiv's bounds, so no snapshot, total or health figure ever holds Lima.
    // It holds a while, at their last place in Kyiv, the scooters the feed put that far (strayHold.ts).
    const collector = independentCollectableFeeds().find(feed => feed.id === 'ukraine:zelectra_ua_kyiv')!;
    expect(collector.coverage).toEqual([system.bounds]);
    const collected = await collector.collect();
    expect(collected.vehicles).toEqual([kyiv]);
    expect(collected.strayIds).toEqual(['zelectra_ua_kyiv:lima', 'zelectra_ua_kyiv:galapagos']);
    upstreamJsonCache.clear();
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['zelectra']) });
    expect(result.meta.sources.ukraine).toBe('fresh');
    expect(result.vehicles).toEqual([kyiv]);
  });
  // As ATOM Mobility publishes them: GBFS 3.0, a plan per scooter type, and a range that is the type's maximum scaled by the charge.
  const atomFeeds = (system: (typeof REGIONAL_SCOOTER_SYSTEMS)[number], type: object, plan: object, vehicles: object[]) => {
    const base = new URL('.', system.discoveryUrl).toString();
    return vi.fn(async (url: string) => {
      if (url === system.discoveryUrl) return response({ version: '3.0', data: { feeds: ['vehicle_types', 'vehicle_status',
        'system_pricing_plans'].map(name => ({ name, url: `${base}${name}` })) } });
      if (url === `${base}vehicle_types`) return response({ version: '3.0', data: { vehicle_types: [type] } });
      if (url === `${base}vehicle_status`) return response({ last_updated: new Date().toISOString(), version: '3.0', data: { vehicles } });
      if (url === `${base}system_pricing_plans`) return response({ version: '3.0', data: { plans: [plan] } });
      throw new Error(`Unexpected upstream ${url}`);
    });
  };
  it('shows the charge of each Elerent scooter in Catania, never its 1,000 km "range", with its price and link', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'elerent_it_catania')!;
    expect(system).toMatchObject({ country: 'IT', provider: 'elerent', city: 'Catania' });
    const link = 'https://elerent.app.link/CAT0059';
    vi.stubGlobal('fetch', atomFeeds(system,
      { vehicle_type_id: '3866', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 1_000_000,
        default_pricing_plan_id: '3866' },
      { plan_id: '3866', name: [{ text: 'ZIMO CAT', language: 'en' }], currency: 'EUR', price: 1, is_taxable: false,
        per_min_pricing: [{ start: 0, rate: 0.26, interval: 1 }] },
      [{ vehicle_id: '4121700984696156981', lat: 37.5154, lon: 15.0874, is_reserved: false, is_disabled: false,
        rental_uris: { android: link, ios: link, web: 'https://elerent.app.link/' }, vehicle_type_id: '3866',
        current_range_meters: 650_000, pricing_plan_id: '3866' }]));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['elerent']) });
    expect(result.meta.sources.italy).toBe('fresh');
    expect(result.vehicles).toMatchObject([{ vehicle_id: 'elerent_it_catania:4121700984696156981', provider: 'elerent',
      battery: 65, range_m: null, pricing: { currency: 'EUR', unlock_fee_minor_units: 100, minute_fee_minor_units: 26 },
      rental_uris: { ios: link, android: link, web: 'https://elerent.app.link/' } }]);
  });
  it('shows the range of each Hoppy scooter in Oostende, where a type goes 60 km', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hoppy_be_oostende')!;
    const link = 'https://ride-hoppy.app.link/600332';
    vi.stubGlobal('fetch', atomFeeds(system,
      { vehicle_type_id: '3719', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 60_000,
        default_pricing_plan_id: '3719' },
      { plan_id: '3719', name: [{ text: 'SEGW OOS ANRT_ KSCSEG _TIER3', language: 'en' }], currency: 'EUR', price: 1,
        is_taxable: false, per_min_pricing: [{ start: 0, rate: 0.3, interval: 1 }] },
      [{ vehicle_id: '3905803084817904437', lat: 51.2177, lon: 2.913, is_reserved: false, is_disabled: false,
        rental_uris: { android: link, ios: link, web: 'https://ride-hoppy.app.link/' }, vehicle_type_id: '3719',
        current_range_meters: 51_000, pricing_plan_id: '3719' }]));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hoppy']) });
    expect(result.meta.sources.belgium).toBe('fresh');
    expect(result.vehicles).toMatchObject([{ provider: 'hoppy', battery: null, range_m: 51_000,
      pricing: { currency: 'EUR', unlock_fee_minor_units: 100, minute_fee_minor_units: 30 }, rental_uris: { ios: link } }]);
  });
  it('routes Hoppy\'s Rhodes feed to five towns, sharing Faliraki with Hopp, and drops scooters outside them', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hoppy_gr_rhodes')!;
    const areas = serviceAreas(system);
    expect(areas.map(area => area.city)).toEqual(['Rhodes', 'Ialysos', 'Faliraki', 'Afantou', 'Kolymbia']);
    // No two of its towns overlap, and Faliraki is one town, whichever operator a scooter is from.
    for (const [i, a] of areas.entries()) for (const b of areas.slice(i + 1)) {
      expect(a.bounds.south > b.bounds.north || b.bounds.south > a.bounds.north ||
        a.bounds.west > b.bounds.east || b.bounds.west > a.bounds.east, `${a.city} and ${b.city}`).toBe(true);
    }
    expect(REGIONAL_SCOOTER_CITIES.filter(city => city.city === 'Faliraki')).toHaveLength(1);
    const scooter = (code: string, lat: number, lon: number) => ({ vehicle_id: code, lat, lon, is_reserved: false,
      is_disabled: false, rental_uris: { android: `https://ride-hoppy.app.link/${code}` }, vehicle_type_id: '2589',
      current_range_meters: 30_000, pricing_plan_id: '2589' });
    vi.stubGlobal('fetch', atomFeeds(system,
      { vehicle_type_id: '2589', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 60_000 },
      { plan_id: '2589', name: [{ text: 'SEGW RHO ANRT_ KSCSEG _TIER3', language: 'en' }], currency: 'EUR', price: 1,
        is_taxable: false, per_min_pricing: [{ start: 0, rate: 0.35, interval: 1 }] },
      // The old town, Kolymbia, and Lindos, where Hoppy has no zone.
      [scooter('300001', 36.4453, 28.2244), scooter('300002', 36.2538, 28.1598), scooter('300003', 36.0917, 28.088)]));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hoppy']) });
    expect(result.meta.sources.greece).toBe('fresh');
    expect(result.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['hoppy_gr_rhodes:300001', 'hoppy_gr_rhodes:300002']);
  });
  it('drops the Mechelen scooter that stood in Kortrijk, and keeps Oostende\'s and Blankenberge\'s towns apart', () => {
    const bounds = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!.bounds;
    expect(boundsContainPoint(bounds('hoppy_be_mechelen'), 50.823, 3.2728)).toBe(false);
    expect(boundsContainPoint(bounds('hoppy_be_kortrijk'), 50.823, 3.2728)).toBe(true);
    // Oostende's feed had one scooter in Blankenberge, which its bounds leave to Blankenberge's own feed.
    expect(boundsContainPoint(bounds('hoppy_be_oostende'), 51.3124, 3.121)).toBe(false);
    expect(boundsContainPoint(bounds('hoppy_be_blankenberge'), 51.3124, 3.121)).toBe(true);
    expect(bounds('hoppy_be_oostende').east).toBeLessThan(bounds('hoppy_be_blankenberge').west);
  });
  it('takes Voi\'s and Ryde\'s Lillestrøm and Lørenskog scooters off for December to February, as the towns allow no renting in winter', () => {
    const lillestrom: [number, number] = [59.9556, 11.0492];
    // 23:30 on 30 November in Lillestrøm is still in season; 00:30 on 1 December is not.
    expect(activeSeasonalPause(lillestrom, Date.UTC(2026, 10, 30, 22, 30))).toBeNull();
    expect(activeSeasonalPause(lillestrom, Date.UTC(2026, 10, 30, 23, 30))).toEqual({ city: 'Lillestrøm', month: 3 });
    expect(activeSeasonalPause(lillestrom, Date.UTC(2027, 1, 28, 12))).toEqual({ city: 'Lillestrøm', month: 3 });
    expect(activeSeasonalPause(lillestrom, Date.UTC(2027, 2, 1, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    for (const feed of ['voi_no_lillestrom_lorenskog', 'ryde_no_lillestrom', 'ryde_no_lorenskog']) {
      expect(feedPaused(`norway:${feed}`, winter), feed).toBe(true);
    }
    // By Triaden, in Lørenskog, east of where Oslo's box ends.
    expect(activeSeasonalPause([59.9286, 10.9616], winter)).toEqual({ city: 'Lørenskog', month: 3 });
    // Oslo's scooters stay out all winter.
    expect(activeSeasonalPause([59.9139, 10.7522], winter)).toBeNull();
    expect(feedPaused('norway:voi_no_oslo', winter)).toBe(false);
  });
  it('takes Ryde Bodø\'s scooters off from 1 December until 1 April, the season Bodø\'s permits set', () => {
    const bodo: [number, number] = [67.2804, 14.4049];
    // 23:30 on 30 November in Bodø is still in season; 00:30 on 1 December is not.
    expect(activeSeasonalPause(bodo, Date.UTC(2026, 10, 30, 22, 30))).toBeNull();
    expect(activeSeasonalPause(bodo, Date.UTC(2026, 10, 30, 23, 30))).toEqual({ city: 'Bodø', month: 4 });
    expect(activeSeasonalPause(bodo, Date.UTC(2027, 2, 31, 12))).toEqual({ city: 'Bodø', month: 4 });
    expect(activeSeasonalPause(bodo, Date.UTC(2027, 3, 1, 12))).toBeNull();
    expect(feedPaused('norway:ryde_no_bodo', Date.UTC(2027, 0, 15, 12))).toBe(true);
    expect(feedPaused('norway:ryde_no_bodo', Date.UTC(2026, 9, 22, 12))).toBe(false);
  });
  it('shows Ryde in Asker and Bærum beside Voi, paused until the streets are clear, Ryde from 2 December in Asker and 12 December in Bærum, Voi from the 28th in both', () => {
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(feedPaused('norway:voi_no_baerum_asker', Date.UTC(2026, 11, 27, 22, 30))).toBe(false);
    expect(feedPaused('norway:voi_no_baerum_asker', Date.UTC(2026, 11, 27, 23, 30))).toBe(true);
    expect(feedPaused('norway:voi_no_baerum_asker', Date.UTC(2027, 4, 1, 12))).toBe(false);
    // Asker set no date: Ryde held at most one scooter there from 2 December 2026. 23:30 on 1 December in Asker is
    // still in season; 00:30 on the 2nd is not; the pause holds to 1 May at the latest.
    expect(feedPaused('norway:ryde_no_asker', Date.UTC(2026, 11, 1, 22, 30))).toBe(false);
    expect(feedPaused('norway:ryde_no_asker', Date.UTC(2026, 11, 1, 23, 30))).toBe(true);
    expect(feedPaused('norway:ryde_no_asker', winter)).toBe(true);
    expect(feedPaused('norway:ryde_no_asker', Date.UTC(2027, 4, 1, 12))).toBe(false);
    // Bærum closes while snow and ice make it unsafe, with no date: Ryde took its scooters there in from 44 to 2 by
    // 09:00 on 12 December 2026. 23:30 on 11 December in Bærum is still in season; 00:30 on the 12th is not.
    expect(feedPaused('norway:ryde_no_baerum', Date.UTC(2026, 11, 11, 22, 30))).toBe(false);
    expect(feedPaused('norway:ryde_no_baerum', Date.UTC(2026, 11, 11, 23, 30))).toBe(true);
    expect(feedPaused('norway:ryde_no_baerum', winter)).toBe(true);
    expect(feedPaused('norway:ryde_no_baerum', Date.UTC(2027, 4, 1, 12))).toBe(false);
    // The dock calls the towns off season once Voi's scooters are away too.
    expect(activeSeasonalPause([59.8337, 10.4349], Date.UTC(2026, 11, 20, 12))).toBeNull();
    expect(activeSeasonalPause([59.8337, 10.4349], winter)).toEqual({ city: 'Asker', from: '12-28' });
    expect(activeSeasonalPause([59.8908, 10.5236], winter)).toEqual({ city: 'Bærum', from: '12-28' });
    const system = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.id === id)!;
    expect(system('ryde_no_asker')).toMatchObject({ provider: 'ryde', city: 'Asker' });
    expect(system('ryde_no_baerum')).toMatchObject({ provider: 'ryde', city: 'Bærum' });
    // Asker sentrum and Sandvika.
    expect(systemServesPoint(system('ryde_no_asker'), 59.8337, 10.4349)).toBe(true);
    expect(systemServesPoint(system('ryde_no_baerum'), 59.8908, 10.5236)).toBe(true);
  });
  it('takes Hopp Dalvík\'s scooters off from 21 October until 1 May, as Hopp took them in on 20 October 2026', () => {
    const dalvik: [number, number] = [65.9711, -18.5304];
    // Iceland keeps UTC all year: 23:30 on 20 October is still in season; 00:30 on the 21st is not.
    expect(activeSeasonalPause(dalvik, Date.UTC(2026, 9, 20, 23, 30))).toBeNull();
    expect(activeSeasonalPause(dalvik, Date.UTC(2026, 9, 21, 0, 30))).toEqual({ city: 'Dalvík', month: 5 });
    expect(activeSeasonalPause(dalvik, Date.UTC(2027, 3, 30, 12))).toEqual({ city: 'Dalvík', month: 5 });
    expect(activeSeasonalPause(dalvik, Date.UTC(2027, 4, 1, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(feedPaused('iceland:hopp_is_dalvik', winter)).toBe(true);
    // Akureyri's scooters, 35 km south, set no season.
    expect(activeSeasonalPause([65.6835, -18.0878], winter)).toBeNull();
    expect(feedPaused('iceland:hopp_is_akureyri', winter)).toBe(false);
  });
  it('takes Lime Târgoviște\'s scooters off from 30 October until 1 April, as Lime took them in on 30 October 2026', () => {
    const targoviste: [number, number] = [44.92543, 25.4567];
    // Romania is two hours ahead of UTC in October: 23:30 on 29 October is still in season; 00:30 on the 30th is not.
    expect(activeSeasonalPause(targoviste, Date.UTC(2026, 9, 29, 21, 30))).toBeNull();
    expect(activeSeasonalPause(targoviste, Date.UTC(2026, 9, 29, 22, 30))).toEqual({ city: 'Târgoviște', month: 4 });
    expect(activeSeasonalPause(targoviste, Date.UTC(2027, 2, 31, 12))).toEqual({ city: 'Târgoviște', month: 4 });
    expect(activeSeasonalPause(targoviste, Date.UTC(2027, 3, 1, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(feedPaused('romania:lime_ro_app_targoviste_000', winter)).toBe(true);
    expect(feedPaused('romania:lime_ro_app_targoviste_001', winter)).toBe(true);
    // Lime's Bucharest, 75 km south-east, still runs.
    expect(activeSeasonalPause([44.4268, 26.1025], winter)).toBeNull();
    expect(feedPaused('romania:lime_ro_app_bucuresti_000', winter)).toBe(false);
  });
  it('takes Dott Pietarsaari\'s scooters off from 31 October until 1 April, as Dott took them in on 31 October 2026', () => {
    const pietarsaari: [number, number] = [63.676, 22.7141];
    // Finland is two hours ahead of UTC in October: 23:30 on 30 October is still in season; 00:30 on the 31st is not.
    expect(activeSeasonalPause(pietarsaari, Date.UTC(2026, 9, 30, 21, 30))).toBeNull();
    expect(activeSeasonalPause(pietarsaari, Date.UTC(2026, 9, 30, 22, 30))).toEqual({ city: 'Pietarsaari', month: 4 });
    expect(activeSeasonalPause(pietarsaari, Date.UTC(2027, 2, 31, 12))).toEqual({ city: 'Pietarsaari', month: 4 });
    expect(activeSeasonalPause(pietarsaari, Date.UTC(2027, 3, 1, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(feedPaused('finland:dott_fi_pietarsaari', winter)).toBe(true);
    // Dott's Kokkola, 27 km north-east, ran on until 21 November.
    const november = Date.UTC(2026, 10, 10, 12);
    expect(activeSeasonalPause([63.8374, 23.1319], november)).toBeNull();
    expect(feedPaused('finland:dott_fi_kokkola', november)).toBe(false);
  });
  it('takes Dott Salo\'s scooters off from 11 December until 20 April, when Salo starts the season at the latest', () => {
    const salo: [number, number] = [60.3888, 23.1277];
    // Finland is two hours ahead of UTC in December: 23:30 on 10 December is still in season; 00:30 on the 11th is not.
    expect(activeSeasonalPause(salo, Date.UTC(2026, 11, 10, 21, 30))).toBeNull();
    expect(activeSeasonalPause(salo, Date.UTC(2026, 11, 10, 22, 30))).toEqual({ city: 'Salo', month: 4 });
    expect(activeSeasonalPause(salo, Date.UTC(2027, 3, 19, 12))).toEqual({ city: 'Salo', month: 4 });
    expect(activeSeasonalPause(salo, Date.UTC(2027, 3, 20, 12))).toBeNull();
    expect(feedPaused('finland:dott_fi_salo', Date.UTC(2027, 0, 15, 12))).toBe(true);
  });
  it('pauses Hopp\'s Faliraki feed from 31 October until 1 April, while Hoppy\'s scooters there run on', () => {
    const faliraki: [number, number] = [36.3403, 28.202];
    const winter = Date.UTC(2027, 0, 15, 12);
    // Greece is two hours ahead of UTC in winter: 00:30 on 31 October is the first half-hour paused.
    expect(feedPaused('greece:hopp_gr_rhodes', Date.UTC(2026, 9, 30, 21, 30))).toBe(false);
    expect(feedPaused('greece:hopp_gr_rhodes', Date.UTC(2026, 9, 30, 22, 30))).toBe(true);
    expect(feedPaused('greece:hopp_gr_rhodes', winter)).toBe(true);
    expect(feedPaused('greece:hopp_gr_rhodes', Date.UTC(2027, 3, 1, 12))).toBe(false);
    // Hoppy is not paused, so the town is not shown as away for the season.
    expect(feedPaused('greece:hoppy_gr_rhodes', winter)).toBe(false);
    expect(activeSeasonalPause(faliraki, winter)).toBeNull();
  });
  it('pauses Voi\'s Jyväskylä feed from 3 November until the streets are clear, its alerts back by 1 May', () => {
    const jyvaskyla: [number, number] = [62.2407, 25.7444];
    const voi = 'finland:voi_fi_app_275';
    // Finland is two hours ahead of UTC in November: 23:30 on 2 November is still in season; 00:30 on the 3rd is not.
    expect(feedPaused(voi, Date.UTC(2026, 10, 2, 21, 30))).toBe(false);
    expect(feedPaused(voi, Date.UTC(2026, 10, 2, 22, 30))).toBe(true);
    // Jyväskylä lets the season start by 20 April at the latest; the pause holds to 1 May, three hours ahead of UTC.
    expect(feedPaused(voi, Date.UTC(2027, 3, 20, 12))).toBe(true);
    expect(feedPaused(voi, Date.UTC(2027, 3, 30, 20, 30))).toBe(true);
    expect(feedPaused(voi, Date.UTC(2027, 3, 30, 21, 30))).toBe(false);
    // Ryde, which runs through the winter, is no longer shown there (data/unsupported-providers.json), so Voi's pause
    // is the town's; the dock leaves it unsaid while it names Ryde as not shown (dockModel.ts).
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(activeSeasonalPause(jyvaskyla, winter)).toEqual({ city: 'Jyväskylä', from: '11-03' });
  });
  it('takes Hopp\'s scooters off in Ólafsvík and Hellissandur from 23 October until 1 May, as its feed emptied on 22 October 2026', () => {
    const olafsvik: [number, number] = [64.8959, -23.7084];
    const hellissandur: [number, number] = [64.9172, -23.8825];
    // 23:30 on 22 October is still in season; 00:30 on the 23rd is not.
    expect(activeSeasonalPause(olafsvik, Date.UTC(2026, 9, 22, 23, 30))).toBeNull();
    expect(activeSeasonalPause(olafsvik, Date.UTC(2026, 9, 23, 0, 30))).toEqual({ city: 'Ólafsvík', month: 5 });
    expect(activeSeasonalPause(hellissandur, Date.UTC(2027, 3, 30, 12))).toEqual({ city: 'Hellissandur', month: 5 });
    expect(activeSeasonalPause(olafsvik, Date.UTC(2027, 4, 1, 12))).toBeNull();
    expect(feedPaused('iceland:hopp_is_olafsvik', Date.UTC(2027, 0, 15, 12))).toBe(true);
  });
  it('takes Hopp Stykkishólmur\'s scooters off from 26 October until 1 May, as its feed emptied on 25 October 2026', () => {
    const stykkisholmur: [number, number] = [65.0743, -22.7303];
    expect(activeSeasonalPause(stykkisholmur, Date.UTC(2026, 9, 25, 23, 30))).toBeNull();
    expect(activeSeasonalPause(stykkisholmur, Date.UTC(2026, 9, 26, 0, 30))).toEqual({ city: 'Stykkishólmur', month: 5 });
    expect(activeSeasonalPause(stykkisholmur, Date.UTC(2027, 4, 1, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(feedPaused('iceland:hopp_is_stykkisholmur', winter)).toBe(true);
    // Borgarnes's scooters, still out on 28 October, set no season.
    expect(activeSeasonalPause([64.5383, -21.9202], winter)).toBeNull();
    expect(feedPaused('iceland:hopp_is_borgarnes', winter)).toBe(false);
  });
  it('takes seven feeds off for the winter from the first day they listed no scooter in December 2026: Lime\'s in Mississauga, Voi\'s in Sotra, Moss and Grimstad and JET\'s in Fergana and Urgench until the streets are clear, Hopp\'s in Egilsstaðir until 1 May', () => {
    // Each feed, and the UTC instant its first day without scooters began in its town.
    const pauses: [string, number][] = [
      ['canada:lime_ca_mississauga', Date.UTC(2026, 11, 14, 5)],
      ['norway:voi_no_app_354', Date.UTC(2026, 11, 14, 23)],
      ['norway:voi_no_moss', Date.UTC(2026, 11, 16, 23)],
      ['norway:voi_no_app_408', Date.UTC(2026, 11, 19, 23)],
      ['iceland:hopp_is_egilsstadir', Date.UTC(2026, 11, 15)],
      ['uzbekistan:jet_uz_fergana', Date.UTC(2026, 11, 16, 19)],
      ['uzbekistan:jet_uz_urgench', Date.UTC(2026, 11, 18, 19)],
    ];
    const HALF_HOUR = 1_800_000;
    for (const [feed, start] of pauses) {
      expect(feedPaused(feed, start - HALF_HOUR), feed).toBe(false);
      expect(feedPaused(feed, start + HALF_HOUR), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 3, 29, 12)), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
    }
    // Voi's in Kristiansand and Vennesla, empty from 15 December, had 407 out again on the 23rd.
    expect(feedPaused('norway:voi_no_kristiansand_vennesla', Date.UTC(2026, 11, 23, 12))).toBe(false);
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(activeSeasonalPause([65.262, -14.4035], winter)).toEqual({ city: 'Egilsstaðir', month: 5 });
    expect(activeSeasonalPause([58.34812, 8.55545], winter)).toEqual({ city: 'Grimstad', from: '12-20' });
    // Bird's is away in Mississauga too, from 2 December, so the town is, since Lime's followed; each chip says so, its first month.
    expect(activeSeasonalPause([43.589, -79.6441], winter)).toEqual({ city: 'Mississauga, ON', from: '12-14' });
    expect(providersOnBreak(town('Mississauga, ON'), Date.UTC(2026, 11, 22, 17)))
      .toEqual(['bird', 'lime'].map(provider => ({ provider, city: 'Mississauga, ON', untilClear: true })));
  });

  it('takes Voi\'s Fredrikstad and Sarpsborg feed off from 22 December 2026, its first day without scooters, until the streets are clear, beside Ryde\'s scooters', () => {
    // Midnight in Oslo on 22 December is 23:00 UTC on the 21st.
    const start = Date.UTC(2026, 11, 21, 23);
    expect(feedPaused('norway:voi_no_fredrikstad_sarpsborg', start - 1_800_000)).toBe(false);
    expect(feedPaused('norway:voi_no_fredrikstad_sarpsborg', start + 1_800_000)).toBe(true);
    expect(feedPaused('norway:voi_no_fredrikstad_sarpsborg', Date.UTC(2027, 4, 2, 12))).toBe(false);
    // Ryde runs on in both, so neither town is away; Voi's chip says it is, its first month.
    for (const [city, center] of [['Fredrikstad', [59.209, 10.9503]], ['Sarpsborg', [59.2842, 11.1101]]] as [string, [number, number]][]) {
      expect(activeSeasonalPause(center, Date.UTC(2027, 0, 15, 12)), city).toBeNull();
      expect(providersOnBreak(town(city), Date.UTC(2026, 11, 22, 12)), city).toEqual([{ provider: 'voi', city, untilClear: true }]);
    }
  });

  it('takes Bolt\'s Iași feed off from 19 December 2026, its first day without scooters, until the streets are clear, beside Lime\'s scooters', () => {
    // Midnight in Bucharest on 19 December is 22:00 UTC on the 18th.
    const start = Date.UTC(2026, 11, 18, 22);
    expect(feedPaused('romania:bolt_ro_app_463', start - 1_800_000)).toBe(false);
    expect(feedPaused('romania:bolt_ro_app_463', start + 1_800_000)).toBe(true);
    expect(feedPaused('romania:bolt_ro_app_463', Date.UTC(2027, 4, 2, 12))).toBe(false);
    // Lime runs on in Iași, so the town is not away; Bolt's chip says it is, its first month.
    expect(activeSeasonalPause([47.16667, 27.6], Date.UTC(2027, 0, 15, 12))).toBeNull();
    expect(providersOnBreak(town('Iași'), Date.UTC(2026, 11, 22, 12)))
      .toEqual([{ provider: 'bolt', city: 'Iași', untilClear: true }]);
  });

  it('takes 80 feeds off for the winter from the first day each listed no scooter in autumn 2026, until the streets are clear', () => {
    // The UTC instant that first day began in the towns, and the feeds.
    const pauses: [number, string[]][] = [
      [Date.UTC(2026, 9, 28, 23), ['poland:dott_pl_tarnowskie_gory']],
      [Date.UTC(2026, 9, 29, 23), ['poland:dott_pl_lubliniec']],
      [Date.UTC(2026, 10, 2, 23), ['poland:dott_pl_czestochowa', 'poland:dott_pl_katowice_chorzow', 'poland:dott_pl_nowy_targ',
        'poland:dott_pl_radzionkow', 'poland:dott_pl_zawiercie']],
      [Date.UTC(2026, 10, 3, 23), ['poland:dott_pl_leszno']],
      [Date.UTC(2026, 10, 5, 23), ['poland:dott_pl_brzeg']],
      [Date.UTC(2026, 10, 10, 23), ['poland:dott_pl_skawina', 'poland:dott_pl_swidnica', 'sweden:hopp_se_kiruna']],
      [Date.UTC(2026, 10, 11, 22), ['finland:dott_fi_vaasa']],
      [Date.UTC(2026, 10, 11, 23), ['poland:dott_pl_olesnica']],
      [Date.UTC(2026, 10, 12), ['iceland:hopp_is_saudarkrokur', 'iceland:hopp_is_vik']],
      [Date.UTC(2026, 10, 13, 6), ['canada:bird_ca_app_lethbridge', 'us:bird_us_app_mankato']],
      [Date.UTC(2026, 10, 15, 15), ['japan:luup_jp_sapporo']],
      [Date.UTC(2026, 10, 15, 23), ['sweden:qick_se_borlange']],
      [Date.UTC(2026, 10, 17, 5), ['canada:bird_ca_hamilton']],
      [Date.UTC(2026, 10, 20, 6), ['canada:bird_ca_app_st_albert']],
      [Date.UTC(2026, 10, 21, 22), ['finland:dott_fi_hyvinkaa', 'finland:dott_fi_kokkola', 'lithuania:bolt_lt_app_340']],
      [Date.UTC(2026, 10, 22, 23), ['poland:bolt_pl_app_561']],
      [Date.UTC(2026, 10, 23, 6), ['canada:bird_ca_edmonton']],
      [Date.UTC(2026, 10, 23, 22), ['finland:dott_fi_jarvenpaa', 'finland:dott_fi_kouvola', 'finland:dott_fi_lahti', 'finland:dott_fi_lappeenranta',
        'finland:dott_fi_nurmijarvi', 'finland:dott_fi_rauma', 'finland:dott_fi_riihimaki']],
      [Date.UTC(2026, 10, 23, 23), ['poland:dott_pl_krakow', 'poland:dott_pl_oswiecim']],
      [Date.UTC(2026, 10, 24, 22), ['lithuania:bolt_lt_app_665', 'ukraine:zelectra_ua_kyiv']],
      [Date.UTC(2026, 10, 24, 23), ['poland:dott_pl_chrzanow']],
      [Date.UTC(2026, 10, 25, 7), ['canada:bird_ca_app_kamloops']],
      [Date.UTC(2026, 10, 25, 23), ['poland:bolt_pl_app_569', 'sweden:qick_se_falun']],
      [Date.UTC(2026, 10, 27, 22), ['estonia:bolt_ee_app_530', 'finland:dott_fi_kirkkonummi', 'finland:hopp_fi_mariehamn',
        'romania:bolt_ro_app_1049', 'romania:bolt_ro_app_1053']],
      [Date.UTC(2026, 10, 28, 22), ['finland:dott_fi_porvoo']],
      [Date.UTC(2026, 10, 28, 23), ['poland:dott_pl_plock']],
      [Date.UTC(2026, 10, 29, 19), ['kazakhstan:bolt_kz_app_122']],
      [Date.UTC(2026, 10, 29, 23), ['poland:hopp_pl_knurow']],
      [Date.UTC(2026, 10, 30, 23), ['poland:dott_pl_swinoujscie']],
      [Date.UTC(2026, 11, 1, 19), ['kazakhstan:jet_kz_almaty']],
      [Date.UTC(2026, 11, 1, 22), ['finland:dott_fi_nokia', 'finland:dott_fi_tampere', 'latvia:ride_mobility_lv_riga', 'ukraine:bolt_ua_app_1079',
        'ukraine:bolt_ua_app_1087']],
      [Date.UTC(2026, 11, 1, 23), ['sweden:voi_se_app_282']],
      [Date.UTC(2026, 11, 2, 5), ['canada:bird_ca_app_mississauga']],
      [Date.UTC(2026, 11, 2, 6), ['canada:lime_ca_edmonton']],
      [Date.UTC(2026, 11, 2, 22), ['ukraine:bolt_ua_app_1131']],
      [Date.UTC(2026, 11, 3, 22), ['estonia:bolt_ee_app_273', 'lithuania:bolt_lt_app_252']],
      [Date.UTC(2026, 11, 4, 22), ['ukraine:bolt_ua_app_1083']],
      [Date.UTC(2026, 11, 5, 22), ['ukraine:bolt_ua_app_1086']],
      [Date.UTC(2026, 11, 6), ['iceland:hopp_is_husavik', 'iceland:hopp_is_vestmannaeyjar']],
      [Date.UTC(2026, 11, 9, 22), ['finland:dott_fi_espoo']],
      [Date.UTC(2026, 11, 9, 23), ['poland:hopp_pl_wrzesnia']],
      [Date.UTC(2026, 11, 10, 22), ['estonia:bolt_ee_app_28', 'finland:voi_fi_app_136', 'romania:bolt_ro_app_803']],
      [Date.UTC(2026, 11, 11, 22), ['estonia:bolt_ee_app_27', 'estonia:bolt_ee_app_6', 'finland:dott_fi_helsinki', 'finland:dott_fi_kerava',
        'finland:dott_fi_vantaa']],
      [Date.UTC(2026, 11, 12, 22), ['ukraine:bolt_ua_app_500']],
      [Date.UTC(2026, 11, 28, 6), ['canada:lime_ca_calgary']],
    ];
    expect(pauses.flatMap(([, feeds]) => feeds)).toHaveLength(80);
    const HALF_HOUR = 1_800_000;
    for (const [start, feeds] of pauses) {
      for (const feed of feeds) {
        expect(feedPaused(feed, start - HALF_HOUR), feed).toBe(false);
        expect(feedPaused(feed, start + HALF_HOUR), feed).toBe(true);
        expect(feedPaused(feed, Date.UTC(2027, 3, 29, 12)), feed).toBe(true);
        expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
      }
    }
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(activeSeasonalPause(town('Pärnu').center, winter)).toEqual({ city: 'Pärnu', from: '12-12' });
    // Bolt put 483 scooters back in Tartu on 30 December 2026, eleven days after it took them in.
    expect(activeSeasonalPause(town('Tartu').center, winter)).toBeNull();
    // Lime runs on in Kraków, so the town is not away; Dott's chip says it is, its first month.
    expect(activeSeasonalPause(town('Kraków').center, winter)).toBeNull();
    expect(providersOnBreak(town('Kraków'), Date.UTC(2026, 11, 22, 12))).toEqual([{ provider: 'dott', city: 'Kraków', untilClear: true }]);
    // The seaside towns, empty with their visitors, wait for the spring, and no snow.
    for (const feed of ['poland:dott_pl_miedzyzdroje', 'poland:dott_pl_rewal', 'greece:hoppy_gr_kos', 'greece:hoppy_gr_zakynthos']) {
      expect(springPaused(feed, winter), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 4, 2)), feed).toBe(false);
    }
    // Hoppy opened in Rijeka in September 2026, and no source gives it a season.
    expect(feedPaused('croatia:hoppy_hr_rijeka', winter)).toBe(false);
  });

  it('takes Voi\'s scooters off in Helsinki from 22 December 2026, as the city\'s licence asks, and Veo\'s in West Lafayette from the 16th, until the streets are clear', () => {
    expect(feedPaused('finland:voi_fi_app_49', Date.UTC(2026, 11, 21, 21))).toBe(false);
    expect(feedPaused('finland:voi_fi_app_49', Date.UTC(2026, 11, 21, 23))).toBe(true);
    expect(feedPaused('finland:voi_fi_app_49', Date.UTC(2027, 4, 2, 12))).toBe(false);
    // Dott's were away from the 12th, with Voi's still there: the town is off season once both are.
    expect(activeSeasonalPause(town('Helsinki').center, Date.UTC(2026, 11, 15, 12))).toBeNull();
    expect(activeSeasonalPause(town('Helsinki').center, Date.UTC(2026, 11, 23, 12))).toEqual({ city: 'Helsinki', from: '12-22' });
    expect(feedPaused('us:veo_us_west_lafayette', Date.UTC(2026, 11, 16, 4))).toBe(false);
    expect(feedPaused('us:veo_us_west_lafayette', Date.UTC(2026, 11, 16, 6))).toBe(true);
    expect(feedPaused('us:veo_us_west_lafayette', Date.UTC(2027, 4, 2, 12))).toBe(false);
    expect(activeSeasonalPause(town('West Lafayette, IN').center, Date.UTC(2026, 11, 23, 12))).toEqual({ city: 'West Lafayette, IN', from: '12-16' });
  });

  it('takes five of Veo\'s towns off from 25 or 29 December 2026, their fleets in one yard each: four to a day in March or April, New Brunswick until the streets are clear', () => {
    const winter = Date.UTC(2027, 0, 15, 12);
    for (const [feed, city, start, back] of [
      ['us:veo_us_cedar_rapids', 'Cedar Rapids, IA', Date.UTC(2026, 11, 25, 6), '2027-04-01'],
      ['us:veo_us_rochester', 'Rochester, NY', Date.UTC(2026, 11, 25, 5), '2027-03-15'],
      ['us:veo_us_syracuse', 'Syracuse, NY', Date.UTC(2026, 11, 29, 5), '2027-03-15'],
      ['us:veo_us_toledo', 'Toledo, OH', Date.UTC(2026, 11, 25, 5), '2027-03-15'],
    ] as const) {
      expect(feedPaused(feed, start - 1_800_000), feed).toBe(false);
      expect(feedPaused(feed, start + 1_800_000), feed).toBe(true);
      expect(feedPaused(feed, Date.parse(`${back}T12:00:00Z`)), feed).toBe(false);
      expect(activeSeasonalPause(town(city).center, winter)).toEqual({ city, month: Number(back.slice(5, 7)) });
      expect(providersOnBreak(town(city), winter)).toEqual([{ provider: 'veo', city, back }]);
    }
    expect(feedPaused('us:veo_us_new_brunswick', Date.UTC(2026, 11, 25, 6))).toBe(true);
    for (const city of ['New Brunswick, NJ', 'Piscataway, NJ', 'Highland Park, NJ']) {
      expect(activeSeasonalPause(town(city).center, winter)).toEqual({ city, from: '12-25' });
    }
  });

  it('takes three more towns off from their first day with no more than a scooter or two forgotten in the street', () => {
    const winter = Date.UTC(2026, 11, 23, 12);
    for (const [feed, city, from, start] of [
      ['norway:voi_no_app_409', 'Lillesand', '12-21', Date.UTC(2026, 11, 20, 23)],
      ['ukraine:bolt_ua_app_501', 'Vinnytsia', '12-05', Date.UTC(2026, 11, 4, 22)],
      ['romania:bolt_ro_app_1059', 'Botoșani', '12-03', Date.UTC(2026, 11, 2, 22)],
    ] as const) {
      expect(feedPaused(feed, start - 1_800_000), feed).toBe(false);
      expect(feedPaused(feed, start + 1_800_000), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
      expect(activeSeasonalPause(town(city).center, winter)).toEqual({ city, from });
    }
  });

  it('takes seven towns off until spring that emptied in December 2026 with no snow on the ground', () => {
    const winter = Date.UTC(2026, 11, 26, 12);
    for (const [feed, city, start] of [
      ['lithuania:bolt_lt_app_455', 'Panevėžys', Date.UTC(2026, 11, 6, 22)],
      ['ukraine:bolt_ua_app_496', 'Lviv', Date.UTC(2026, 11, 21, 22)],
      ['ukraine:bolt_ua_app_990', 'Ivano-Frankivsk', Date.UTC(2026, 11, 21, 22)],
      ['ukraine:bolt_ua_app_498', 'Odesa', Date.UTC(2026, 11, 23, 22)],
      ['norway:voi_no_app_412', 'Knarvik', Date.UTC(2026, 11, 21, 23)],
      ['norway:voi_no_app_411', 'Askøy', Date.UTC(2026, 11, 22, 23)],
      ['finland:voi_fi_app_122', 'Turku', Date.UTC(2026, 11, 23, 22)],
    ] as const) {
      expect(feedPaused(feed, start - 1_800_000), feed).toBe(false);
      expect(feedPaused(feed, start + 1_800_000), feed).toBe(true);
      expect(springPaused(feed, winter), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
      expect(activeSeasonalPause(town(city).center, winter)).toEqual({ city, spring: true });
    }
  });

  it('takes Turku\'s city bikes off from 11 December 2026, their first day without a bike, until spring, and Donkey\'s Helsinki from the 10th, by the city\'s licence', () => {
    expect(feedPaused('finland:donkey_fi_turku', Date.UTC(2026, 11, 10, 21))).toBe(false);
    expect(feedPaused('finland:donkey_fi_turku', Date.UTC(2026, 11, 10, 23))).toBe(true);
    expect(feedPaused('finland:donkey_fi_turku', Date.UTC(2027, 4, 2, 12))).toBe(false);
    expect(feedPaused('finland:donkey_fi_helsinki', Date.UTC(2026, 11, 9, 21))).toBe(false);
    expect(feedPaused('finland:donkey_fi_helsinki', Date.UTC(2027, 0, 15, 12))).toBe(true);
    expect(feedPaused('finland:donkey_fi_helsinki', Date.UTC(2027, 4, 2, 12))).toBe(false);
  });

  it('takes 8 of Lime\'s app markets off from the first day each listed no scooter, until the streets are clear, or the day the park gives', () => {
    const pauses: [number, string[]][] = [
      [Date.UTC(2026, 9, 29, 6), ['canada:lime_ca_app_blackfalds_000', 'canada:lime_ca_app_lacombe_000']],
      [Date.UTC(2026, 10, 13, 22), ['romania:lime_ro_app_targu_mures_000']],
      [Date.UTC(2026, 10, 15, 5), ['canada:lime_ca_app_ajax_000']],
      [Date.UTC(2026, 10, 16, 6), ['canada:lime_ca_app_regina_000']],
      [Date.UTC(2026, 10, 17, 5), ['canada:lime_ca_app_montreal_000']],
      [Date.UTC(2026, 11, 3, 6), ['us:lime_us_app_rochester_000']],
      [Date.UTC(2026, 11, 9, 6), ['us:lime_us_app_st_louis_park_000']],
    ];
    expect(pauses.flatMap(([, feeds]) => feeds)).toHaveLength(8);
    const HALF_HOUR = 1_800_000;
    for (const [start, feeds] of pauses) {
      for (const feed of feeds) {
        expect(feedPaused(feed, start - HALF_HOUR), feed).toBe(false);
        expect(feedPaused(feed, start + HALF_HOUR), feed).toBe(true);
        // Parc Jean-Drapeau's season began on 15 April in 2026.
        expect(feedPaused(feed, Date.UTC(2027, 3, 29, 12)), feed).toBe(!feed.includes('montreal'));
        expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
      }
    }
    const winter = Date.UTC(2027, 0, 15, 12);
    expect(activeSeasonalPause(town('Regina, SK').center, winter)).toEqual({ city: 'Regina, SK', from: '11-16' });
    // Nothing says that Lime's Ostrava comes back, while its Brno runs on: no break is told of it.
    expect(activeSeasonalPause(town('Ostrava').center, winter)).toBeNull();
  });

  it('takes Lime off in St. Paul from 1 January, as its season cannot run past December, but not in Minneapolis, whose programme runs all year', () => {
    const start = Date.UTC(2027, 0, 1, 6);
    const winter = Date.UTC(2027, 0, 15, 12);
    const groups = (market: string, count: number) => Array.from({ length: count }, (_, i) => `us:lime_us_app_${market}_${String(i).padStart(3, '0')}`);
    // Every group of the market, and no group after the last.
    expect(feedPaused('us:lime_us_app_st_paul_021', winter)).toBe(false);
    for (const feed of groups('st_paul', 21)) {
      expect(feedPaused(feed, start - 1_800_000), feed).toBe(false);
      expect(feedPaused(feed, start + 1_800_000), feed).toBe(true);
      expect(feedPaused(feed, Date.UTC(2027, 4, 2, 12)), feed).toBe(false);
    }
    expect(activeSeasonalPause(town('St. Paul, MN').center, winter)).toEqual({ city: 'St. Paul, MN', from: '01-01' });
    // Out of Minneapolis for a snowstorm from 23 to 28 December 2026 only.
    for (const feed of [...groups('minneapolis', 20), 'us:lime_us_app_milwaukee_029']) expect(feedPaused(feed, winter), feed).toBe(false);
  });

  it('takes Tromsø\'s scooters off from 2 November to 1 May, and Trondheim\'s from 2 December to 15 March, as their rules set the season', () => {
    const tromso: [number, number] = [69.6492, 18.9553];
    const trondheim: [number, number] = [63.4305, 10.3951];
    // Tromsø's season runs to 1 November inclusive: 23:30 that night is still in it, 00:30 on the 2nd is not.
    expect(activeSeasonalPause(tromso, Date.UTC(2026, 10, 1, 22, 30))).toBeNull();
    expect(activeSeasonalPause(tromso, Date.UTC(2026, 10, 1, 23, 30))).toEqual({ city: 'Tromsø', month: 5 });
    expect(activeSeasonalPause(tromso, Date.UTC(2027, 4, 1, 12))).toBeNull();
    // Trondheim's runs from 15 March to 1 December, for all three of its operators.
    expect(activeSeasonalPause(trondheim, Date.UTC(2026, 11, 1, 12))).toBeNull();
    expect(activeSeasonalPause(trondheim, Date.UTC(2026, 11, 2, 12))).toEqual({ city: 'Trondheim', month: 3 });
    expect(activeSeasonalPause(trondheim, Date.UTC(2027, 2, 15, 12))).toBeNull();
    const winter = Date.UTC(2027, 0, 15, 12);
    for (const feed of ['ryde_no_tromso', 'voi_no_trondheim', 'ryde_no_trondheim', 'dott_no_trondheim']) {
      expect(feedPaused(`norway:${feed}`, winter), feed).toBe(true);
    }
  });

  it('pauses Dott\'s Trondheim and Stjørdal feeds from 14 November to 15 March, as Entur stopped serving both on 13 November 2026, while Voi\'s and Ryde\'s Trondheim feeds run on to 1 December', () => {
    const trondheim: [number, number] = [63.4305, 10.3951];
    const stjordal: [number, number] = [63.4714, 10.9139];
    // Norway is an hour ahead of UTC in November: 23:30 on 13 November is before the pause; 00:30 on the 14th is in it.
    for (const feed of ['dott_no_trondheim', 'dott_no_stjordal']) {
      expect(feedPaused(`norway:${feed}`, Date.UTC(2026, 10, 13, 22, 30)), feed).toBe(false);
      expect(feedPaused(`norway:${feed}`, Date.UTC(2026, 10, 13, 23, 30)), feed).toBe(true);
      expect(feedPaused(`norway:${feed}`, Date.UTC(2027, 2, 14, 12)), feed).toBe(true);
      expect(feedPaused(`norway:${feed}`, Date.UTC(2027, 2, 15, 12)), feed).toBe(false);
    }
    // Trondheim keeps Voi's and Ryde's scooters to 1 December, so it is not shown as off season; Stjørdal, Dott's alone, is.
    const lateNovember = Date.UTC(2026, 10, 20, 12);
    expect(feedPaused('norway:voi_no_trondheim', lateNovember)).toBe(false);
    expect(feedPaused('norway:ryde_no_trondheim', lateNovember)).toBe(false);
    expect(activeSeasonalPause(trondheim, lateNovember)).toBeNull();
    expect(activeSeasonalPause(stjordal, lateNovember)).toEqual({ city: 'Stjørdal', month: 3 });
  });

  it('takes Skien\'s and Porsgrunn\'s scooters off from 15 December until the streets are clear, and its alerts back by 1 May', () => {
    const skien: [number, number] = [59.2075, 9.6107];
    const porsgrunn: [number, number] = [59.1411, 9.6555];
    // 23:30 on 14 December in Skien is still in season; 00:30 on the 15th is not.
    expect(activeSeasonalPause(skien, Date.UTC(2026, 11, 14, 22, 30))).toBeNull();
    expect(activeSeasonalPause(skien, Date.UTC(2026, 11, 14, 23, 30))).toEqual({ city: 'Skien', from: '12-15' });
    // Ryde's Skien feed reaches Porsgrunn, and both feeds stop there.
    expect(activeSeasonalPause(porsgrunn, Date.UTC(2027, 2, 20, 12))).toEqual({ city: 'Porsgrunn', from: '12-15' });
    // No later than 1 May: 23:30 on 30 April is the last of it.
    expect(activeSeasonalPause(porsgrunn, Date.UTC(2027, 3, 30, 21, 30))).toEqual({ city: 'Porsgrunn', from: '12-15' });
    expect(activeSeasonalPause(porsgrunn, Date.UTC(2027, 3, 30, 22, 30))).toBeNull();
    // And again the next winter.
    expect(activeSeasonalPause(skien, Date.UTC(2027, 11, 15, 12))).toEqual({ city: 'Skien', from: '12-15' });
    for (const feed of ['ryde_no_skien', 'ryde_no_porsgrunn']) {
      expect(feedPaused(`norway:${feed}`, Date.UTC(2027, 0, 15, 12)), feed).toBe(true);
      expect(feedPaused(`norway:${feed}`, Date.UTC(2027, 4, 1, 12)), feed).toBe(false);
      expect(feedPaused(`norway:${feed}`, Date.UTC(2026, 9, 18, 12)), feed).toBe(false);
    }
  });

  it('keeps Zeus to Leimen, Walldorf and Wiesloch, as it has had no permit in Heidelberg since April 2026', () => {
    const zeus = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'zeus_de_leimen_walldorf_wiesloch')!;
    expect(serviceAreas(zeus).map(area => area.city)).toEqual(['Leimen', 'Walldorf', 'Wiesloch']);
    // Zeus's feed bars starting or ending a ride in Heidelberg; one of its 101 scooters stood there on 17 October 2026.
    expect(boundsContainPoint(zeus.bounds, 49.4094, 8.698)).toBe(false);
    expect(providersForViewport({ south: 49.40, north: 49.42, west: 8.68, east: 8.71 })).not.toContain('zeus');
    expect(providersForViewport({ south: 49.34, north: 49.355, west: 8.68, east: 8.70 })).toContain('zeus');
  });
  it('routes Hoppy\'s "Benidorm" feed to the four Marina Baixa towns its scooters stand in, and keeps only its scooters', async () => {
    const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'hoppy_es_marina_baixa')!;
    const areas = serviceAreas(system);
    expect(areas.map(area => area.city)).toEqual(['Altea', 'L\'Albir', 'L\'Alfàs del Pi', 'La Nucía']);
    for (const [i, a] of areas.entries()) for (const b of areas.slice(i + 1)) {
      expect(a.bounds.south > b.bounds.north || b.bounds.south > a.bounds.north ||
        a.bounds.west > b.bounds.east || b.bounds.west > a.bounds.east, `${a.city} and ${b.city}`).toBe(true);
    }
    // Hoppy has no zone in Benidorm's centre, so the town is not on the map as Hoppy's.
    expect(searchRegionalScooterCities('Benidorm')).toEqual([]);
    const vehicle = (code: string, type: string, lat: number, lon: number) => ({ vehicle_id: code, lat, lon, is_reserved: false,
      is_disabled: false, rental_uris: { android: `https://ride-hoppy.app.link/${code}` }, vehicle_type_id: type,
      current_range_meters: 30_000, pricing_plan_id: type });
    const fetch = atomFeeds(system,
      { vehicle_type_id: '2332', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 60_000 },
      { plan_id: '2332', name: [{ text: 'SEGW MBAIXA ANRT_KSCSEG_Tier3', language: 'en' }], currency: 'EUR', price: 1,
        is_taxable: false, per_min_pricing: [{ start: 0, rate: 0.35, interval: 1 }] },
      // Scooters in Altea, L'Albir and La Nucía, an e-bike in Altea, and a scooter at Finestrat's shopping centre.
      [vehicle('601001', '2332', 38.5995, -0.0518), vehicle('601002', '2332', 38.5698, -0.0716), vehicle('601003', '2332', 38.6024, -0.1296),
        vehicle('500001', '3952', 38.5996, -0.0519), vehicle('601004', '2332', 38.5294, -0.167)]);
    const types = { version: '3.0', data: { vehicle_types: [
      { vehicle_type_id: '2332', form_factor: 'scooter_standing', propulsion_type: 'electric', max_range_meters: 60_000 },
      { vehicle_type_id: '3952', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 80_000 }] } };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => url.endsWith('/vehicle_types') ? response(types) : fetch(url)));
    const result = await fetchScooters({ bounds: system.bounds, minBattery: 0, providers: new Set(['hoppy']) });
    expect(result.meta.sources.spain).toBe('fresh');
    expect(result.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(
      ['hoppy_es_marina_baixa:601001', 'hoppy_es_marina_baixa:601002', 'hoppy_es_marina_baixa:601003']);
  });
  it('names Hoppy\'s Canary and Torrevieja towns as Bird and Hopp do, so each town is counted once', () => {
    for (const [id, city] of [['hoppy_es_tenerife_sur', 'Playa de las Américas'], ['hoppy_es_caleta_de_fuste', 'Caleta de Fuste'],
      ['hoppy_es_torrevieja', 'Torrevieja']]) {
      expect(serviceAreas(REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!).map(area => area.city)).toEqual([city]);
      expect(REGIONAL_SCOOTER_CITIES.filter(entry => entry.country === 'ES' && entry.city === city)).toHaveLength(1);
    }
  });
  // Dott wrote Wołomin's directory percent-encoded, wo%C5%82omin, in the discovery URL and in its feeds alike (retired
  // on 25 November 2026, when Dott removed the region).
  it('keeps a Dott region\'s feeds under its percent-encoded directory, however the letter is written', () => {
    const base = new URL('.', 'https://gbfs.api.ridedott.com/public/v2/wo%C5%82omin/gbfs.json').toString();
    const feed = (url: string) => discoveredFeedUrl([{ name: 'free_bike_status', url }], 'free_bike_status', base);
    const encoded = 'https://gbfs.api.ridedott.com/public/v2/wo%C5%82omin/free_bike_status.json';
    expect(feed(encoded)).toBe(encoded);
    expect(feed('https://gbfs.api.ridedott.com/public/v2/wołomin/free_bike_status.json')).toBe(encoded);
    expect(feed('https://gbfs.api.ridedott.com/public/v2/wolomin/free_bike_status.json')).toBeNull();
  });
  // openOV's discovery for OV-fiets lists its feeds over http; it answers on https, which is how they are read.
  it('reads a discovery\'s own feeds over https when it lists them over http', () => {
    const base = new URL('.', 'https://gbfs.openov.nl/ovfiets/gbfs.json').toString();
    const feed = (url: string) => discoveredFeedUrl([{ name: 'station_status', url }], 'station_status', base);
    expect(feed('http://gbfs.openov.nl/ovfiets/station_status.json')).toBe('https://gbfs.openov.nl/ovfiets/station_status.json');
    expect(feed('http://gbfs.openov.nl:8080/ovfiets/station_status.json')).toBeNull();
    expect(feed('http://elsewhere.example/ovfiets/station_status.json')).toBeNull();
    expect(feed('http://gbfs.openov.nl/other/station_status.json')).toBeNull();
    // A discovery read over http is not one the catalog takes (its discoveryUrl is https), and its feeds stay unread.
    expect(discoveredFeedUrl([{ name: 'station_status', url: 'http://gbfs.openov.nl/ovfiets/station_status.json' }], 'station_status',
      'http://gbfs.openov.nl/ovfiets/')).toBeNull();
  });
  it('collects multi-city feeds once and skips the empty space between their service areas', async () => {
    const definitions = independentCollectableFeeds().filter(feed => feed.id === 'germany:lime_de_bw');
    expect(definitions).toHaveLength(1);
    expect(definitions[0].coverage).toHaveLength(2);
    vi.stubGlobal('fetch', vi.fn());
    const gap = { south: 48.19, north: 48.21, west: 9.16, east: 9.19 };
    expect(providersForViewport(gap)).not.toContain('lime');
    expect((await fetchScooters({ bounds: gap, minBattery: 0, providers: new Set(['lime']) })).vehicles).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('uses the local language for German and Italian parking', () => {
    for (const id of ['dott_de_berlin', 'bird_it_rome']) {
      const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!;
      const language = system.country.toLowerCase();
      const locations = normalizeParkingLocations(system, { data: { vehicle_types: [
        { vehicle_type_id: 's', form_factor: 'scooter_standing', propulsion_type: 'electric' },
      ] } }, { data: { stations: [{ station_id: 'bay', is_virtual_station: true,
        lat: system.center[0], lon: system.center[1], name: [{ language: 'fr', text: 'Français' }, { language, text: 'Local' }] }] } }, {});
      expect(locations[0].name).toBe('Local');
    }
  });
  it('keeps country totals, provider filters and parking correct at different zooms', () => {
    const now = Date.now();
    const feeds = ['dott_de_berlin', 'bird_it_rome'].map(id => {
      const system = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!;
      return { id, source: system.country === 'DE' ? 'germany' : 'italy', provider: system.provider, coverage: [system.bounds],
        observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false,
        vehicles: [{ provider: system.provider, vehicle_id: id, lat: system.center[0], lng: system.center[1],
          battery: null, range_m: null, distance_m: null, deep_link: null }],
        parking: { observedAt: now, stale: false, locations: [{ id: `${id}:bay`, provider: system.provider, name: 'Bay',
          lat: system.center[0], lng: system.center[1], mandatory: true }] },
      } as FeedSnapshot;
    });
    const snapshot = { version: 1 as const, feeds, updatedAt: now, overview: buildCityOverview(feeds, now) };
    for (const bounds of [berlin, rome]) {
      const query = { bounds, minBattery: 0 };
      const overview = querySnapshot(snapshot, query, 8, now);
      expect(overview.meta.totalVehicles).toBe(1);
      expect(overview.clusters).toHaveLength(1);
      expect(overview.parking).toBeUndefined();
      expect(overview.meta.sources.national).toBe('skipped');
      expect(overview.meta.sources.france).toBe('skipped');
      const detail = querySnapshot(snapshot, { ...query, minBattery: 100 }, 16, now);
      expect(detail.vehicles).toEqual([]);
      expect(detail.parking).toHaveLength(1);
      expect(detail.meta.availableProviders).not.toContain('publibike');
    }
  });
});
