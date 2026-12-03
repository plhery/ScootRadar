import { parseVehicleMode, vehiclesParam, type VehicleMode } from '@/lib/vehicleMode';

export type ThemeName = 'auto' | 'light' | 'dark';
export type MapStyleName = 'calm' | 'detailed';

export interface ClientParams {
  origin: [number, number] | null;
  /**
   * The range minimum in whole metres, as given: the map shows it on a step of its units (rangeSlider.ts).
   * The battery minimum of links and filters saved before it, minBattery, is no longer read.
   */
  minRange: number | undefined;
  /** Undefined when nothing was chosen, which means automatic. */
  theme: ThemeName | undefined;
  /** Undefined when nothing was chosen, which means calm. */
  map: MapStyleName | undefined;
  /** Undefined when nothing was chosen, which means the operators' zones are shown. */
  zones: boolean | undefined;
  /** Undefined when nothing was chosen, which means scooters alone (vehicleMode.ts). */
  vehicles: VehicleMode | undefined;
  /** Undefined when nothing was chosen, which means the operators' parking bays are shown (GitHub issue #16). */
  parking: boolean | undefined;
}

/**
 * What a link to the map could carry while the map was at "/", which mark a link there as the map's
 * (mapAddress.ts, and the apps' ScooterMapLink). "tile" is the style setting of older links, and minBattery
 * the battery minimum the range minimum replaced, both still marking a link to the map. Those added since,
 * zones, minRange, vehicles and parking, are read on the map alone.
 */
export const CLIENT_PARAMETERS = ['origin', 'minBattery', 'theme', 'map', 'tile'] as const;

const THEMES = new Set<ThemeName>(['auto', 'light', 'dark']);
const MAP_STYLES = new Set<MapStyleName>(['calm', 'detailed']);

function parseCoordinate(value: string | null): [number, number] | null {
  if (!value) return null;

  const parts = value.split(',').map(part => part.trim());
  if (parts.length !== 2 || parts.some(part => part === '')) return null;

  const [lat, lng] = parts.map(Number);
  if (
    !Number.isFinite(lat) || lat < -90 || lat > 90 ||
    !Number.isFinite(lng) || lng < -180 || lng > 180
  ) {
    return null;
  }

  return [lat, lng];
}

// Whole metres, 0 for none; anything else, as a negative or a fraction, is no choice at all.
function parseMinimumRange(value: string | null): number | undefined {
  if (value === null || !/^\d+$/.test(value.trim())) return undefined;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) ? parsed : undefined;
}

// "tile" held the single map style setting before appearance and map detail were separate.
function parseTheme(value: string | null, legacyTile: string | null): ThemeName | undefined {
  if (THEMES.has(value as ThemeName)) return value as ThemeName;
  return legacyTile === 'dark' ? 'dark' : undefined;
}

function parseMapStyle(value: string | null, legacyTile: string | null): MapStyleName | undefined {
  if (MAP_STYLES.has(value as MapStyleName)) return value as MapStyleName;
  return legacyTile === 'osm' ? 'detailed' : undefined;
}

export function parseClientParams(params: URLSearchParams): ClientParams {
  const legacyTile = params.get('tile');
  return {
    origin: parseCoordinate(params.get('origin')),
    minRange: parseMinimumRange(params.get('minRange')),
    theme: parseTheme(params.get('theme'), legacyTile),
    map: parseMapStyle(params.get('map'), legacyTile),
    zones: params.get('zones') === '0' ? false : params.get('zones') === '1' ? true : undefined,
    vehicles: parseVehicleMode(params.get('vehicles')),
    parking: params.get('parking') === '0' ? false : params.get('parking') === '1' ? true : undefined,
  };
}

