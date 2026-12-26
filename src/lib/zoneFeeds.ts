import { validateDiscovery, validateTypes } from './feedValidation';
import { fetchGcooZones, type GcooZoneSource } from './gcooZones';
import { discoveryFeedEntries, discoveredFeedUrl, fetchJson } from './scooterFeeds';
import { nextZoneChange, normalizeZones, validateZones, type StoredZone, type ZonesFeed, type ZoneTypesFeed } from './zones';

/** Where a GBFS feed's zones are found: its discovery document, and the address its documents must be under. */
export interface GbfsZoneSource {
  discoveryUrl: string;
  baseUrl: string;
  /** sharedmobility.ch asks its clients to name themselves. */
  authenticated?: boolean;
}

/** Zones the cache has from the feed's own collections, as RideMovi's (server/ridemoviRules.ts): it fails until they are read. */
export interface CollectedZoneSource { read: () => Promise<StoredZone[]> }

/** A GBFS feed's documents, GCOO's area file, which has its American towns' zones (gcooZones.ts), or what the cache collected. */
export type ZoneSource = GbfsZoneSource | GcooZoneSource | CollectedZoneSource;

/** Each feed's zones, and which documents they were made of (CachedJson.fetchedAt): the documents themselves are not kept here. */
const normalized = new Map<string, { documents: string; until: number; result: StoredZone[] }>();

/** The zones of one feed, from documents kept for an hour: none when it publishes none, or no scooter type. */
export async function fetchFeedZones(feedId: string, provider: string, source: ZoneSource): Promise<StoredZone[]> {
  if ('read' in source) return source.read();
  if ('gcooAreasUrl' in source) return fetchGcooZones(feedId, provider, source);
  const options = { authenticated: source.authenticated, revalidate: 3600 };
  const discovery = await fetchJson<Parameters<typeof discoveryFeedEntries>[0]>(source.discoveryUrl,
    { ...options, validate: validateDiscovery });
  const entries = discoveryFeedEntries(discovery.data);
  const zonesUrl = discoveredFeedUrl(entries, 'geofencing_zones', source.baseUrl);
  const typesUrl = discoveredFeedUrl(entries, 'vehicle_types', source.baseUrl);
  if (!zonesUrl || !typesUrl) return [];
  const [types, zones] = await Promise.all([
    fetchJson<ZoneTypesFeed>(typesUrl, { ...options, validate: validateTypes }),
    fetchJson<ZonesFeed>(zonesUrl, { ...options, validate: validateZones }),
  ]);
  const documents = `${types.fetchedAt},${zones.fetchedAt}`;
  const now = Date.now();
  let cached = normalized.get(feedId);
  // A zone applies only from its start to its end, so it is read again at the next of those times.
  if (!cached || cached.documents !== documents || now >= cached.until) {
    cached = { documents, until: nextZoneChange(zones.data, now),
      result: normalizeZones(feedId, provider, types.data, zones.data, now) };
    normalized.set(feedId, cached);
  }
  return cached.result;
}
