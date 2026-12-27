import { afterEach, expect, it, vi } from 'vitest';
import { fetchJson } from './scooterFeeds';
import { fetchFeedZones } from './zoneFeeds';
vi.mock('./scooterFeeds', async importOriginal => ({ ...await importOriginal<typeof import('./scooterFeeds')>(), fetchJson: vi.fn() }));
afterEach(() => { vi.restoreAllMocks(); });

const base = 'https://zones.example/gbfs/';
const source = { discoveryUrl: `${base}gbfs.json`, baseUrl: base };
const square = (east: number) => [[[[4.8, 45.7], [east, 45.7], [east, 45.8], [4.8, 45.8], [4.8, 45.7]]]];

/** Answers as the cache does for a packed document (UpstreamJsonCache.packWith): parsed anew each time `data` is read. */
function publish(feed: { fetchedAt: number; features: () => unknown[] }) {
  const reads = { zones: 0 };
  vi.mocked(fetchJson).mockImplementation(async url => ({ stale: false, fetchedAt: feed.fetchedAt, get data() {
    if (url === source.discoveryUrl) return { data: { feeds: ['geofencing_zones', 'vehicle_types'].map(name => ({ name, url: `${base}${name}.json` })) } };
    if (url.endsWith('vehicle_types.json')) return { data: { vehicle_types: [{ vehicle_type_id: 'scooter', form_factor: 'scooter_standing', propulsion_type: 'electric' }] } };
    reads.zones++;
    return { data: { geofencing_zones: { type: 'FeatureCollection', features: feed.features() } } };
  } }));
  return reads;
}

const noParking = (east: number, times: { start?: string; end?: string } = {}) => ({ type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: square(east) },
  properties: { ...times, rules: [{ ride_start_allowed: true, ride_end_allowed: false, ride_through_allowed: true }] } });

it('reads a feed\'s zones again only once its document has been fetched anew', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-12-27T12:00:00Z'));
  const feed = { fetchedAt: 10, features: () => [noParking(4.9)] };
  const reads = publish(feed);
  const first = await fetchFeedZones('new-document', 'dott', source);
  expect(first).toHaveLength(1);
  const once = reads.zones;
  expect(await fetchFeedZones('new-document', 'dott', source)).toBe(first);
  expect(reads.zones).toBe(once);
  feed.features = () => [noParking(4.9), noParking(5)];
  feed.fetchedAt = 20;
  expect(await fetchFeedZones('new-document', 'dott', source)).toHaveLength(2);
});

it('applies a zone that starts and ends within the hour of an unchanged document', async () => {
  const feed = { fetchedAt: 10, features: () => [noParking(4.9, { start: '2026-12-27T12:15:00Z', end: '2026-12-27T12:30:00Z' })] };
  publish(feed);
  const zonesAt = async (time: string) => {
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse(`2026-12-27T${time}:00Z`));
    return (await fetchFeedZones('dated-zone', 'dott', source)).length;
  };
  expect(await zonesAt('12:00')).toBe(0);
  expect(await zonesAt('12:20')).toBe(1);
  expect(await zonesAt('12:35')).toBe(0);
});
