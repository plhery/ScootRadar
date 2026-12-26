'use client';

import type { PathOptions } from 'leaflet';
import { Fragment } from 'react';
import { formatLocale } from '@/lib/formatLocale';
import { boundsContainPoint, boundsIntersect, polygonContainsPoint } from '@/lib/geo';
import { useI18n, type AppLocale, type TranslationKey } from '@/lib/i18n';
import { lacksIcelandic } from '@/lib/icelandic';
import { usePlaced } from '@/lib/usePlaced';
import type { RuleKind, RuleZoneShape } from '@/lib/ruleZones';
import type { MapBounds } from '@/lib/types';
import { formatWallTime } from '@/lib/uiText';
import type { ZoneDataState } from '@/lib/useZoneData';
import { measurementSystem, type UnitsChoice } from '@/lib/walking';
import type { MapZone, ZoneKind } from '@/lib/zones';

/**
 * How each kind of zone is drawn: how strongly it is filled (the stronger the rule, the
 * stronger the fill) and its edge, solid, dashed or dotted. Each kind's zones are merged
 * into one shape (zoneShapes.ts) and filled at once, so that the same rule of five
 * operators, or of an operator and the city, over a street looks like one. Parking is only
 * ever a city's (ruleZones.ts), and so is an area where scooters park only in racks or
 * marked places: a whole town centre, so barely
 * filled, within an edge of dashes and dots. So is the pavement a scooter may ride on, a line
 * rather than an area: its edge is the line
 * itself, a few pixels wide at every zoom, and it has no fill. The colours, and no riding's
 * hatching, are the appearance's (map.css).
 */
export const ZONE_STYLES: Record<RuleKind, { fillOpacity: number; edge: PathOptions }> = {
  noRide: { fillOpacity: 0.4, edge: { opacity: 0.9, weight: 1.5 } },
  noParking: { fillOpacity: 0.16, edge: { opacity: 0.9, weight: 1.5, dashArray: '6 4' } },
  slow: { fillOpacity: 0.12, edge: { opacity: 0.9, weight: 2, dashArray: '0.1 4', lineCap: 'round' } },
  parking: { fillOpacity: 0.25, edge: { opacity: 0.9, weight: 1.5 } },
  racksOnly: { fillOpacity: 0.06, edge: { opacity: 0.9, weight: 2, dashArray: '10 4 1 4', lineCap: 'round' } },
  pavement: { fillOpacity: 0, edge: { opacity: 0.85, weight: 3, lineCap: 'round', lineJoin: 'round' } },
};

/** How far, in pixels, no parking's and slow zones' edges keep from no riding's edge, and out of its zones. */
export const ZONE_EDGE_CLEARANCE = 3;

const LABELS: Record<RuleKind, TranslationKey> = {
  noRide: 'zones.noRide',
  noParking: 'zones.noParking',
  slow: 'zones.slow',
  parking: 'zones.parking',
  racksOnly: 'zones.racksOnly',
  pavement: 'zones.pavement',
};

/** The operators' kinds, the strongest rule first. */
const KINDS: ZoneKind[] = ['noRide', 'noParking', 'slow'];
/**
 * A city's, in the same order, then where scooters may park, where they may park only in racks or
 * marked places, and where they may ride on the pavement.
 */
const RULE_KINDS: RuleKind[] = [...KINDS, 'parking', 'racksOnly', 'pavement'];

const NOTES: Partial<Record<ZoneDataState, TranslationKey>> = {
  zoomIn: 'zones.zoomIn',
  // Some zones were left out of the area's answer: those drawn are named, and zoomed in, all are.
  partial: 'zones.zoomIn',
  // Those of a feed could not be read: those of the others drawn are named still.
  failed: 'zones.failed',
};

const KM_PER_MILE = 1.609344;

/** Walking pace, the speed a pavement zone allows (zones.pavement). */
const PAVEMENT_KPH = 6;

/**
 * The limits of the slow zones a line of the legend counts, given in km/h, as it says them: "6 km/h", or from the
 * least to the greatest, "6–15 km/h"; in mph where the units chosen, or else the region, measure distances in miles, as
 * walking.ts does. Each is rounded down to a whole number, once converted, unless within a tenth of the next whole one,
 * so that none is said above the limit: 6 km/h (3.73 mph) is "3 mph" and 25 km/h (15.53) "15 mph", a UK 10 mph zone
 * "10 mph", written 16 km/h (9.94) by Dott, 16.1 (10.004) by Bolt or 16.09 (9.998) (Desk cards 350, item 7, and 353),
 * and a US 8 mph zone, 12.87 km/h, "12 km/h", not 13 (fresh-eyes review of 14 November 2026).
 * As in the iPhone and Android apps (speedText). Null where one of them has none, or none is counted: the line then
 * says "Slow" alone.
 */
