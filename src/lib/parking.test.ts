import { describe, expect, it } from 'vitest';
import { filterReturningParking, normalizeParkingLocations, type ParkingStationsFeed, type ParkingZonesFeed } from './parking';
import { FRENCH_SCOOTER_SYSTEMS } from './frenchScooterSystems';
import { REGIONAL_SCOOTER_SYSTEMS } from './regionalScooterSystems';
const system = FRENCH_SCOOTER_SYSTEMS.find(s => s.id === 'dott_fr_lyon')!;
const types = { data: { vehicle_types: [
  { vehicle_type_id: 'scooter', form_factor: 'scooter_standing', propulsion_type: 'electric' },
  { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'electric_assist' },
] } };
const station = { station_id: 'bay', name: 'Bay', lat: 45.75, lon: 4.85, is_virtual_station: true };
const square = [[4.8, 45.7], [4.9, 45.7], [4.9, 45.8], [4.8, 45.8], [4.8, 45.7]];
const zone = { geometry: { type: 'MultiPolygon', coordinates: [[square]] }, properties: {
  rules: [{ vehicle_type_id: ['scooter'], station_parking: true }],
} };
const zones: ParkingZonesFeed = { data: { geofencing_zones: { features: [zone] } } };
const normalize = (stations = [station], fencing = zones) => normalizeParkingLocations(system, types, { data: { stations } }, fencing);

