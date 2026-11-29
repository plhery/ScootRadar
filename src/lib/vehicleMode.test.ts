import { describe, expect, it } from 'vitest';
import type { Vehicle } from '@/lib/types';
import {
  appliedMinimumRange,
  bikeKind,
  isPedalBike,
  parseVehicleMode,
  reachesMinimumRange,
  showsBikes,
  showsVehicle,
  VEHICLE_MODES,
  vehicleNoun,
  vehiclesParam,
} from '@/lib/vehicleMode';

const scooter: Pick<Vehicle, 'vehicle_type' | 'battery' | 'range_m'> = { battery: 10, range_m: null };
const ebike: Pick<Vehicle, 'vehicle_type' | 'battery' | 'range_m'> = { vehicle_type: 'ebike', battery: 10, range_m: null };
const pedalBike: Pick<Vehicle, 'vehicle_type' | 'battery' | 'range_m'> = { vehicle_type: 'bike', battery: null, range_m: null };

describe('the vehicles the map shows (bikes in beta)', () => {
  it('sends vehicles= only for bikes, as the cache reads it, and nothing for scooters', () => {
    expect(vehiclesParam('scooter')).toBeNull();
    expect(vehiclesParam('bike')).toBe('bike');
    expect(vehiclesParam('both')).toBe('scooter,bike');
  });

  it('reads the value back in either order, and no mode from one the cache would refuse', () => {
    expect(parseVehicleMode(null)).toBeUndefined();
    expect(parseVehicleMode('bike')).toBe('bike');
    expect(parseVehicleMode('scooter,bike')).toBe('both');
    expect(parseVehicleMode('bike,scooter')).toBe('both');
    expect(parseVehicleMode('Bike')).toBe('bike');
    expect(parseVehicleMode('scooter')).toBe('scooter');
    for (const refused of ['', ',', 'planes', 'bike,planes', 'ebike']) expect(parseVehicleMode(refused)).toBeUndefined();
    for (const mode of VEHICLE_MODES) expect(parseVehicleMode(vehiclesParam(mode)) ?? 'scooter').toBe(mode);
  });

  it('shows what the mode asks for, of an answer for another', () => {
    expect([scooter, ebike, pedalBike].map(vehicle => showsVehicle('scooter', vehicle))).toEqual([true, false, false]);
    expect([scooter, ebike, pedalBike].map(vehicle => showsVehicle('bike', vehicle))).toEqual([false, true, true]);
    expect([scooter, ebike, pedalBike].map(vehicle => showsVehicle('both', vehicle))).toEqual([true, true, true]);
    expect(VEHICLE_MODES.map(showsBikes)).toEqual([false, true, true]);
  });

  it('calls them scooters, bikes, or vehicles for both', () => {
    expect(VEHICLE_MODES.map(vehicleNoun)).toEqual(['scooter', 'bike', 'vehicle']);
  });

  it('applies the range minimum to scooters alone: none with bikes alone, and every bike passes', () => {
    expect(appliedMinimumRange(8000, 'scooter')).toBe(8000);
    expect(appliedMinimumRange(8000, 'both')).toBe(8000);
    expect(appliedMinimumRange(8000, 'bike')).toBe(0);
    // A tenth of a 30 km battery is 3 km, short of 8; a bike is never judged by its app's scooters' figure.
    expect(reachesMinimumRange(scooter, 8000, 30_000)).toBe(false);
    expect(reachesMinimumRange({ ...scooter, battery: 50 }, 8000, 30_000)).toBe(true);
    expect(reachesMinimumRange(ebike, 8000, 30_000)).toBe(true);
    expect(reachesMinimumRange(pedalBike, 8000, 30_000)).toBe(true);
  });

  it('tells an e-bike from a bike pedalled, and takes a kind it does not know for a bike', () => {
    expect(bikeKind(scooter)).toBeNull();
    expect(bikeKind(ebike)).toBe('ebike');
    expect(bikeKind(pedalBike)).toBe('bike');
    expect(bikeKind({ vehicle_type: 'cargo' })).toBe('bike');
    expect(isPedalBike(pedalBike)).toBe(true);
    // An e-bike whose battery its app does not say still has a motor; a bike that says one is not pedalled alone.
    expect(isPedalBike({ ...ebike, battery: null })).toBe(false);
    expect(isPedalBike({ ...pedalBike, battery: 60 })).toBe(false);
    expect(isPedalBike({ battery: null })).toBe(false);
  });
});
