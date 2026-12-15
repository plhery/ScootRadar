import { PROVIDER_KEYS, SWISS_PROVIDER_KEYS } from '@/generated/providers';
import type { CoveredCity } from '@/lib/coveredCities';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsCenter, boundsContainPoint, boundsIntersect } from '@/lib/geo';
import { REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, serviceAreas } from '@/lib/regionalScooterSystems';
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
/**
 * The id of the town of scooters or of bikes alone whose box holds the point, the smallest where boxes overlap (a
 * town's inside its region's); none outside every box. The cache counts the
 * views of each town by it (scootradar_town_requests_total, docs/OBSERVABILITY.md).
 */
export function townAt(lat: number, lng: number): string | undefined {
  townBoxes ??= [...CATALOG_CITIES, ...BIKE_CATALOG_CITIES].sort((a, b) => boxArea(a.bounds) - boxArea(b.bounds));
  return townBoxes.find(town => boundsContainPoint(town.bounds, lat, lng))?.id;
}

/**
 * The Swiss operators in the view, from each town's own list (`providers` in data/swiss-scooter-areas.json): those of
 * the towns whose centre is in the view, or, in a view holding none, of the town meeting it whose centre is nearest
 * the view's. The towns' boxes are padded and overlap, Winterthur's holding Kloten's and Opfikon's, so a box meeting
 * the view says little: Winterthur, where Voi alone rents scooters, would list Zürich's operators. Until 15 December
 * 2026 every Swiss view listed all seven, so Bird with none in Zürich, which it left on 7 December, and in Bern,
 * where it never ran. An operator with scooters in the view is listed anyway, by the dock, whatever the towns say.
 */
export function swissProvidersForViewport(bounds: MapBounds): string[] {
  const meeting = SWISS_SCOOTER_AREAS.filter(area => boundsIntersect(area.bounds, bounds));
  if (!meeting.length) return [];
  let towns = meeting.filter(area => boundsContainPoint(bounds, area.center[0], area.center[1]));
  if (!towns.length) {
    const [lat, lng] = boundsCenter(bounds);
    const scale = Math.cos(lat * Math.PI / 180);
    const distance = (area: (typeof meeting)[number]) => (area.center[0] - lat) ** 2 + ((area.center[1] - lng) * scale) ** 2;
    towns = [meeting.reduce((nearest, area) => distance(area) < distance(nearest) ? area : nearest)];
  }
  const here = new Set(towns.flatMap(area => area.providers));
  return SWISS_PROVIDER_KEYS.filter(key => here.has(key));
}

// Independent of counts and saved filters: empty batteries or a temporary
// outage must not make a provider switch disappear. With bikes asked for (`kinds`), the providers of the
// feeds of bikes alone too (bikesOnly), as Dott and Voi in Paris; by default, as the apps, scooters alone.
export function providersForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>): string[] {
  const providers = new Set<string>(swissProvidersForViewport(bounds));
  for (const system of wantsBikes(kinds) ? [...REGIONAL_SCOOTER_SYSTEMS, ...REGIONAL_BIKE_SYSTEMS] : REGIONAL_SCOOTER_SYSTEMS) {
    if (serviceAreas(system).some(area => boundsIntersect(area.bounds, bounds))) providers.add(system.provider);
  }
  return PROVIDER_KEYS.filter(key => providers.has(key));
}

/** The providers of the feeds of bikes alone (bikesOnly, towns of bikes alone) in the view: the Filters sheet's Bikes group lists them with Both chosen. */
export function bikeOnlyProvidersForViewport(bounds: MapBounds): string[] {
  const providers = new Set(REGIONAL_BIKE_SYSTEMS
    .filter(system => serviceAreas(system).some(area => boundsIntersect(area.bounds, bounds)))
    .map(system => system.provider));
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
