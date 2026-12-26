import { fetchedStatusObservedAt, validateDiscovery, validateTypes, validateStations, validateStationStatus } from './feedValidation';
import { feedBase, type RegionalScooterSystem } from './regionalScooterSystems';
import { discoveryFeedEntries, discoveredFeedUrl, fetchJson } from './scooterFeeds';
import { filterReturningParking, nextParkingRuleChange, normalizeParkingLocations,
  type ParkingStationsFeed, type ParkingStatusFeed, type ParkingTypesFeed, type ParkingZonesFeed } from './parking';
import type { ParkingLocation } from './types';
import { fetchLilleParking } from './lilleParking';

/** Each system's parking, and which documents it was made of (CachedJson.fetchedAt): the documents themselves are not kept here. */
const normalized = new Map<string, { documents: string; until: number; locations: ParkingLocation[] }>();

export async function fetchRegionalParking(system: RegionalScooterSystem) {
  if (system.id === 'lime_fr_lille') return fetchLilleParking(system);
  const discovery = await fetchJson<Parameters<typeof discoveryFeedEntries>[0]>(system.discoveryUrl, { revalidate: 3600, validate: validateDiscovery });
  const entries = discoveryFeedEntries(discovery.data);
  const base = feedBase(system);
  const informationUrl = discoveredFeedUrl(entries, 'station_information', base);
  const typesUrl = discoveredFeedUrl(entries, 'vehicle_types', base);
  if (!informationUrl || !typesUrl) return { locations: [], stale: discovery.stale, observedAt: Date.now() };
  const zonesUrl = discoveredFeedUrl(entries, 'geofencing_zones', base);
  const [information, types, zones] = await Promise.all([
    fetchJson<ParkingStationsFeed>(informationUrl, { revalidate: 3600, validate: validateStations }),
    fetchJson<ParkingTypesFeed>(typesUrl, { revalidate: 3600, validate: validateTypes }),
    zonesUrl ? fetchJson<ParkingZonesFeed>(zonesUrl, { revalidate: 3600 }) : { data: {}, stale: false, fetchedAt: 0 },
  ]);
  const documents = [information, types, zones].map(document => document.fetchedAt).join();
  const now = Date.now();
  let cached = normalized.get(system.id);
  // A zone's rules apply only from its start to its end, so evaluate them again at the next of those times
  // even when no document changed.
  if (!cached || cached.documents !== documents || now >= cached.until) {
    if (!Array.isArray(information.data.data?.stations) || !Array.isArray(types.data.data?.vehicle_types)) throw new Error('Invalid parking metadata');
    cached = { documents, until: nextParkingRuleChange(zones.data, now),
      locations: normalizeParkingLocations(system, types.data, information.data, zones.data, now) };
    normalized.set(system.id, cached);
  }
  // A zone that is a parking spot has no station's status.
  const statusUrl = system.parkingZones ? undefined : discoveredFeedUrl(entries, 'station_status', base);
  const status = statusUrl && cached.locations.length
    ? await fetchJson<ParkingStatusFeed>(statusUrl, { revalidate: 30, validate: validateStationStatus }) : { data: {} as ParkingStatusFeed, stale: false };
  if (statusUrl && cached.locations.length && !Array.isArray(status.data.data?.stations)) throw new Error('Invalid parking status');
  return { locations: filterReturningParking(cached.locations, status.data),
    observedAt: statusUrl && cached.locations.length ? fetchedStatusObservedAt(status)
      : Math.min(Date.now(), information.fetchedAt + 3600_000),
    stale: discovery.stale || information.stale || types.stale || zones.stale || status.stale };
}
