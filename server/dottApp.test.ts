import { once } from 'node:events';
import { connect, createServer, type ServerHttp2Stream } from 'node:http2';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { REGIONAL_SCOOTER_SYSTEMS } from '../src/lib/regionalScooterSystems';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import type { Vehicle } from '../src/lib/types';
import { collectDottRegion, readDottVehicles, withDottAppCollectors } from './dottApp';
import { DottVehicleStream, fields, frame, messageField, watchRequest } from './dottProtocol';
import { collectFromAppMap } from './swissAppMaps';

vi.mock('node:http2', async importOriginal => {
  const original = await importOriginal<typeof import('node:http2')>();
  return { ...original, connect: vi.fn(original.connect) };
});

const bounds = { south: 53.4, north: 53.8, west: 9.7, east: 10.4 };
const sync = (status: number) => frame(messageField(3, Buffer.from([8, status])));
// Shaped as Munich's stream of 30 November 2026: fields 4 and 8 the same on every vehicle, 6 and 7 its type again.
function vehicle(id = 'a', region = 'hamburg', type = 1, lat = 53.55, lng = 10) {
  const point = Buffer.alloc(18);
  point[0] = 9; point.writeDoubleLE(lat, 1); point[9] = 17; point.writeDoubleLE(lng, 10);
  return frame(messageField(1, messageField(1, Buffer.concat([
    messageField(1, Buffer.from(id)), messageField(2, point), Buffer.from([24, type, 32, 5]),
    messageField(5, Buffer.from(region)), Buffer.from([48, type]), messageField(7, Buffer.from([24, type])), Buffer.from([64, 1]),
  ]))));
}
const remove = (id: string) => frame(messageField(2, messageField(1, Buffer.from(id))));

const servers: ReturnType<typeof createServer>[] = [];
afterEach(async () => { await Promise.all(servers.splice(0).map(server => new Promise<void>(resolve => server.close(() => resolve())))); });
async function upstream(handle: (stream: ServerHttp2Stream) => void) {
  const server = createServer(); servers.push(server);
  server.on('stream', (stream, headers) => {
    expect(headers[':path']).toBe('/ridedott.rider.v1.Vehicles/WatchAvailableVehicles');
    expect(headers.authorization).toBeUndefined();
    handle(stream as ServerHttp2Stream);
  });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('No test port');
  const original = await vi.importActual<typeof import('node:http2')>('node:http2');
  vi.mocked(connect).mockImplementation(() => original.connect(`http://127.0.0.1:${address.port}`));
}

describe('Dott map wire protocol', () => {
  it('requests the map bounds, electric scooters and e-bikes', () => {
    const request = watchRequest(bounds);
    expect(request[0]).toBe(0);
    expect(request.readUInt32BE(1)).toBe(request.length - 5);
    const all = fields(request.subarray(5));
    expect(all[0]).toEqual({ number: 1, wire: 0, value: 1 });
    // Packed types 1 and 2: a type past 3 has the whole stream refused.
    expect(all[2]).toEqual({ number: 3, wire: 2, value: Buffer.from([1, 2]) });
    const box = fields(all[1].value as Buffer);
    expect(fields(box[0].value as Buffer).map(field => field.value)).toEqual([bounds.north, bounds.east]);
    expect(fields(box[1].value as Buffer).map(field => field.value)).toEqual([bounds.south, bounds.west]);
  });

  it('handles fragmented frames, changes, removals and a restarted sync', () => {
    const decoder = new DottVehicleStream();
    const bytes = Buffer.concat([sync(2), vehicle('old'), sync(2), vehicle('a'), vehicle('b'),
      vehicle('a', 'hamburg', 1, 53.6), remove('b'), sync(1)]);
    for (const byte of bytes) decoder.push(Buffer.from([byte]));
    expect(decoder.synced).toBe(true);
    expect([...decoder.vehicles.values()]).toEqual([{ id: 'a', region: 'hamburg', type: 1, lat: 53.6, lng: 10 }]);
  });

  it('accepts a synchronized empty map', () => {
    const decoder = new DottVehicleStream();
    expect(decoder.push(Buffer.concat([sync(2), sync(1)]))).toBe(true);
    expect(decoder.vehicles.size).toBe(0);
  });

  it('rejects invalid coordinates, malformed protobuf, compressed frames and excessive lengths', () => {
    expect(() => new DottVehicleStream().push(vehicle('bad', 'hamburg', 1, NaN))).toThrow('Invalid Dott vehicle');
    expect(() => fields(Buffer.from([10, 255]))).toThrow();
    expect(() => new DottVehicleStream().push(Buffer.from([1, 0, 0, 0, 0]))).toThrow('Compressed');
    expect(() => new DottVehicleStream().push(Buffer.from([0, 0, 32, 0, 0]))).toThrow('size limit');
  });
});

