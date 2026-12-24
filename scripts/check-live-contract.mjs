import { DAILY_CHECK_REQUEST } from '../src/lib/dailyCheck.ts';
import { auditHeaders, auditHint } from './auditHeaders.mjs';

const baseUrl = process.env.SCOOTRADAR_BASE_URL ?? 'https://scootradar.com';
// This request alone may come with the token from any address (src/lib/auditPlaces.ts): changed here, it changes there.
const url = new URL(DAILY_CHECK_REQUEST, baseUrl);
const response = await fetch(url, {
  // As one of our scripts: the Worker refuses a client that is none of our maps and apps.
  headers: { Accept: 'application/json', ...auditHeaders() },
  signal: AbortSignal.timeout(30_000),
});

if (!response.ok) {
  throw new Error(`Live scooter API returned HTTP ${response.status}${auditHint(response.status)}`);
}

const body = await response.json();
if (
  !body ||
  !Array.isArray(body.vehicles) ||
  !Array.isArray(body.clusters) ||
  !body.providers ||
  typeof body.providers !== 'object' ||
  !body.meta ||
  typeof body.meta !== 'object'
) {
  throw new Error('Live scooter API response does not match the expected envelope');
}
if (typeof body.meta.partial !== 'boolean' || typeof body.meta.stale !== 'boolean') {
  throw new Error('Live scooter API health metadata is missing');
}
if (!Array.isArray(body.meta.failedSources)) {
  throw new Error('Live scooter API failedSources must be an array');
}
if (!['vehicles', 'clusters'].includes(body.meta.mode)) {
  throw new Error('Live scooter API mode is invalid');
}
if (body.meta.zoom !== null && !Number.isInteger(body.meta.zoom)) {
  throw new Error('Live scooter API zoom is invalid');
}

for (const [index, vehicle] of body.vehicles.entries()) {
  if (
    !vehicle ||
    typeof vehicle.provider !== 'string' ||
    typeof vehicle.lat !== 'number' ||
    typeof vehicle.lng !== 'number' ||
    vehicle.lat < -90 || vehicle.lat > 90 ||
    vehicle.lng < -180 || vehicle.lng > 180 ||
    !('battery' in vehicle) ||
    !('range_m' in vehicle)
  ) {
    throw new Error(`Live scooter API vehicle ${index} is invalid`);
  }
  if (vehicle.distance_m !== null && typeof vehicle.distance_m !== 'number') {
    throw new Error(`Live scooter API vehicle ${index} has an invalid distance_m`);
  }
  if ('pricing' in vehicle) {
    const pricing = vehicle.pricing;
    if (
      !pricing ||
      typeof pricing.currency !== 'string' ||
      !/^[A-Z]{3}$/.test(pricing.currency) ||
      !Number.isInteger(pricing.unlock_fee_minor_units) ||
      pricing.unlock_fee_minor_units < 0 ||
      !Number.isInteger(pricing.minute_fee_minor_units) ||
      pricing.minute_fee_minor_units < 0 ||
      ('plus_tax' in pricing && typeof pricing.plus_tax !== 'boolean')
    ) {
      throw new Error(`Live scooter API vehicle ${index} has invalid pricing`);
    }
  }
}

for (const [index, cluster] of body.clusters.entries()) {
  if (
    !cluster ||
    typeof cluster.id !== 'string' ||
    typeof cluster.lat !== 'number' ||
    typeof cluster.lng !== 'number' ||
    !Number.isInteger(cluster.count) ||
    cluster.count < (body.meta.overview ? 1 : 2) ||
    !cluster.providers ||
    typeof cluster.providers !== 'object'
  ) {
    throw new Error(`Live scooter API cluster ${index} is invalid`);
  }
}

console.log(`Live contract valid: ${body.vehicles.length} vehicles, ${body.clusters.length} clusters, partial=${body.meta.partial}, stale=${body.meta.stale}`);
