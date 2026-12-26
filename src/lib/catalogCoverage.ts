import { boxIndex, listsMeeting, type BoxIndex } from '@/lib/boxIndex';
import { SWISS_WITHOUT_BIKES, SYSTEMS_WITHOUT_BIKES } from '@/generated/appBikes';
import { PROVIDER_KEYS, SWISS_PROVIDER_KEYS } from '@/generated/providers';
import type { CoveredCity } from '@/lib/coveredCities';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsCenter, boundsContainPoint, boundsIntersect } from '@/lib/geo';
import { REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, isLimeGroupFeed,
  serviceAreas, type RegionalScooterSystem } from '@/lib/regionalScooterSystems';
import type { MapBounds } from '@/lib/types';
import { wantsBikes, type VehicleKind } from '@/lib/vehicleKinds';

// Where the operators run, from the catalogs of every country, which the map page loads once its first scooters are
// in (useCatalogCoverage.ts): its start needs only the list of cities (coveredCities.ts).

/**
 * The cities with scooter data as the catalogs merge them, each with bounds enclosing its operators' areas: the
 * Swiss areas, then REGIONAL_SCOOTER_CITIES. scripts/generate-provider-catalog.mjs writes COVERED_CITIES from the
 * same merge, without the bounds, and the iOS ScooterCityCatalog with them; the address search reads this one.
 */
export const CATALOG_CITIES: (CoveredCity & { bounds: MapBounds })[] = [
  ...SWISS_SCOOTER_AREAS.map(area => ({
    id: area.id, city: area.city, country: 'CH' as const, center: [area.center[0], area.center[1]] as [number, number], bounds: area.bounds,
  })),
  ...REGIONAL_SCOOTER_CITIES.map(({ id, city, country, center, bounds }) => ({ id, city, country, center, bounds })),
];

/**
 * The towns of bikes alone (REGIONAL_BIKE_CITIES), as Paris: the website's address search finds them beside
 * CATALOG_CITIES, which they are not in, nor in COVERED_CITIES.
 */
export const BIKE_CATALOG_CITIES: (CoveredCity & { bounds: MapBounds })[] =
  REGIONAL_BIKE_CITIES.map(({ id, city, country, center, bounds }) => ({ id, city, country, center, bounds }));

const boxArea = ({ south, north, west, east }: MapBounds) => (north - south) * (east >= west ? east - west : east + 360 - west);
let townBoxes: (CoveredCity & { bounds: MapBounds })[] | undefined;
/** How near its centre a view is the town's own, whatever box holds it too. */
const TOWN_CENTRE_KM = 3;
/**
 * The id of the town of scooters or of bikes alone whose box holds the point: the one whose centre is nearest within
 * 3 km, or else the smallest, a town's inside its region's; none outside every box. Boxes overlap: Neuss's, the
 * smaller, holds the middle of Düsseldorf, whose views all counted as Neuss's until 26 December 2026. The cache counts
 * the views of each town by it (scootradar_town_requests_total, docs/OBSERVABILITY.md).
 */
export function townAt(lat: number, lng: number): string | undefined {
  townBoxes ??= [...CATALOG_CITIES, ...BIKE_CATALOG_CITIES].sort((a, b) => boxArea(a.bounds) - boxArea(b.bounds));
  const holding = townBoxes.filter(town => boundsContainPoint(town.bounds, lat, lng));
  if (holding.length < 2) return holding[0]?.id;
  const kmPerLng = 111.32 * Math.cos(lat * Math.PI / 180);
  const near = holding.map(({ id, center }) => ({ id, km: Math.hypot((center[0] - lat) * 111.2, (center[1] - lng) * kmPerLng) }))
    .filter(({ km }) => km <= TOWN_CENTRE_KM).sort((a, b) => a.km - b.km)[0];
  return (near ?? holding[0]).id;
}

/** Bikes chosen without scooters. */
export const bikesAlone = (kinds?: ReadonlySet<VehicleKind>) => wantsBikes(kinds) && !kinds!.has('scooter');

/**
 * The Swiss operators in the view, from each town's own list (`providers` in data/swiss-scooter-areas.json): those of
 * the towns whose centre is in the view, or, in a view holding none, of the town meeting it whose centre is nearest
 * the view's. The towns' boxes are padded and overlap, Winterthur's holding Kloten's and Opfikon's, so a box meeting
 * the view says little: Winterthur, where Voi alone rents scooters, would list Zürich's operators. Until 15 December
 * 2026 every Swiss view listed all seven, so Bird with none in Zürich, which it left on 7 December, and in Bern,
 * where it never ran. An operator with scooters in the view is listed anyway, by the dock, whatever the towns say.
 * With bikes alone asked for (`kinds`), those of the towns' operators that rent bikes there (appRentsBikes).
 */