describe('Dott collection', () => {
  it('closes a live watch after sync and returns its vehicles', async () => {
    let request = Buffer.alloc(0);
    let closed!: Promise<unknown>;
    await upstream(stream => {
      closed = once(stream, 'close');
      stream.on('data', chunk => {
        // Without an encoding set, the stream's chunks are Buffers.
        request = Buffer.concat([request, chunk as Buffer]);
        stream.respond({ ':status': 200, 'content-type': 'application/grpc+proto' });
        stream.write(Buffer.concat([sync(2), vehicle(), sync(1)]));
      });
    });
    expect(await readDottVehicles(bounds)).toHaveLength(1);
    expect(connect).toHaveBeenCalledWith('https://rider.api.ridedott.com', { minVersion: 'TLSv1.3' });
    await closed;
    expect(request).toEqual(watchRequest(bounds));
  });

  it('rejects an incomplete stream instead of publishing a partial snapshot', async () => {
    await upstream(stream => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc' });
      stream.end(Buffer.concat([sync(2), vehicle()]));
    });
    await expect(readDottVehicles(bounds)).rejects.toThrow('before synchronization');
  });

  it('bounds a watch that never finishes and releases the connection', async () => {
    await upstream(stream => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc' });
      stream.write(sync(2));
    });
    await expect(readDottVehicles(bounds, 30)).rejects.toThrow('timed out');
  });

  it('rejects HTTP and gRPC errors', async () => {
    await upstream(stream => { stream.respond({ ':status': 403 }); stream.end(); });
    await expect(readDottVehicles(bounds)).rejects.toThrow('HTTP 403');
    await upstream(stream => { stream.respond({ ':status': 200, 'content-type': 'application/grpc', 'grpc-status': '7' }); stream.end(); });
    await expect(readDottVehicles(bounds)).rejects.toThrow('gRPC 7');
  });

  it('publishes scooters and e-bikes only from the requested region and bounds, with unknown charge and range', async () => {
    await upstream(stream => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc' });
      stream.write(Buffer.concat([sync(2), vehicle(), vehicle('bike', 'hamburg', 2, 53.56), vehicle('type-3', 'hamburg', 3),
        vehicle('neighbor', 'other'), vehicle('neighbor-bike', 'other', 2), vehicle('outside', 'hamburg', 1, 52),
        vehicle('bike-outside', 'hamburg', 2, 52), sync(1)]));
    });
    const system = { ...REGIONAL_SCOOTER_SYSTEMS.find(system => system.dottAppRegion)!, id: 'dott_de_hamburg', dottAppRegion: 'hamburg', bounds };
    const result = await collectDottRegion(system);
    expect(result.stale).toBe(false);
    expect(result.observedAt).toBeGreaterThan(Date.now() - 1000);
    expect(result.vehicles).toEqual([
      { provider: 'dott', vehicle_id: 'dott_de_hamburg:a', lat: 53.55, lng: 10, battery: null, range_m: null, deep_link: null, distance_m: null },
      // No battery, range or price: the map gives none, and an e-bike never takes a scooter's.
      { provider: 'dott', vehicle_id: 'dott_de_hamburg:bike', lat: 53.56, lng: 10, battery: null, range_m: null, deep_link: null,
        distance_m: null, vehicle_type: 'ebike' },
    ]);
  });

  it('gives a Swiss town\'s rider-map e-bike only a national bike\'s attributes, never a scooter\'s', async () => {
    const zurich = { south: 47.30, west: 8.45, north: 47.49, east: 8.65 };
    await upstream(stream => {
      stream.respond({ ':status': 200, 'content-type': 'application/grpc' });
      // About 1.1 m of latitude per 0.00001°.
      stream.write(Buffer.concat([sync(2), vehicle('s', 'zurich', 1, 47.37, 8.54), vehicle('on-a-scooter', 'zurich', 2, 47.37001, 8.54),
        vehicle('on-a-bike', 'zurich', 2, 47.40, 8.6), sync(1)]));
    });
    const chf = (minute: number) => ({ currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: minute });
    const national = (id: string, lat: number, lng: number, extra: Partial<Vehicle>): Vehicle => ({ provider: 'dott',
      vehicle_id: `dott_zurich:${id}`, lat, lng, battery: 60, range_m: 25_000, deep_link: `https://ridedott.com/${id}`, distance_m: null, ...extra });
    const nationalScooter = national('ns', 47.37, 8.54, { pricing: chf(39) });
    const nationalBike = national('nb', 47.40001, 8.6, { battery: 80, range_m: 70_000, pricing: chf(45), vehicle_type: 'ebike' });
    const system = { ...REGIONAL_SCOOTER_SYSTEMS.find(system => system.dottAppRegion)!, id: 'dott_zurich',
      dottAppRegion: 'zurich', bounds: zurich };
    const result = await collectFromAppMap('switzerland:dott_zurich',
      async () => ({ observedAt: 1_000, stale: false, vehicles: [nationalScooter, nationalBike] }), () => collectDottRegion(system),
      { current: { national: new Map(), failingSince: new Map(), nationalFailingSince: new Map() } });
    const app = (id: string, lat: number, lng: number) => ({ provider: 'dott', vehicle_id: `dott_zurich:${id}`, lat, lng,
      battery: null, range_m: null, deep_link: null, distance_m: null });
    expect(result.vehicles).toEqual([
      { ...nationalScooter, vehicle_id: 'dott_zurich:s' },
      // Within a metre of a national scooter and none of its battery, range or link: priced as the nearest national e-bike.
      { ...app('on-a-scooter', 47.37001, 8.54), vehicle_type: 'ebike', pricing: chf(45) },
      { ...nationalBike, vehicle_id: 'dott_zurich:on-a-bike', lat: 47.40, lng: 8.6 },
    ]);
  });

  it('wires app collectors without replacing public feeds or treating gRPC as GBFS zones', () => {
    const definitions = independentCollectableFeeds();
    const withApp = withDottAppCollectors(definitions, REGIONAL_SCOOTER_SYSTEMS);
    // By id, not a search of the 7,500 systems for each of the 7,500 feeds: that took 0.6 s alone and 2.3 s in a full run.
    const systems = new Map(REGIONAL_SCOOTER_SYSTEMS.map(system => [system.id, system]));
    for (const [index, feed] of withApp.entries()) {
      const app = systems.get(feed.id.slice(feed.id.lastIndexOf(':') + 1))?.dottAppRegion;
      if (app) {
        expect(feed.collect).not.toBe(definitions[index].collect);
        expect(feed.host).toBe('rider.api.ridedott.com');
        expect(feed.zoneSource).toBeUndefined();
      } else expect(feed).toBe(definitions[index]);
    }
  });
});