export function formatSpeedLimits(speedsKph: readonly (number | undefined)[], locale: AppLocale, region?: string,
  units: UnitsChoice = 'auto', unitsRegion: string | undefined = region): string | null {
  const miles = measurementSystem(unitsRegion, units) !== 'metric';
  let least = Infinity;
  let greatest = -Infinity;
  for (const speed of speedsKph) {
    if (typeof speed !== 'number' || !Number.isFinite(speed)) return null;
    const value = Math.floor((miles ? speed / KM_PER_MILE : speed) + 0.1);
    least = Math.min(least, value);
    greatest = Math.max(greatest, value);
  }
  if (!speedsKph.length) return null;
  const tag = formatLocale(locale, region);
  const speed = new Intl.NumberFormat(tag, {
    style: 'unit',
    unit: miles ? 'mile-per-hour' : 'kilometer-per-hour',
    unitDisplay: 'short',
    maximumFractionDigits: 0,
  }).format(greatest);
  // Germany's units stand in for Icelandic in a browser without it: "20 km/klst." rather than "20 km/h".
  const withUnit = lacksIcelandic(locale) ? speed.replace('/h', '/klst.') : speed;
  return least === greatest ? withUnit : `${new Intl.NumberFormat(tag, { maximumFractionDigits: 0 }).format(least)}–${withUnit}`;
}

/**
 * Whether a zone of these lines or rings reaches into the view, by the box around its points; every zone does
 * without a view. The zones are asked for, and drawn, over an area around the screen: one only there is off it.
 */
type Ring = readonly [number, number][];

function onScreen(view: MapBounds | undefined, rings: readonly Ring[], filled = true): boolean {
  if (!view) return true;
  if (view.west > view.east) return onScreen({ ...view, east: 180 }, rings, filled) || onScreen({ ...view, west: -180 }, rings, filled);
  const outer = rings[0];
  if (!outer?.length) return false;
  let south = Infinity, west = Infinity, north = -Infinity, east = -Infinity;
  for (const [lat, lng] of outer) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
    west = Math.min(west, lng);
    east = Math.max(east, lng);
  }
  if (!boundsIntersect(view, { south, west, north, east })) return false;
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const [y, x] = ring[i];
      if (boundsContainPoint(view, y, x)) return true;
      if (!filled && i === 0) continue;
      const [py, px] = ring[(i + ring.length - 1) % ring.length];
      const dx = px - x, dy = py - y;
      if (dx) for (const side of [view.west, view.east]) {
        const t = (side - x) / dx, lat = y + t * dy;
        if (t >= 0 && t <= 1 && lat >= view.south && lat <= view.north) return true;
      }
      if (dy) for (const side of [view.south, view.north]) {
        const t = (side - y) / dy, lng = x + t * dx;
        if (t >= 0 && t <= 1 && lng >= view.west && lng <= view.east) return true;
      }
    }
  }
  return filled && polygonContainsPoint(outer, view.south, view.west) &&
    !rings.slice(1).some(hole => polygonContainsPoint(hole, view.south, view.west));
}

/**
 * What the colours of the zones mean, while they are on; or why none are drawn. Each kind is named
 * once, the strongest rule first, whether the operators or a city (ruleZones.ts) set it: a city's
 * rule has a line of its own only where its hours set it apart, its swatch hatched the other way
 * as the map draws it, or where its first day is still to come; dimmer while it does not hold. Slow
 * names the limit of the slow zones it counts on screen where each has one, "Slow: 6 km/h", and so does a
 * city's slow line. Who sets the cities' rules is credited once each, small, at the foot, linked to where they
 * say so. "Zones not known here" only where the map holds none of the place's: where it does and none is near the
 * screen, there is no legend, neither that nor a word that would let riding or parking pass for allowed, as another
 * operator's may be missing.
 */
