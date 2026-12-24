import catalog from '../../data/departed-providers.json';
import { PROVIDER_KEYS } from '@/generated/providers';
import type { DepartedProvider } from '@/generated/scooterApi';
import { CATALOG_CITIES, swissProvidersForViewport } from '@/lib/catalogCoverage';
import { boundsCenter, boundsContainPoint, boundsIntersect } from '@/lib/geo';
import { REGIONAL_SCOOTER_SYSTEMS, serviceAreas } from '@/lib/regionalScooterSystems';
import type { MapBounds } from '@/lib/types';
import { SCOOTERS_ONLY, type VehicleKind } from '@/lib/vehicleKinds';

// Where an operator has left a town the map showed its scooters in (data/departed-providers.json), as Bird left Zürich
// on 7 December 2026 and dozens of towns in Italy, Spain and the US from 1 December: for about a month the map lists it
// there greyed, with a waving hand in place of a count, and a tap says it has left, rather than showing it with none
// until its feed is retired. Each area names its source, and the day it was read.

/** A town an operator has left, as data/departed-providers.json lists it. */
export interface DepartedArea {
  /** The id of the feed that was read there, as `bird_it_rome`, or the Swiss system's, as `bird-zurich`. */
  id: string;
  provider: string;
  city: string;
  country: string;
  bounds: MapBounds;
  /** The day it left, "YYYY-MM-DD". */
  left: string;
  /** The last day it is listed, in place of its month, where its feed is read again that day before it is retired. */
  until?: string;
  /** The ids of its other feeds beside the town that list no scooter either, as Bird Porto's beside Maia. */
  emptyNearby?: string[];
  /** Its scooters alone went: it still rents bikes there, as Dott in Bruxelles, so the map doesn't say it has left. */
  bikesStay?: boolean;
  source: string;
  checked: string;
  note?: string;
}

/** How many days from the day it left an operator is listed as gone: about a month (data/departed-providers.json). */
export const FAREWELL_DAYS: number = catalog.days;

const DAY_MS = 86_400_000;

export const DEPARTED_AREAS: readonly DepartedArea[] = catalog.providers.flatMap(({ provider, areas }) =>
  areas.map(area => ({ ...area, provider })));

/**
 * Whether the operator left the area less than FAREWELL_DAYS ago, counted from the start of that day in UTC, or, where
 * the area says until when it is listed, whether that day is not over.
 */
export function farewellHolds(area: Pick<DepartedArea, 'left' | 'until'>, now: number): boolean {
  const left = Date.parse(`${area.left}T00:00:00Z`);
  return now >= left && now < (area.until ? Date.parse(`${area.until}T00:00:00Z`) + DAY_MS : left + FAREWELL_DAYS * DAY_MS);
}

/**
 * Whether the feed (`us:spin_us_san_francisco`) is of a town its operator has left, though it is still read: its zones
 * bind nobody any more. Not one whose operator still rents bikes there.
 */
export function feedLeft(feedId: string, now: number, areas: readonly DepartedArea[] = DEPARTED_AREAS): boolean {
  const id = feedId.slice(feedId.indexOf(':') + 1);
  return areas.some(area => area.id === id && !area.bikesStay && now >= Date.parse(`${area.left}T00:00:00Z`));
}

/**
 * Whether the provider still has a feed that is read in the view: a Swiss town's own list, or a catalog system not of
 * `areas`, nor one the area it is asked for (`left`) names as empty too.
 */
function stillRunsIn(provider: string, bounds: MapBounds, areas: readonly DepartedArea[], left: DepartedArea): boolean {
  if (swissProvidersForViewport(bounds).includes(provider)) return true;
  return REGIONAL_SCOOTER_SYSTEMS.some(system => system.provider === provider && !areas.some(area => area.id === system.id)
    && !left.emptyNearby?.includes(system.id)
    && serviceAreas(system).some(area => boundsIntersect(area.bounds, bounds)));
}

/**
 * Whether the view is of another town than the area's: it holds the centre of a town of the catalogs, and not that of the
 * area's own. The boxes overlap: Zürich's reaches Winterthur, Uster and Wädenswil, where Bird never ran, and they were
 * told that Bird had left Zürich. A view of streets, with no town's centre in it, is taken for the area's, and so is any
 * view of an area whose town the catalogs don't have, as New York for Bird's Bronx and Queens.
 */
function ofAnotherTown(area: DepartedArea, bounds: MapBounds): boolean {
  const centred = (city: (typeof CATALOG_CITIES)[number]) => boundsContainPoint(bounds, city.center[0], city.center[1]);
  // The catalogs name a town of the US or Canada with its state, as "Dallas, TX".
  const own = CATALOG_CITIES.filter(city => city.country === area.country && city.city.split(', ')[0] === area.city);
  return own.length > 0 && !own.some(centred) && CATALOG_CITIES.some(centred);
}

/**
 * The providers that have left the view's town within FAREWELL_DAYS (or until the day the area says), in catalogue order,
 * each with the town nearest the view's centre of those it left in view, and the day: those with an area of
 * DEPARTED_AREAS meeting the view, unless the view is of another town (ofAnotherTown), or another feed of theirs that is
 * still read meets it too (Bird in a view reaching Basel from Zürich). Whether its scooters are counted in the view is
 * the map's to judge. Scooters only: none for a view of bikes alone.
 */
export function departedProvidersForViewport(bounds: MapBounds, now: number, kinds?: ReadonlySet<VehicleKind>,
  areas: readonly DepartedArea[] = DEPARTED_AREAS): DepartedProvider[] {
  if (!(kinds ?? SCOOTERS_ONLY).has('scooter')) return [];
  const here = areas.filter(area => farewellHolds(area, now) && boundsIntersect(area.bounds, bounds)
    && !ofAnotherTown(area, bounds));
  if (!here.length) return [];
  const [lat, lng] = boundsCenter(bounds);
  const scale = Math.cos(lat * Math.PI / 180);
  const distance = (area: DepartedArea) => {
    const [areaLat, areaLng] = boundsCenter(area.bounds);
    return (areaLat - lat) ** 2 + ((areaLng - lng) * scale) ** 2;
  };
  const nearest = new Map<string, DepartedArea>();
  for (const area of here) {
    const best = nearest.get(area.provider);
    if (!best || distance(area) < distance(best)) nearest.set(area.provider, area);
  }
  return PROVIDER_KEYS.filter(key => nearest.has(key) && !stillRunsIn(key, bounds, areas, nearest.get(key)!))
    .map(key => {
      const { provider, city, left, bikesStay } = nearest.get(key)!;
      return { provider, city, left, ...(bikesStay ? { bikesStay } : {}) };
    });
}
