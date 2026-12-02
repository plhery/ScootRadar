// Santander Cycles, Transport for London's docked bike share, has no GBFS feed: TfL's open BikePoint API
// (https://api.tfl.gov.uk/BikePoint, no key; tflBikePoint in the catalogs) lists its docking stations, each a Place whose
// additionalProperties count its bikes, e-bikes and empty docks, as strings, each with the time it last changed
// (`modified`). Read as a docked share's station feeds are written in GBFS (src/lib/dockedBikes.ts), its bikes and
// stations are a GBFS docked share's: by Vélib's two kinds, a dock not installed left out, a locked one closed.
//
// One request lists them all: 798 Places, 2.2 MB of JSON, 88 kB gzipped, on 2 December 2026.

export interface BikePointPlace {
  id?: unknown;
  commonName?: unknown;
  lat?: unknown;
  lon?: unknown;
  additionalProperties?: Array<{ key?: unknown; value?: unknown; modified?: unknown }>;
}

/** A list of Places, each with an id, as TfL's BikePoint API answers. */
export function validateBikePoints(value: unknown): void {
  if (!Array.isArray(value)) throw new Error('BikePoint list is missing');
  for (const place of value) {
    if (!place || typeof place !== 'object' || typeof (place as BikePointPlace).id !== 'string') throw new Error('Invalid BikePoint ID');
  }
}

const places = (value: unknown): BikePointPlace[] => Array.isArray(value)
  ? value.filter((place): place is BikePointPlace => Boolean(place) && typeof place === 'object') : [];
const properties = (place: BikePointPlace) => Array.isArray(place.additionalProperties)
  ? place.additionalProperties.filter(property => Boolean(property) && typeof property === 'object') : [];

/**
 * When the BikePoints were last updated, as GBFS's last_updated, in seconds: the latest `modified` of any of their
 * counts. A station's is when it last changed, hours ago for one nobody has used since; the latest of them is when TfL
 * last heard from the network, 90 seconds before it answered at 00:00 UTC on 2 December 2026.
 */
export function bikePointTime(value: unknown): { last_updated?: number } {
  let latest = -Infinity;
  for (const place of places(value)) {
    for (const { modified } of properties(place)) {
      const time = typeof modified === 'string' ? Date.parse(modified) : NaN;
      if (time > latest) latest = time;
    }
  }
  return Number.isFinite(latest) ? { last_updated: Math.floor(latest / 1000) } : {};
}

interface PlaceInformation { station_id: string; name: string; lat: unknown; lon: unknown }
interface PlaceStatus {
  station_id: string;
  is_installed: boolean;
  is_renting: boolean;
  is_returning: boolean;
  num_docks_available?: number;
  num_bikes_available?: number;
  num_bikes_available_types?: [{ mechanical: number }, { ebike: number }];
}

const whole = (value: unknown) => typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : undefined;

/**
 * The BikePoints as a docked share's station_information and station_status, by their own ids ("BikePoints_1"): each
 * named as TfL names it, but for the space it leaves before a comma ("River Street , Clerkenwell"), installed as its
 * Installed says, renting and returning unless it is Locked, its empty docks its places to return, and its bikes by
 * Vélib's two kinds, NbStandardBikes and NbEBikes. One that does not say it is installed is not, and is left out with
 * its bikes, as a GBFS dock not installed is.
 */
export function bikePointStations(value: unknown): {
  information: { data: { stations: PlaceInformation[] } };
  status: { last_updated?: number; data: { stations: PlaceStatus[] } };
} {
  const information: PlaceInformation[] = [];
  const status: PlaceStatus[] = [];
  for (const place of places(value)) {
    if (typeof place.id !== 'string') continue;
    const counts = new Map(properties(place).map(property => [property.key, property.value]));
    const installed = counts.get('Installed') === 'true';
    const open = installed && counts.get('Locked') === 'false';
    const [standard, electric] = [whole(counts.get('NbStandardBikes')), whole(counts.get('NbEBikes'))];
    information.push({ station_id: place.id, lat: place.lat, lon: place.lon,
      name: typeof place.commonName === 'string' ? place.commonName.replace(/\s+,/g, ',') : '' });
    status.push({
      station_id: place.id, is_installed: installed, is_renting: open, is_returning: open,
      num_docks_available: whole(counts.get('NbEmptyDocks')), num_bikes_available: whole(counts.get('NbBikes')),
      ...(standard !== undefined && electric !== undefined
        ? { num_bikes_available_types: [{ mechanical: standard }, { ebike: electric }] } : {}),
    });
  }
  return { information: { data: { stations: information } }, status: { ...bikePointTime(value), data: { stations: status } } };
}
