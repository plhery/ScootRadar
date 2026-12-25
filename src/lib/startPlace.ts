import { START_CITIES } from '@/generated/mapStart';

// Where the map opens when it may not use the device's location: the covered
// city nearest the main place of the device's time zone, at the zoom a city
// chip flies to. The zone says roughly where the visitor is without asking
// anyone, and no address leaves the device. iOS does the same in
// ScooterStartPlace.swift, which picks the city on the device; here the
// catalogs' generator has picked it for every zone (startCities in
// scripts/country-catalog.mjs), so that the page starts without the lists of
// cities and of zones.

/**
 * The centre of the city the map opens on for a device in this time zone, by
 * its name or an older one. null, and Switzerland as before, for a zone no
 * table knows, such as UTC, and where no city is near.
 */
export function startCentre(timeZone: string | undefined): [number, number] | null {
  const start = timeZone && START_CITIES.find(([, , timeZones]) => timeZones.split(' ').includes(timeZone));
  return start ? [start[0], start[1]] : null;
}

/** The IANA time zone of the device, such as "Europe/Zurich"; undefined where the browser gives none. */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}
