import type { CollectableScooterFeed } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { ParkingSnapshot } from '../src/lib/parking';
import { feedLeft } from '../src/lib/departedProviders';
import { statusAge } from '../src/lib/feedValidation';
import { limeAccount } from './limeApp';
import { inStorehouse } from './mapChecks';
import { isBike, VEHICLE_KINDS, type VehicleKind } from '../src/lib/vehicleKinds';

/**
 * Of a collection that asked for some kinds alone (SourceVehicles.kinds), those kinds; undefined for one that asked for
 * every kind, as most do.
 */
const askedKinds = (kinds: readonly VehicleKind[] | undefined) =>
  kinds && VEHICLE_KINDS.some(kind => !kinds.includes(kind)) ? [...kinds] : undefined;

/**
 * The bikes a collection that left them out keeps from the one before (FeedSnapshot.keptBikes): those of the last that
 * asked for them, with when it read them.
 */
function keptBikes(old: FeedSnapshot | undefined): FeedSnapshot['keptBikes'] {
  if (!old || old.skipped) return undefined;
  if (old.kinds && !old.kinds.includes('bike')) return old.keptBikes;
  const vehicles = old.vehicles.filter(isBike);
  return vehicles.length && old.observedAt > 0 ? { observedAt: old.observedAt, vehicles } : undefined;
}

/**
 * Since when the operator has said the feed's season is over (FeedSnapshot.seasonOverSince), for a collection that says
 * it is: kept from the record before while it said so too, from now when it did not; unknown, and left out, for a season
 * already closed before the cache kept it.
 */
function seasonOverSince(old: FeedSnapshot | undefined): Pick<FeedSnapshot, 'seasonOverSince'> {
  if (!old?.seasonOver) return { seasonOverSince: Date.now() };
  return old.seasonOverSince !== undefined ? { seasonOverSince: old.seasonOverSince } : {};
}

/**
 * How long a feed's collections take, smoothed over the last few so that one slow answer does not
 * make a quick feed slow (collectsSlowly in scooterSnapshots.ts).
 */
export const smoothedCollectionMs = (previous: number | undefined, took: number) =>
  Math.round(previous === undefined ? took : (2 * previous + took) / 3);

/**
 * Collects the feed and publishes its record. A feed in its seasonal pause (`paused`, snapshotPaused) is expected to
 * fail: nextbike's small towns answer 404 all winter, Frýdek-Místek's from 7 December 2026 to its season in March, and
 * its retries logged 144 failures a day. In a pause only the first failure of a run is logged, marked paused. And a feed
 * of Veo's, which lists a fleet in the storehouse as free, lists nothing then, until scooters stand elsewhere again: all
 * 331 in Rochester stood in one yard on 27 December 2026. Of Veo's alone: another operator's feed is empty, as a rule,
 * while its scooters are in store, and the first ones it puts back may well all wait round one station. So does the feed
 * of any operator that has left the town (data/departed-providers.json): Spin's at UC San Diego, empty since it left on 1
 * December 2026, listed 143 scooters within 15 m of each other on the 29th, while the university says it is gone.
 */
export async function collectSnapshotFeed(
  definition: CollectableScooterFeed,
  old: FeedSnapshot | undefined,
  publish: (record: FeedSnapshot) => void,
  collectParking?: () => Promise<ParkingSnapshot | undefined>,
  paused = false,
) {
  const base = { id: definition.id, source: definition.source, provider: definition.provider, coverage: definition.coverage,
    ...(definition.standsStill ? { standsStill: true as const } : {}) };
  let record: FeedSnapshot;
  const started = performance.now();
  try {
    const result = await definition.collect();
    const away = (paused && definition.provider === 'veo') || feedLeft(definition.id, Date.now());
    const vehicles = away && inStorehouse(result.vehicles) ? [] : result.vehicles;
    const kinds = askedKinds(result.kinds);
    // A collection of scooters alone keeps the bikes the last one that asked for them read, to stand faded.
    const kept = kinds && !kinds.includes('bike') && !result.skipped ? keptBikes(old) : undefined;
    record = { ...base, ...(result.reads ? { reads: result.reads } : {}), vehicles, observedAt: result.observedAt ?? Date.now(),
      attemptedAt: Date.now(), collectedAt: Date.now(), stale: result.stale, failed: false, skipped: result.skipped ?? false,
      collectionMs: smoothedCollectionMs(old?.collectionMs, performance.now() - started),
      ...(result.seasonOver ? { seasonOver: true, ...seasonOverSince(old) } : {}), ...(kinds ? { kinds } : {}), ...(kept ? { keptBikes: kept } : {}),
      // Stations that could not be read are none until the next read, which shows their bikes as free ones (fetchBikeStations):
      // the last read's, kept, said "0 bikes" at every one, over the bikes themselves. A paused feed's are none.
      ...(!result.skipped && result.stations ? { stations: result.stations } : {}),
      parking: result.skipped || (paused && !vehicles.length) ? undefined : result.parking ?? old?.parking };
  } catch (error) {
    record = { ...base, vehicles: old?.vehicles ?? [], observedAt: old?.observedAt ?? 0,
      attemptedAt: Date.now(), collectedAt: old?.collectedAt, stale: true, failed: true, skipped: false,
      ...(old?.collectionMs !== undefined ? { collectionMs: old.collectionMs } : {}),
      // A failure says nothing of the season: a region closed for it stays closed. Its scooters, kept, are still of
      // the kinds the last success asked for.
      ...(old?.seasonOver ? { seasonOver: true, ...(old.seasonOverSince !== undefined ? { seasonOverSince: old.seasonOverSince } : {}) } : {}),
      ...(old?.kinds ? { kinds: old.kinds } : {}),
      ...(old?.keptBikes ? { keptBikes: old.keptBikes } : {}), ...(old?.stations ? { stations: old.stations } : {}),
      parking: paused ? undefined : old?.parking };
    if (!paused || !old?.failed) console.warn(JSON.stringify({ event: 'snapshot_feed_failed', feed: definition.id,
      error: error instanceof Error ? error.message : String(error), ...statusAge(error), ...limeAccount(error),
      ...(paused ? { paused: true } : {}) }));
  }
  publish(record);
  // A skipped feed, as a region its operator has paused, has no parking either. Nor has one on its seasonal break that
  // fails or lists nothing: Dott took Trondheim's and Stjørdal's parking file down with their scooters in November 2026,
  // and each read of it for a map opened there failed. Back early, with scooters listed, its parking is read again.
  if (!collectParking || record.skipped || (paused && (record.failed || !record.vehicles.length))) return;
  try {
    record = { ...record, parking: await collectParking() };
  } catch (error) {
    record = { ...record, parking: old?.parking ? { ...old.parking, stale: true } : undefined };
    console.warn(JSON.stringify({ event: 'parking_feed_failed', feed: definition.id,
      error: error instanceof Error ? error.message : String(error), ...statusAge(error) }));
  }
  publish(record);
}
