'use client';

import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { cityZones, loadCityZones, zoneCitiesInView, type ZoneCity } from '@/lib/cityZones';
import { zonesLeft, zonesOffToday, type RuleZone } from '@/lib/ruleZones';
import type { MapBounds } from '@/lib/types';
import { useBackOnline } from '@/lib/useBackOnline';

const NONE: RuleZone[] = [];

/**
 * The zones of every city of those (useRuleCatalogs' zoneCities) a view from zoom 14 has reached
 * since the page was opened: each city's are loaded the first time a view reaches it, or the view
 * the cities arrive in. A city whose zones failed to load is asked for again when the view next changes,
 * or the browser is back online. Those a city sets for certain days (`days`) are there on those days
 * alone, by the clock `now`: a map left open past the last one loses them, one open since the day before gets them
 * at the first view after midnight there.
 */
export function useCityZones(view: { bounds: MapBounds; zoom: number } | null, cities: readonly ZoneCity[], now: number): RuleZone[] {
  useEffect(() => {
    for (const city of zoneCitiesInView(view, cities)) void loadCityZones(city);
  }, [cities, view]);
  useBackOnline(() => {
    for (const city of zoneCitiesInView(view, cities)) void loadCityZones(city);
  });
  const zones = useSyncExternalStore(cityZones.subscribe, cityZones.get, () => NONE);
  const off = zonesOffToday(zones, now);
  return useMemo(() => zonesLeft(zones, off), [off, zones]);
}