export default function ZoneLegend({ state, zones, rules = [], held = false, view }: {
  state: ZoneDataState;
  /** The operators' zones drawn. */
  zones: readonly (Pick<MapZone, 'kind' | 'maxSpeedKph'> & Partial<Pick<MapZone, 'polygons'>>)[];
  rules?: RuleZoneShape[];
  /** Whether the map holds zones of the place, an operator's or a city's, though none may be drawn. */
  held?: boolean;
  /** The screen: the limits named are those of the slow zones on it. */
  view?: MapBounds;
}) {
  const { t, locale, region, unitsRegion, units } = useI18n();
  const count = zones.length;
  const none = state === 'shown' && count === 0 && !rules.length;
  const shown = !(state === 'off' && !rules.length) && !(none && held);
  // Where it appears it is placed at once; it glides with the sheet only after that frame.
  const placed = usePlaced(shown);
  if (!shown) return null;
  const note = state === 'off' ? null : NOTES[state] ?? (none ? 'zones.none' : null);
  const named = state === 'partial' || (state === 'failed' && count > 0);
  const kinds = new Set<RuleKind>((note && !named) || state === 'off' || (state === 'shown' && count === 0) ? [] : KINDS);
  // The limits "Slow" names: the operators' slow zones' while their kinds are named, and those of the cities'
  // slow rules that hold at all hours; a city's line names its own. Only of the zones on screen.
  const slowSpeeds = kinds.has('slow') ? zones.flatMap(zone =>
    zone.kind === 'slow' && (!view || zone.polygons?.some(polygon => onScreen(view, polygon))) ? [zone.maxSpeedKph] : []) : [];
  const lines = new Map<string, { zone: RuleZoneShape; hours: string; speeds: (number | undefined)[] }>();
  const credits = new Map<string, RuleZoneShape>();
  for (const zone of [...rules].sort((a, b) => RULE_KINDS.indexOf(a.rule) - RULE_KINDS.indexOf(b.rule))) {
    if (!credits.has(zone.authority)) credits.set(zone.authority, zone);
    const hours = zone.hours?.map(({ from, until }) =>
      `${formatWallTime(from, locale, region)}–${formatWallTime(until, locale, region)}`).join(', ') ?? '';
    let speeds = slowSpeeds;
    if (hours || !zone.inForce) {
      const key = `${zone.rule} ${hours} ${zone.inForce}`;
      const line = lines.get(key) ?? { zone, hours, speeds: [] };
      lines.set(key, line);
      speeds = line.speeds;
    } else {
      kinds.add(zone.rule);
    }
    if (zone.rule === 'slow' && (zone.ring ? onScreen(view, [zone.ring]) : zone.lines.some(line => onScreen(view, [line], false)))) speeds.push(zone.maxSpeedKph);
  }
  // "Slow: 6 km/h" where each slow zone counted has a limit, else the kind's name: the text screen readers read too.
  // Riding on the pavement is at walking pace, 6 km/h, which is written in the units too: "3 mph".
  const label = (kind: RuleKind, speeds: readonly (number | undefined)[]) => {
    if (kind === 'pavement') return t(LABELS[kind], { speed: formatSpeedLimits([PAVEMENT_KPH], locale, region, units, unitsRegion) ?? '' });
    const speed = kind === 'slow' ? formatSpeedLimits(speeds, locale, region, units, unitsRegion) : null;
    return speed ? t('zones.slowSpeed', { speed }) : t(LABELS[kind]);
  };
  return (
    <div className="zone-legend glass" role="group" aria-label={t('zones.label')} data-placed={placed || undefined}>
      {/* "Zoom in to see the zones" the page has written in the visitor's language already (frameWords.ts). */}
      {note && <span className="zone-legend-note" suppressHydrationWarning>{t(note)}</span>}
      {RULE_KINDS.filter(kind => kinds.has(kind)).map(kind => (
        <span key={kind} className="zone-legend-item">
          <span className={`zone-swatch zone-swatch-${kind}`} aria-hidden="true" />
          {label(kind, slowSpeeds)}
        </span>
      ))}
      {[...lines].map(([key, { zone, hours, speeds }]) => (
        <span key={key} className="zone-legend-item zone-legend-rule" data-in-force={zone.inForce}>
          <span className={`zone-swatch zone-swatch-${zone.rule}${hours ? ' zone-swatch-timed' : ''}`} aria-hidden="true" />
          <span>
            {label(zone.rule, speeds)}{hours && ` ${hours}`}
            {!zone.inForce && ` (${t('zones.ruleNotNow')})`}
          </span>
        </span>
      ))}
      {credits.size > 0 && (
        <span className="zone-legend-credit">
          {[...credits.values()].map((zone, index) => (
            <Fragment key={zone.authority}>
              {index > 0 && ' · '}
              <a href={zone.source.url} target="_blank" rel="noopener noreferrer" title={zone.source.title}>{zone.authority}</a>
            </Fragment>
          ))}
        </span>
      )}
    </div>
  );
}