export function swissProvidersForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>): string[] {
  const meeting = SWISS_SCOOTER_AREAS.filter(area => boundsIntersect(area.bounds, bounds));
  if (!meeting.length) return [];
  let towns = meeting.filter(area => boundsContainPoint(bounds, area.center[0], area.center[1]));
  if (!towns.length) {
    const [lat, lng] = boundsCenter(bounds);
    const scale = Math.cos(lat * Math.PI / 180);
    const distance = (area: (typeof meeting)[number]) => (area.center[0] - lat) ** 2 + ((area.center[1] - lng) * scale) ** 2;
    towns = [meeting.reduce((nearest, area) => distance(area) < distance(nearest) ? area : nearest)];
  }
  const here = new Set(towns.flatMap(area => bikesAlone(kinds)
    ? area.providers.filter(provider => !SWISS_WITHOUT_BIKES[area.id]?.includes(provider))
    : area.providers));
  return SWISS_PROVIDER_KEYS.filter(key => here.has(key));
}

const WITHOUT_BIKES: ReadonlySet<string> = new Set(SYSTEMS_WITHOUT_BIKES);

/**
 * Whether the app of a feed of scooters rents bikes in its town too, by data/app-bikes.json: what the feed listed over
 * weeks, never what it lists now, so that an app whose bikes are all away for a moment stays. True where it is not
 * known: a new feed, or one that listed nothing while it was looked at. A Lime market's refresh groups are one app in
 * one town: they go by the market's id (docs/bikes-beta.md, "Bikes alone").
 */
export const appRentsBikes = (system: Pick<RegionalScooterSystem, 'id' | 'limeMapTiles'>) =>
  !WITHOUT_BIKES.has(system.limeMapTiles ? system.id.replace(/_\d+$/, '') : system.id);
/** The same of a feed as the cache names it, "norway:lime_no_app_bergen_012". True for Switzerland's national ones. */
export const feedRentsBikes = (feed: { id: string }) => {
  const id = feed.id.slice(feed.id.indexOf(':') + 1);
  return !WITHOUT_BIKES.has(isLimeGroupFeed(feed) ? id.replace(/_\d+$/, '') : id);
};

/** The systems with a service area meeting the box, of a list that never changes, whose boxes are read once. */
function systemsMeeting(systems: readonly RegionalScooterSystem[]): (bounds: MapBounds) => RegionalScooterSystem[] {
  let index: BoxIndex | undefined;
  return bounds => listsMeeting(index ??= boxIndex(systems.map(system => serviceAreas(system).map(area => area.bounds))), bounds)
    .map(system => systems[system]);
}
const scooterSystemsMeeting = systemsMeeting(REGIONAL_SCOOTER_SYSTEMS);
const bikeSystemsMeeting = systemsMeeting(REGIONAL_BIKE_SYSTEMS);

// Independent of counts and saved filters: empty batteries or a temporary
// outage must not make a provider switch disappear. With bikes asked for (`kinds`), the providers of the
// feeds of bikes alone too (bikesOnly), as Dott and Voi in Paris; by default, as the apps, scooters alone.
// With bikes alone, those of scooters only where they rent bikes too (appRentsBikes): in Oslo Oslo Bysykkel, not Voi,
// Bolt and Ryde with none each (Desk [796]).
export function providersForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>): string[] {
  const providers = new Set<string>(swissProvidersForViewport(bounds, kinds));
  const alone = bikesAlone(kinds);
  for (const system of scooterSystemsMeeting(bounds)) if (!alone || appRentsBikes(system)) providers.add(system.provider);
  if (wantsBikes(kinds)) for (const system of bikeSystemsMeeting(bounds)) providers.add(system.provider);
  return PROVIDER_KEYS.filter(key => providers.has(key));
}

/** The providers of the feeds of bikes alone (bikesOnly, towns of bikes alone) in the view: the Filters sheet's Bikes group lists them with Both chosen. */
export function bikeOnlyProvidersForViewport(bounds: MapBounds): string[] {
  const providers = new Set(bikeSystemsMeeting(bounds).map(system => system.provider));
  return PROVIDER_KEYS.filter(key => providers.has(key));
}

// The operators' own envelopes rather than the merged city boxes, so a covered
// point always has at least one provider in providersForViewport.
const SERVICE_AREA_BOUNDS: MapBounds[] = [
  ...SWISS_SCOOTER_AREAS.map(area => area.bounds),
  ...REGIONAL_SCOOTER_SYSTEMS.flatMap(system => serviceAreas(system).map(area => area.bounds)),
];
const BIKE_AREA_BOUNDS: MapBounds[] = REGIONAL_BIKE_SYSTEMS.flatMap(system => serviceAreas(system).map(area => area.bounds));

/** Whether the map has data at the point: for scooters by default, as the apps ask; with bikes, in their towns too. */
export function isPointCovered(lat: number, lng: number, kinds?: ReadonlySet<VehicleKind>): boolean {
  return SERVICE_AREA_BOUNDS.some(bounds => boundsContainPoint(bounds, lat, lng)) ||
    (wantsBikes(kinds) && BIKE_AREA_BOUNDS.some(bounds => boundsContainPoint(bounds, lat, lng)));
}
