import { isTranslationKey, type TranslationKey } from '@/lib/i18n';
import type { Vehicle } from '@/lib/types';
import type { UiText } from '@/lib/uiText';
import { bikeKind, isCargoBike, vehicleNoun, type VehicleMode } from '@/lib/vehicleMode';

// The map's words for what it shows (docs/bikes-beta.md, "Words"): a sentence that says scooters has the same
// sentence for bikes under its key with ".bike", and for both under ".vehicle" ("dock.empty.bike"). Scooters keeps
// every sentence it had; a sentence with no such keys, as a night ban, which is a scooter rule, says scooters
// whatever is shown.

/** The key of the sentence in the mode's words: the key itself for scooters, or where it has no other. */
export function vehicleWord(key: TranslationKey, mode: VehicleMode = 'scooter'): TranslationKey {
  const noun = vehicleNoun(mode);
  if (noun === 'scooter') return key;
  const worded = `${key}.${noun}`;
  return isTranslationKey(worded) ? worded : key;
}

/** The same sentence in the mode's words, and its singular and its parts with it. */
export function vehicleText(text: UiText, mode: VehicleMode = 'scooter'): UiText {
  if (mode === 'scooter') return text;
  return {
    ...text,
    key: vehicleWord(text.key, mode),
    ...(text.one ? { one: { ...text.one, key: vehicleWord(text.one.key, mode) } } : {}),
    ...(text.parts ? { parts: Object.fromEntries(Object.entries(text.parts).map(([name, part]) => [name, vehicleText(part, mode)])) } : {}),
  };
}

/**
 * What names a vehicle, its marker and its card, by what it is, whatever is shown: "Lime scooter", "Lime e-bike",
 * "nextbike cargo bike".
 */
export function vehicleNameKey(vehicle: Pick<Vehicle, 'vehicle_type' | 'cargo'>, away = false): TranslationKey {
  const kind = bikeKind(vehicle);
  if (isCargoBike(vehicle)) {
    if (kind === 'ebike') return away ? 'marker.cargoEbikeAway' : 'marker.cargoEbike';
    return away ? 'marker.cargoBikeAway' : 'marker.cargoBike';
  }
  if (kind === 'ebike') return away ? 'marker.ebikeAway' : 'marker.ebike';
  if (kind === 'bike') return away ? 'marker.bikeAway' : 'marker.bike';
  return away ? 'marker.scooterAway' : 'marker.scooter';
}
