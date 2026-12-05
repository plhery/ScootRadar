import { PROVIDER_KEYS, SWISS_PROVIDER_KEYS } from '@/generated/providers';
import type { CoveredCity } from '@/lib/coveredCities';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsContainPoint, boundsIntersect } from '@/lib/geo';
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

// Independent of counts and saved filters: empty batteries or a temporary
// outage must not make a provider switch disappear. With bikes asked for (`kinds`), the providers of the
// feeds of bikes alone too (bikesOnly), as Dott and Voi in Paris; by default, as the apps, scooters alone.
export function providersForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>): string[] {
  const providers = new Set<string>();
  if (SWISS_SCOOTER_AREAS.some(area => boundsIntersect(area.bounds, bounds))) {
    for (const key of SWISS_PROVIDER_KEYS) providers.add(key);
  }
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
