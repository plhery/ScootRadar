export interface GbfsVehicleType {
  vehicle_type_id: string;
  form_factor?: string;
  propulsion_type?: string;
}

// Zeus's own feeds (zeus.city) call its standing e-scooters electric_assist,
// which GBFS keeps for pedal assistance; MobiData BW republishes the same
// scooters as electric. No other provider gets this reading.
const ELECTRIC_ASSIST_SCOOTER_PROVIDERS: ReadonlySet<string> = new Set(['zeus']);

/** A standing e-scooter, the map's own vehicle: never a bicycle or a seated moped. */
export function isElectricScooter(type: GbfsVehicleType | undefined, provider: string | null): boolean {
  if (type?.form_factor !== 'scooter' && type?.form_factor !== 'scooter_standing') return false;
  return type.propulsion_type === 'electric' || (
    type.propulsion_type === 'electric_assist' && provider !== null && ELECTRIC_ASSIST_SCOOTER_PROVIDERS.has(provider)
  );
}

/**
 * What a vehicle of a GBFS type is on the map: a scooter (isElectricScooter), an e-bike ("ebike", a bicycle or cargo
 * bicycle with a motor, electric_assist or electric) or a bike ("bike", one pedalled, human), the Vehicle's
 * vehicle_type; null for any other, as a seated moped or a car, which the map leaves out.
 */
export function gbfsVehicleKind(type: GbfsVehicleType | undefined, provider: string | null): 'scooter' | 'ebike' | 'bike' | null {
  if (isElectricScooter(type, provider)) return 'scooter';
  if (type?.form_factor !== 'bicycle' && type?.form_factor !== 'cargo_bicycle') return null;
  if (type.propulsion_type === 'electric_assist' || type.propulsion_type === 'electric') return 'ebike';
  return type.propulsion_type === 'human' ? 'bike' : null;
}
