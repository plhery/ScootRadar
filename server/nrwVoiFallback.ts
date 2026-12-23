import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { Vehicle } from '../src/lib/types';
import { collectVoiRegion } from './voiApp';

/**
 * Voi's twelve feeds of North Rhine-Westphalia come from NRW.Mobidrom, the Land's mobility data platform, which stopped
 * serving them three times in the week of 14 December 2026: its feeds answered 404 on the 15th from about 13:54 to
 * 15:09 UTC and on the 17th from 10:24 to 12:54, its token server 503, and the twelve towns showed no Voi meanwhile.
 * Each town is one zone of Voi's rider map, read on 21 December 2026 through the cache's Voi session: the zone's
 * scooters were the feed's within 1% (Köln 4,123 against 4,102, Paderborn 391 against 391).
 *
 * While a feed is stale, its zone stands in (Desk [777]): the feed is asked first at every collection, as before, and
 * only once it has given no fresh positions for FALLBACK_AFTER_MS is the zone read, at most once every
 * FALLBACK_READ_MS, through the same session and pace as Voi's other zones (voiApp.ts), well under the 120 calls a
 * minute the client allows. As soon as the feed gives fresh positions again, the zone is left alone and the feed's own
 * scooters stand. A fresh feed costs Voi nothing. A stop is one feed's time on its zone, from the first read to the feed
 * serving again; the stops and their calls are counted by feed (scootradar_voi_fallback_*), on Grafana's
 * "ScootRadar — Feature use".
 *
 * The rider map names no price, and each town has one plan, so its scooters take the price the town's had last: on
 * 22 December 2026 the cards of 12,471 scooters lost theirs for up to two hours and twenty minutes.
 */
export const NRW_VOI_ZONES: ReadonlyMap<string, string> = new Map([
  ['germany:voi_de_aachen', '176'],
  ['germany:voi_de_bochum', '301'],
  ['germany:voi_de_bonn', '279'],
  ['germany:voi_de_dortmund', '186'],
  ['germany:voi_de_duesseldorf', '174'],
  ['germany:voi_de_duisburg_oberhausen', '383'],
  ['germany:voi_de_essen', '302'],
  ['germany:voi_de_koeln', '240'],
  ['germany:voi_de_moenchengladbach', '363'],
  ['germany:voi_de_muenster', '290'],
  ['germany:voi_de_paderborn', '362'],
  ['germany:voi_de_wuppertal', '330'],
]);

/** How long a feed may give no fresh positions before its zone stands in: Mobidrom's feeds are read every minute. */
export const FALLBACK_AFTER_MS = 10 * 60_000;
/** How often a standing-in zone is read at most, whatever the feed's own cadence. */
export const FALLBACK_READ_MS = 2 * 60_000;

/** The vehicles with the price the town's last record has for their kind, where they have none. */
function withTownPrice(result: SourceVehicles, record: FeedSnapshot | undefined): SourceVehicles {
  const kind = (vehicle: Vehicle) => vehicle.vehicle_type ?? 'scooter';
  const prices = new Map<string, Vehicle['pricing']>();
  for (const vehicle of record?.vehicles ?? []) {
    if (vehicle.pricing && !prices.has(kind(vehicle))) prices.set(kind(vehicle), vehicle.pricing);
  }
  if (!prices.size) return result;
  return { ...result, vehicles: result.vehicles.map(vehicle => {
    const pricing = vehicle.pricing ?? prices.get(kind(vehicle));
    return pricing ? { ...vehicle, pricing } : vehicle;
  }) };
}

interface Stop { since: number; calls: number; readAt: number; last?: SourceVehicles }
interface FeedFallback { freshAt: number; stop?: Stop; stops: number; calls: number }

export class NrwVoiFallback {
  private readonly feeds = new Map<string, FeedFallback>();

  constructor(private readonly read: (system: RegionalScooterSystem) => Promise<SourceVehicles> = collectVoiRegion,
    private readonly now: () => number = Date.now, private readonly log: (line: string) => void = console.log) {}

  /** The feed's collection, its zone standing in while the feed is stale. */
  async collect(feed: CollectableScooterFeed, system: RegionalScooterSystem, zone: string,
    record: FeedSnapshot | undefined): Promise<SourceVehicles> {
    let official: SourceVehicles | undefined;
    let failure: unknown;
    try { official = await feed.collect(); } catch (error) { failure = error; }
    const now = this.now();
    // After a start, the positions the cache held for the feed say when it was last fresh.
    const entry = this.feeds.get(feed.id) ?? { freshAt: record?.observedAt ?? now, stops: 0, calls: 0 };
    this.feeds.set(feed.id, entry);
    const observedAt = official && !official.stale ? official.observedAt ?? now : undefined;
    if (observedAt !== undefined && now - observedAt < FALLBACK_AFTER_MS) {
      entry.freshAt = Math.max(entry.freshAt, observedAt);
      if (entry.stop) {
        this.log(JSON.stringify({ event: 'nrw_voi_fallback_off', feed: feed.id, minutes: Math.round((now - entry.stop.since) / 60_000),
          calls: entry.stop.calls }));
        entry.stop = undefined;
      }
      return official!;
    }
    const own = () => {
      if (official) return official;
      throw failure;
    };
    if (now - entry.freshAt < FALLBACK_AFTER_MS) return own();
    if (!entry.stop) {
      entry.stop = { since: now, calls: 0, readAt: 0 };
      entry.stops++;
      this.log(JSON.stringify({ event: 'nrw_voi_fallback_on', feed: feed.id, zone,
        staleMinutes: Math.round((now - entry.freshAt) / 60_000) }));
    }
    const stop = entry.stop;
    if (stop.last && now - stop.readAt < FALLBACK_READ_MS) return stop.last;
    stop.readAt = now;
    stop.calls++;
    entry.calls++;
    try {
      stop.last = withTownPrice(await this.read({ ...system, voiAppZone: zone }), record);
      return stop.last;
    } catch (error) {
      console.warn(JSON.stringify({ event: 'nrw_voi_fallback_failed', feed: feed.id, zone,
        error: (error instanceof Error ? error.message : String(error)).slice(0, 300) }));
      if (stop.last) return stop.last;
      return own();
    }
  }

  /** Each of the twelve feeds, at zero before its first stop: whether its zone stands in now, its stops and their calls. */
  counts(): { feed: string; active: boolean; stops: number; calls: number }[] {
    return [...NRW_VOI_ZONES.keys()].map(feed => {
      const entry = this.feeds.get(feed);
      return { feed, active: Boolean(entry?.stop), stops: entry?.stops ?? 0, calls: entry?.calls ?? 0 };
    });
  }
}

export const nrwVoiFallback = new NrwVoiFallback();

/** The twelve NRW.Mobidrom feeds of Voi, each with its zone standing in while it is stale. */
export function withNrwVoiFallback(feeds: CollectableScooterFeed[], systems: readonly RegionalScooterSystem[],
  recordOf: (id: string) => FeedSnapshot | undefined, fallback: NrwVoiFallback = nrwVoiFallback): CollectableScooterFeed[] {
  const byId = new Map(systems.map(system => [system.id, system]));
  return feeds.map(feed => {
    const zone = NRW_VOI_ZONES.get(feed.id);
    const system = byId.get(feed.id.slice(feed.id.indexOf(':') + 1));
    if (!zone || !system || system.provider !== 'voi') return feed;
    return { ...feed, collect: () => fallback.collect(feed, system, zone, recordOf(feed.id)) };
  });
}
