import { describe, expect, it } from 'vitest';
import { kindOf, parseVehicleKinds, wantsBikes, wantsKind } from './vehicleKinds';

describe('vehicle kinds', () => {
  it('asks for scooters alone where the request names no kind, as every app before bikes', () => {
    expect([...parseVehicleKinds(null)!]).toEqual(['scooter']);
    expect(wantsBikes(undefined)).toBe(false);
    expect(wantsKind(undefined, {})).toBe(true);
    expect(wantsKind(undefined, { vehicle_type: 'ebike' })).toBe(false);
  });
  it('reads a comma-separated list of scooter and bike, in any case and order', () => {
    expect([...parseVehicleKinds('bike')!]).toEqual(['bike']);
    expect([...parseVehicleKinds(' Bike , scooter ')!].sort()).toEqual(['bike', 'scooter']);
    const both = parseVehicleKinds('scooter,bike')!;
    expect(wantsKind(both, {}) && wantsKind(both, { vehicle_type: 'bike' })).toBe(true);
    expect(wantsKind(parseVehicleKinds('bike')!, {})).toBe(false);
  });
  it('refuses a list that names none, or a kind it does not know', () => {
    for (const value of ['', ',', 'car', 'scooter,moped', 'bikes']) expect(parseVehicleKinds(value), value).toBeNull();
  });
  it('takes any vehicle_type for a bike, a kind it does not know too', () => {
    expect(kindOf({ vehicle_type: 'cargo' })).toBe('bike');
    expect(kindOf({})).toBe('scooter');
  });
});
