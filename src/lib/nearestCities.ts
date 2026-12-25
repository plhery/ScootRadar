import type { CoveredCity, NearbyCoveredCity } from '@/lib/coveredCities';
import { haversineM } from '@/lib/geo';

/** The `cities` by distance from the point to their centre, nearest first. */
export function nearestCities(cities: readonly CoveredCity[], point: readonly [number, number], count: number): NearbyCoveredCity[] {
  return cities
    .map(({ id, city, country, center }) => ({ id, city, country, center, distanceM: haversineM(point[0], point[1], center[0], center[1]) }))
    .sort((a, b) => a.distanceM - b.distanceM)
    .slice(0, Math.max(0, count));
}
