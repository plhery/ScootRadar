import { describe, expect, it } from 'vitest';
import { gbfsVehicleKind, isElectricScooter } from './scooterTypes';

const type = (form_factor: string, propulsion_type: string) => ({ vehicle_type_id: 't', form_factor, propulsion_type });

describe('isElectricScooter', () => {
  it('reads standing scooters with a motor, never bicycles or seated mopeds', () => {
    expect(isElectricScooter(type('scooter', 'electric'), 'dott')).toBe(true);
    expect(isElectricScooter(type('scooter_standing', 'electric'), 'bolt')).toBe(true);
    expect(isElectricScooter(type('scooter_seated', 'electric'), 'bolt')).toBe(false);
    expect(isElectricScooter(type('bicycle', 'electric'), 'lime')).toBe(false);
    expect(isElectricScooter(type('scooter', 'human'), 'dott')).toBe(false);
    expect(isElectricScooter(undefined, 'dott')).toBe(false);
  });
  it("reads Zeus's electric_assist scooters as electric, and no other provider's", () => {
    expect(isElectricScooter(type('scooter', 'electric_assist'), 'zeus')).toBe(true);
    expect(isElectricScooter(type('bicycle', 'electric_assist'), 'zeus')).toBe(false);
    expect(isElectricScooter(type('scooter', 'electric_assist'), 'dott')).toBe(false);
    expect(isElectricScooter(type('scooter', 'electric_assist'), null)).toBe(false);
  });
});

describe('gbfsVehicleKind', () => {
  it('reads scooters as isElectricScooter does, bicycles with a motor as e-bikes and pedalled ones as bikes', () => {
    expect(gbfsVehicleKind(type('scooter_standing', 'electric'), 'bolt')).toBe('scooter');
    expect(gbfsVehicleKind(type('scooter', 'electric_assist'), 'zeus')).toBe('scooter');
    expect(gbfsVehicleKind(type('bicycle', 'electric_assist'), 'lime')).toBe('ebike');
    expect(gbfsVehicleKind(type('bicycle', 'electric'), 'dott')).toBe('ebike');
    expect(gbfsVehicleKind(type('cargo_bicycle', 'electric_assist'), 'beryl')).toBe('ebike');
    expect(gbfsVehicleKind(type('bicycle', 'human'), 'lyft')).toBe('bike');
    expect(gbfsVehicleKind(type('cargo_bicycle', 'human'), 'beryl')).toBe('bike');
  });
  it('leaves out every other vehicle, as before', () => {
    expect(gbfsVehicleKind(type('scooter_seated', 'electric'), 'cooltra')).toBeNull();
    expect(gbfsVehicleKind(type('moped', 'electric'), 'felyx')).toBeNull();
    expect(gbfsVehicleKind(type('car', 'electric'), 'share_now')).toBeNull();
    expect(gbfsVehicleKind(type('scooter', 'electric_assist'), 'dott')).toBeNull();
    expect(gbfsVehicleKind(type('bicycle', 'combustion'), 'lime')).toBeNull();
    expect(gbfsVehicleKind(undefined, 'dott')).toBeNull();
  });
});