describe('published scooter parking', () => {
  it('supports GBFS 2.3 scooter rules and GBFS 3 names and types', () => {
    expect(normalize()[0]).toMatchObject({ provider: 'dott', lat: 45.75, mandatory: true });
    const result = normalizeParkingLocations(system, types, { data: { stations: [{ ...station,
      name: [{ language: 'en', text: 'Bay' }, { language: 'fr', text: 'Place_de_la_Mairie' }] }] } }, zones);
    expect(result[0].name).toBe('Place de la Mairie');
  });
  it('ignores bike-only bays, synthetic city stations and invalid coordinates', () => {
    const stations = [station, { ...station, station_id: 'bike', vehicle_capacity: { bike: 10 } },
      { ...station, station_id: 'city', is_virtual_station: false },
      { ...station, station_id: 'invalid', lat: NaN }, { ...station, station_id: 'foreign', lat: 47.4 }];
    expect(normalize(stations).map(x => x.id)).toEqual(['dott_fr_lyon:bay']);
  });
  it('reads GBFS 3 virtual and dock capacities by vehicle type', () => {
    const holds = (count: number, ...ids: string[]) => ({ vehicle_type_ids: ids, count });
    const dock = { ...station, is_virtual_station: false, parking_type: 'street_parking' };
    const stations = [
      { ...station, station_id: 'scooter', vehicle_types_capacity: [holds(10, 'scooter')] },
      { ...station, station_id: 'bike', capacity: 10, vehicle_types_capacity: [holds(10, 'bike')] },
      { ...station, station_id: 'mixed', vehicle_types_capacity: [holds(6, 'bike'), holds(4, 'scooter', 'bike')] },
      { ...station, station_id: 'zero', vehicle_types_capacity: [holds(0, 'scooter'), holds(10, 'bike')] },
      { ...dock, station_id: 'scooter-dock', vehicle_docks_capacity: [holds(10, 'scooter')] },
      { ...dock, station_id: 'bike-dock', vehicle_docks_capacity: [holds(10, 'bike')] },
      { ...dock, station_id: 'gbfs2-bike-dock', vehicle_type_capacity: { bike: 10 } },
    ];
    expect(normalize(stations).map(x => x.id)).toEqual(['dott_fr_lyon:scooter', 'dott_fr_lyon:mixed', 'dott_fr_lyon:scooter-dock']);
  });
  it('honors polygon holes, rule order, type restrictions and global rules', () => {
    const hole = [[4.84,45.74],[4.86,45.74],[4.86,45.76],[4.84,45.76],[4.84,45.74]];
    expect(normalize([station], { data: { geofencing_zones: { features: [
      { ...zone, geometry: { type: 'Polygon', coordinates: [square, hole] } },
    ] } } })[0].mandatory).toBe(false);
    expect(normalize([station], { data: { geofencing_zones: { features: [
      { ...zone, properties: { rules: [{ vehicle_type_id: ['scooter'], station_parking: false }] } }, zone,
    ] } } })[0].mandatory).toBe(false);
    expect(normalize([station], { data: { global_rules: [{ vehicle_type_ids: ['bike'], station_parking: true }] } })[0].mandatory).toBe(false);
    expect(normalize([station], { data: { global_rules: [{ vehicle_type_ids: ['scooter'], station_parking: true }] } })[0].mandatory).toBe(true);
  });
  it('gives the same answers when it tries long rings and holes by band of latitude', () => {
    // A ring of 70 points whose west side zigzags, with a round hole of 73: both long enough to be tried by band.
    const step = 0.0015, west = Array.from({ length: 67 }, (_, k) => [k % 2 ? 4.82 : 4.8, 45.7 + k * step]);
    const ring = [...west, [4.9, 45.8], [4.9, 45.7], west[0]];
    const hole = Array.from({ length: 73 }, (_, k) => [4.86 + 0.01 * Math.cos(k * Math.PI / 36), 45.75 + 0.01 * Math.sin(k * Math.PI / 36)]);
    const fencing = { data: { geofencing_zones: { features: [{ ...zone, geometry: { type: 'Polygon', coordinates: [ring, hole] } }] } } };
    const at = (id: string, lat: number, lon: number) => ({ ...station, station_id: id, lat, lon });
    expect(normalize([
      at('hole', 45.75, 4.86), at('ring', 45.75, 4.88),
      at('tooth-in', 45.7 + 20 * step, 4.81), at('tooth-out', 45.7 + 21 * step, 4.81),
      at('edge-in', 45.7 + 20.5 * step, 4.815), at('edge-out', 45.7 + 20.5 * step, 4.805),
    ], fencing).map(location => [location.id.split(':')[1], location.mandatory])).toEqual([
      ['hole', false], ['ring', true], ['tooth-in', true], ['tooth-out', false], ['edge-in', true], ['edge-out', false],
    ]);
  });
  it('keeps rule order between a zone spanning the region and the small ones near a station', () => {
    const wide = { geometry: { type: 'Polygon', coordinates: [[[4, 45], [5.5, 45], [5.5, 46.5], [4, 46.5], [4, 45]]] },
      properties: { rules: [{ vehicle_type_id: ['scooter'], station_parking: false }] } };
    const fencing = (...features: object[]) => ({ data: { geofencing_zones: { features } } }) as ParkingZonesFeed;
    expect(normalize([station], fencing(wide, zone))[0].mandatory).toBe(false);
    expect(normalize([station], fencing(zone, wide))[0].mandatory).toBe(true);
    const away = [[5, 46], [5.1, 46], [5.1, 46.1], [5, 46.1], [5, 46]];
    const parts = { ...zone, geometry: { type: 'MultiPolygon', coordinates: [[away], [square]] } };
    expect(normalize([station], fencing(parts, wide))[0].mandatory).toBe(true);
  });
  it("reads a bay's rule from the street around it, not from a zone that is only the bay", () => {
    // Voi Duisburg (25 Oct 2026): a zone per bay, the bay's own area, with station_parking true.
    const around = (d: number) => [[4.85 - d, 45.75 - d], [4.85 + d, 45.75 - d], [4.85 + d, 45.75 + d], [4.85 - d, 45.75 + d], [4.85 - d, 45.75 - d]];
    const bay = { ...station, station_area: { type: 'MultiPolygon', coordinates: [[around(0.0001)]] } };
    const rules = (station_parking: boolean, ride_end_allowed = true) => ({ rules: [{ ride_end_allowed, station_parking }] });
    const ownZone = { geometry: { type: 'MultiPolygon', coordinates: [[around(0.0001000004)]] }, properties: rules(true) };
    const noParking = { geometry: { type: 'Polygon', coordinates: [around(0.001)] }, properties: rules(true, false) };
    const freeFloating = { geometry: { type: 'MultiPolygon', coordinates: [[square]] }, properties: rules(false) };
    const fencing = (...features: object[]) => ({ data: { geofencing_zones: { features } } }) as ParkingZonesFeed;
    expect(normalize([bay], fencing(ownZone, freeFloating))[0].mandatory).toBe(false);
    expect(normalize([bay], fencing(ownZone, noParking, freeFloating))[0].mandatory).toBe(true);
    expect(normalize([bay], fencing(ownZone))[0].mandatory).toBe(false);
    expect(normalize([bay], fencing(noParking, freeFloating))[0].mandatory).toBe(true);
    expect(normalize([station], fencing(ownZone, freeFloating))[0].mandatory).toBe(true);
  });
  it('ignores expired and future mandatory zones', () => {
    for (const time of [{ end: 1 }, { start: '2099-01-01T00:00:00Z' }]) {
      expect(normalize([station], { data: { geofencing_zones: { features: [{ ...zone,
        properties: { ...zone.properties, ...time } }] } } })[0].mandatory).toBe(false);
    }
  });
  it('keeps empty virtual parking bays and removes locations where returns are disabled', () => {
    const locations = normalize([station, { ...station, station_id: 'closed' }]);
    const usable = filterReturningParking(locations, { data: { stations: [
      { station_id: 'bay', is_installed: false, is_returning: true },
      { station_id: 'closed', is_returning: false },
    ] } });
    expect(usable).toHaveLength(1);
    expect(usable[0].id).toBe('dott_fr_lyon:bay');
  });
  it('deduplicates IDs and does not infer mandatory parking without a published rule', () => {
    expect(normalize([station, station], {})).toHaveLength(1);
    expect(normalize([station], {})[0].mandatory).toBe(false);
  });
  it("leaves out the stations a feed's operator made as tests, as Ryde's in Larvik", () => {
    const larvik = REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === 'ryde_no_larvik')!;
    const ryde = { data: { vehicle_types: [{ vehicle_type_id: 'YRY:VehicleType:1', form_factor: 'scooter_standing', propulsion_type: 'electric' }] } };
    const stations = [['YRY:Station:station104765', 'rush'], ['YRY:Station:station104766', 'åpne'],
      ['YRY:Station:station123193', 'BPZ - få opp en blir parking her'], ['YRY:Station:bay', 'BPZ - Torget']]
      .map(([id, text]) => ({ ...station, station_id: id, name: [{ language: 'no', text }], lat: 59.0535, lon: 10.0768 }));
    expect(normalizeParkingLocations(larvik, ryde, { data: { stations } }, {}).map(location => location.name)).toEqual(['BPZ - Torget']);
    // Asker's "åpne", made with Larvik's, stands on a football pitch; its "parkering " is a place.
    const asker = REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === 'ryde_no_asker')!;
    const askerStations = [['YRY:Station:station104668', 'åpne'], ['YRY:Station:station105338', 'parkering ']]
      .map(([id, text]) => ({ ...station, station_id: id, name: [{ language: 'no', text }], lat: 59.8136, lon: 10.4283 }));
    expect(normalizeParkingLocations(asker, ryde, { data: { stations: askerStations } }, {}).map(location => location.name))
      .toEqual(['parkering']);
  });
  it("makes every bay where rides must end of a feed whose rule is the system's, as Bolt's in Liverpool", () => {
    const liverpool = REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === 'bolt_gb_liverpool')!;
    // Bolt's feed: no ending a ride but in a bay's own zone, and no bay flagged.
    const fencing = { data: { global_rules: [{ ride_start_allowed: true, ride_end_allowed: false, ride_through_allowed: false }],
      geofencing_zones: { features: [] } } } as unknown as ParkingZonesFeed;
    const bay = { ...station, name: [{ language: 'en', text: 'Liverpool - Citybike - Ropeworks Square' }], lat: 53.4024, lon: -2.97725 };
    expect(normalizeParkingLocations(liverpool, types, { data: { stations: [bay] } }, fencing))
      .toMatchObject([{ id: 'bolt_gb_liverpool:bay', provider: 'bolt', mandatory: true }]);
  });
  it('reads the small zones of a feed that lists no station as its spots, where its catalog says so', () => {
    const oostende = REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.id === 'hoppy_be_oostende')!;
    const metre = 1 / 111_320;
    const box = (lat: number, lon: number, size: number) => [[[[lon, lat], [lon + size * metre, lat], [lon + size * metre, lat + size * metre],
      [lon, lat + size * metre], [lon, lat]]]];
    const hoppyZone = (coordinates: number[][][][], rule: object) => ({ geometry: { type: 'MultiPolygon', coordinates },
      properties: { rules: [{ vehicle_type_ids: ['scooter'], ride_start_allowed: true, ride_end_allowed: true, ride_through_allowed: true, ...rule }] } });
    const spots = (features: object[], everywhere = false, flagged = true, stations: object[] = []) => normalizeParkingLocations(
      { ...oostende, parkingZones: flagged || undefined }, types, { data: { stations } } as ParkingStationsFeed,
      { data: { global_rules: [{ ride_end_allowed: everywhere }], geofencing_zones: { features } } } as unknown as ParkingZonesFeed);
    const small = [hoppyZone(box(51.22, 2.91, 10), {}), hoppyZone(box(51.23, 2.92, 10), {})];
    const features = [...small, hoppyZone(box(51.21, 2.93, 1200), {}), hoppyZone(box(51.225, 2.915, 40), { maximum_speed_kph: 8 }),
      hoppyZone(box(51.226, 2.916, 10), { ride_end_allowed: false }), hoppyZone(box(51.227, 2.917, 10), { vehicle_type_ids: ['bike'] }),
      // Barcelona's is no town of this feed.
      hoppyZone(box(41.38, 2.17, 10), {})];
    const found = spots(features);
    expect(found).toEqual([
      { id: 'hoppy_be_oostende:51.22004,2.91004', provider: 'hoppy', name: 'Oostende', lat: 51.220045, lng: 2.910045, mandatory: true },
      { id: 'hoppy_be_oostende:51.23004,2.92004', provider: 'hoppy', name: 'Oostende', lat: 51.230045, lng: 2.920045, mandatory: true },
    ]);
    // Kept while the zones come in another order, as they have no id of their own.
    expect(spots([...features].reverse()).map(spot => spot.id).sort()).toEqual(found.map(spot => spot.id));
    // A zone around a spot that forbids ending a ride closes it, before it in the feed or after it.
    const closing = hoppyZone(box(51.219, 2.909, 500), { ride_end_allowed: false, ride_through_allowed: false });
    expect(spots([closing, ...small]).map(spot => spot.id)).toEqual(['hoppy_be_oostende:51.23004,2.92004']);
    expect(spots([...small, closing]).map(spot => spot.id)).toEqual(['hoppy_be_oostende:51.23004,2.92004']);
    // Where a ride may end anywhere, a zone that says so too is no spot; nor is one of a feed whose catalog doesn't say so.
    expect(spots(small, true)).toEqual([]);
    expect(spots(small, false, false)).toEqual([]);
    expect(spots(small, false, false, [{ ...station, lat: 51.22, lon: 2.91 }])).toEqual([expect.objectContaining({ id: 'hoppy_be_oostende:bay' })]);
  });
  it('puts the spot of a bent zone on the zone', () => {
    const rijeka = REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.id === 'hoppy_hr_rijeka')!;
    // An L along two streets, 40 m each way and 2 m wide: its middle is in the block between them.
    const m = 1 / 111_320, at = (x: number, y: number) => [14.44 + x * m, 45.33 + y * m];
    const bent = [at(0, 0), at(40, 0), at(40, 2), at(2, 2), at(2, 40), at(0, 40), at(0, 0)];
    const [spot] = normalizeParkingLocations(rijeka, types, { data: { stations: [] } }, { data: { global_rules: [{ ride_end_allowed: false }],
      geofencing_zones: { features: [{ geometry: { type: 'Polygon', coordinates: [bent] }, properties: { rules: [{ ride_end_allowed: true }] } }] } } });
    expect([spot.lng, spot.lat]).toEqual(at(2, 2).map(degrees => expect.closeTo(degrees, 5)));
  });
});