export function parseStoredClientParams(raw: string | null): ClientParams | null {
  if (!raw) return null;

  try {
    const stored = JSON.parse(raw) as unknown;
    if (stored === null || typeof stored !== 'object' || Array.isArray(stored)) return null;

    const record = stored as Record<string, unknown>;
    const params = new URLSearchParams();
    // Origins from older releases are intentionally ignored. Preferences may
    // persist locally, but precise map/location coordinates should not. A battery
    // minimum saved before the range minimum is dropped with the next save.
    for (const key of ['minRange', 'theme', 'map', 'tile', 'zones', 'vehicles', 'parking']) {
      if (typeof record[key] === 'string') params.set(key, record[key]);
    }

    const parsed = parseClientParams(params);
    return parsed.minRange !== undefined || parsed.theme || parsed.map ||
      parsed.zones !== undefined || parsed.vehicles !== undefined || parsed.parking !== undefined
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * The settings the map starts with: each one the link sets, over the one saved on this device. A link that sets
 * none, as one with a place or a campaign's tag alone, leaves every saved setting as it is; the place itself is
 * the link's alone, never saved, and so are its settings until the rider changes them (settingsToSave).
 */
export function startingClientParams(link: ClientParams, saved: ClientParams | null): ClientParams {
  return {
    origin: link.origin,
    minRange: link.minRange ?? saved?.minRange,
    theme: link.theme ?? saved?.theme,
    map: link.map ?? saved?.map,
    zones: link.zones ?? saved?.zones,
    vehicles: link.vehicles ?? saved?.vehicles,
    parking: link.parking ?? saved?.parking,
  };
}

/** The settings a link can set. */
export type LinkSetting = 'minRange' | 'theme' | 'map' | 'zones' | 'vehicles' | 'parking';

/** The settings this link sets: shown on the visit it opens, and not saved on the device unless the rider changes them. */
export function settingsSetBy(link: ClientParams): Set<LinkSetting> {
  return new Set((['minRange', 'theme', 'map', 'zones', 'vehicles', 'parking'] as const).filter(setting => link[setting] !== undefined));
}

/**
 * What to save on this device: the settings shown, but for those a link set for its visit and the rider has not
 * changed during it, which stay as they were saved, so that the next visit without the link shows them again.
 */
export function settingsToSave(
  shown: { minRange: number; theme: ThemeName; map: MapStyleName; zones: boolean; vehicles: VehicleMode; parking: boolean },
  saved: ClientParams | null,
  linkOnly: ReadonlySet<LinkSetting>,
): URLSearchParams {
  return serializeClientParams({
    minRange: linkOnly.has('minRange') ? saved?.minRange : shown.minRange,
    theme: linkOnly.has('theme') ? saved?.theme ?? 'auto' : shown.theme,
    map: linkOnly.has('map') ? saved?.map ?? 'calm' : shown.map,
    zones: linkOnly.has('zones') ? saved?.zones : shown.zones,
    vehicles: linkOnly.has('vehicles') ? saved?.vehicles : shown.vehicles,
    parking: linkOnly.has('parking') ? saved?.parking : shown.parking,
  });
}

export function serializeClientParams({
  minRange = 0,
  theme,
  map,
  zones = true,
  vehicles = 'scooter',
  parking = true,
}: {
  /** In whole metres, as the map shows it. */
  minRange?: number;
  theme: ThemeName;
  map: MapStyleName;
  zones?: boolean;
  vehicles?: VehicleMode;
  parking?: boolean;
}, explicit?: ReadonlySet<LinkSetting>): URLSearchParams {
  const params = new URLSearchParams();
  if (minRange !== 0 || explicit?.has('minRange')) params.set('minRange', String(minRange));
  if (theme !== 'auto' || explicit?.has('theme')) params.set('theme', theme);
  if (map !== 'calm' || explicit?.has('map')) params.set('map', map);
  if (!zones || explicit?.has('zones')) params.set('zones', zones ? '1' : '0');
  // A link that asks for scooters by name keeps asking for them: "vehicles=scooter".
  if (vehicles !== 'scooter' || explicit?.has('vehicles')) params.set('vehicles', vehiclesParam(vehicles) ?? 'scooter');
  if (!parking || explicit?.has('parking')) params.set('parking', parking ? '1' : '0');
  return params;
}

/**
 * The settings as the page's address writes them: "vehicles=scooter,bike" with its comma, as the request for them
 * and the apps' links write it, not "%2C". No other setting has one.
 */
export function addressQuery(params: URLSearchParams): string {
  return params.toString().replaceAll('%2C', ',');
}
