import { randomUUID } from 'node:crypto';
import { connect } from 'node:http2';
import { boundsContainPoint } from '../src/lib/geo';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { MapBounds } from '../src/lib/types';
import { DOTT_EBIKE, DOTT_SCOOTER, DottVehicleStream, watchRequest, type DottMapVehicle } from './dottProtocol';
import { Pacer } from './sweeps';

export const DOTT_MAP_URL = 'https://rider.api.ridedott.com/ridedott.rider.v1.Vehicles/WatchAvailableVehicles';
export const dottMapRequests = { status: 0, metadata: 0 };
// Spreads cold starts across this shared host: two a second, a minute's worth of which may start at once.
const pace = new Pacer(500);

// One bounded, anonymous map sync per region. The scheduler limits this host to two streams.
export function readDottVehicles(bounds: MapBounds, timeoutMs = 20_000): Promise<DottMapVehicle[]> {
  return new Promise((resolve, reject) => {
    // Dott's frontend answers 404 to some TLS handshakes, and changes which (docs/dott-app-map.md). From Netcup's
    // Node 26/OpenSSL 3.5, a handshake offering TLS 1.2, alone or beside 1.3, now gets it; TLS 1.3 alone syncs.
    const client = connect(new URL(DOTT_MAP_URL).origin, { minVersion: 'TLSv1.3' });
    const stream = client.request({
      ':method': 'POST', ':path': new URL(DOTT_MAP_URL).pathname,
      'content-type': 'application/grpc', te: 'trailers', 'grpc-timeout': `${timeoutMs}m`,
      'user-agent': 'grpc-java-okhttp/1.68.0', platform: 'android', 'build-number': '12863',
      'device-id': randomUUID(), 'application-locale': 'en-GB',
    }, { endStream: false });
    const state = new DottVehicleStream();
    let done = false;
    const finish = (error?: Error) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stream.close();
      client.destroy();
      if (error) reject(error);
      else resolve([...state.vehicles.values()]);
    };
    const timer = setTimeout(() => finish(new Error('Dott map sync timed out')), timeoutMs);
    stream.on('response', headers => {
      if (headers[':status'] !== 200 || !String(headers['content-type']).startsWith('application/grpc')) {
        finish(new Error(`Dott map HTTP ${headers[':status']}`));
      } else if (headers['grpc-status'] && headers['grpc-status'] !== '0') finish(new Error(`Dott gRPC ${headers['grpc-status']}`));
    });
    stream.on('trailers', trailers => {
      if (trailers['grpc-status'] && trailers['grpc-status'] !== '0') finish(new Error(`Dott gRPC ${trailers['grpc-status']}`));
    });
    stream.on('data', (chunk: Buffer) => {
      try { if (state.push(chunk)) finish(); } catch (error) { finish(error as Error); }
    });
    stream.on('error', finish);
    client.on('error', finish);
    stream.on('close', () => finish(new Error('Dott map closed before synchronization')));
    // Keep the request side open: this is a bidirectional watch, closed once synced.
    stream.write(watchRequest(bounds));
  });
}

/**
 * The region's scooters and, since bikes came in beta, its e-bikes (vehicle_type "ebike", docs/bikes-beta.md). The map
 * gives neither a charge nor a range: an e-bike has none, nor a price, and never a scooter's (listedPrices.ts).
 */
export async function collectDottRegion(system: RegionalScooterSystem): Promise<SourceVehicles> {
  await pace.turn();
  dottMapRequests.status++;
  const vehicles = await readDottVehicles(system.bounds);
  return { observedAt: Date.now(), stale: false,
    vehicles: vehicles.filter(vehicle => (vehicle.type === DOTT_SCOOTER || vehicle.type === DOTT_EBIKE) &&
      vehicle.region === system.dottAppRegion && boundsContainPoint(system.bounds, vehicle.lat, vehicle.lng)).map(vehicle => ({
      provider: 'dott', vehicle_id: `${system.id}:${vehicle.id}`, lat: vehicle.lat, lng: vehicle.lng,
      battery: null, range_m: null, deep_link: null, distance_m: null,
      ...vehicle.type === DOTT_EBIKE && { vehicle_type: 'ebike' as const },
    })) };
}

export function withDottAppCollectors(feeds: CollectableScooterFeed[], systems: readonly RegionalScooterSystem[]) {
  const appSystems = new Map(systems.filter(system => system.dottAppRegion).map(system => [system.id, system]));
  return feeds.map(feed => {
    const system = appSystems.get(feed.id.slice(feed.id.indexOf(':') + 1));
    return system ? { ...feed, collect: () => collectDottRegion(system) } : feed;
  });
}
