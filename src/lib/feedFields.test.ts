import { describe, expect, it } from 'vitest';
import known from '../../data/feed-fields.json';
import { eachField, FeedFields, type KnownFields } from './feedFields';

const paths = (reply: unknown, offset = 0) => {
  const found = new Set<string>();
  eachField(reply, path => found.add(path), offset);
  return [...found];
};

const discovery = (language = 'en') => ({ data: { [language]: { feeds: [
  { name: 'free_bike_status', url: 'https://gbfs.example.com/basel/bikes.json' },
  { name: 'vehicle_types', url: 'https://gbfs.example.com/basel/types.json' },
] } } });

describe('the fields of a reply', () => {
  it('are named by their path, a list once', () => {
    expect(paths({ data: { bikes: [{ lat: 47.5 }, { lat: 47.6, range: 9 }] } }))
      .toEqual(['data', 'data.bikes', 'data.bikes[]', 'data.bikes[].lat', 'data.bikes[].range']);
  });

  it('of an object that is a list by id go under *', () => {
    expect(paths({ cities: { 10412: { name: 'Bern' }, 10413: { name: 'Biel' } } })).toEqual(['cities', 'cities.*', 'cities.*.name']);
    expect(paths({ zones: { '5f3b0c9a-1d2e-4f56-8a9b-0c1d2e3f4a5b': { open: true } } })).toContain('zones.*.open');
  });

  it('are looked for in a sample spread over a long list', () => {
    const bikes = Array.from({ length: 40_000 }, (_, at) => at >= 20_000 ? { lat: 1, fresh: true } : { lat: 1 });
    let looks = 0;
    eachField({ bikes }, () => { looks++; }, 0.5);
    expect(looks).toBeLessThan(1_000);
    expect(paths({ bikes }, 0.5)).toContain('bikes[].fresh');
  });

  it('are not looked for in every corner of a zone', () => {
    const ring = Array.from({ length: 5_000 }, () => [7.5, 47.5]);
    let looks = 0;
    eachField({ features: Array.from({ length: 1_000 }, () => ({ geometry: { coordinates: [[ring]] } })) }, () => { looks++; });
    expect(looks).toBeLessThan(20_000);
  });
});

describe('data/feed-fields.json', () => {
  it('decides on each field once, and says why one is left out', () => {
    for (const [reader, { read, left = {} }] of Object.entries(known as Record<string, KnownFields>)) {
      const paths = [...read, ...Object.keys(left)];
      expect(paths.filter((path, at) => paths.indexOf(path) !== at), reader).toEqual([]);
      expect(Object.values(left).filter(reason => reason.length < 5), reader).toEqual([]);
    }
  });
});

describe('the fields nobody reads', () => {
  it('are those filled that data/feed-fields.json does not know, with how many hosts fill them', () => {
    const fields = new FeedFields(() => 0).know({ 'gbfs/free_bike_status': { read: ['data.bikes[].lat'], left: { ttl: 'how often it changes' } } });
    for (const host of ['one', 'two']) {
      fields.noteDocument(`https://${host}.example.com/gbfs.json`, { data: { en: { feeds: [{ name: 'free_bike_status', url: `https://${host}.example.com/bikes.json` }] } } });
      fields.noteDocument(`https://${host}.example.com/bikes.json`, { ttl: 60, data: { bikes: [{ lat: 1, seat: 'low', helmet: null, note: '', broken: false, lock: { kind: 'cable' } }] } });
    }
    expect(fields.unread().filter(({ reader }) => reader === 'gbfs/free_bike_status')).toEqual([
      // Its own fields are not listed one by one; a field that is empty or false everywhere says nothing yet.
      { reader: 'gbfs/free_bike_status', field: 'data.bikes[].lock', hosts: 2 },
      { reader: 'gbfs/free_bike_status', field: 'data.bikes[].seat', hosts: 2 },
    ]);
  });

  it('know the languages by *, and everything under a field by **', () => {
    const fields = new FeedFields(() => 0).know({
      'gbfs/gbfs': { read: ['data.*.feeds[].name', 'data.*.feeds[].url'] },
      'swing/vehicles': { read: ['data[].lat'], left: { 'data[].ride.**': 'of the ride, once begun' } },
    });
    fields.noteDocument('https://gbfs.example.com/gbfs.json', discovery('de'));
    fields.noteReply('swing/vehicles', { data: [{ lat: 1, ride: { fee: { unlock: 3 } }, rides: 2 }] });
    expect(fields.unread()).toEqual([{ reader: 'swing/vehicles', field: 'data[].rides', hosts: 1 }]);
  });

  it('never hold a value', () => {
    const fields = new FeedFields(() => 0);
    fields.noteReply('bolt/vehicles', { vehicles: [{ name: 'KXQ-7731', battery: 87.25 }] });
    expect(JSON.stringify([fields.table(), fields.unread()])).not.toMatch(/KXQ|87/);
    expect(fields.table()).toEqual({ 'bolt/vehicles': { app: { vehicles: ['list', 1, 1, 1], 'vehicles[]': ['object', 1, 1, 1],
      'vehicles[].name': ['string', 1, 1, 1], 'vehicles[].battery': ['number', 1, 1, 1] } } });
  });
});

describe('a document', () => {
  it('goes by the name its discovery document gives it, any other by its host', () => {
    const fields = new FeedFields(() => 0);
    fields.noteDocument('https://gbfs.example.com/basel/gbfs.json', discovery());
    fields.noteDocument('https://gbfs.example.com/basel/bikes.json', { data: { bikes: [] } });
    fields.noteDocument('https://city.example.com/stations', [{ bikes: 3 }]);
    expect(Object.keys(fields.table())).toEqual(['gbfs/gbfs', 'gbfs/free_bike_status', 'json/city.example.com']);
    // Hamilton lists its documents over http, and they are asked for over https.
    const plain = new FeedFields(() => 0);
    plain.noteDocument('https://bikes.example.com/gbfs.json', { data: { en: { feeds: [{ name: 'station_status', url: 'http://bikes.example.com/status.json' }] } } });
    plain.noteDocument('https://bikes.example.com/status.json', { data: { stations: [] } });
    expect(Object.keys(plain.table())).toEqual(['gbfs/gbfs', 'gbfs/station_status']);
  });

  it('is looked through again after twelve hours, an app map after ten minutes', () => {
    let now = 0;
    const fields = new FeedFields(() => now);
    const look = () => {
      fields.noteDocument('https://city.example.com/stations', [{ bikes: 3 }]);
      fields.noteReply('voi/vehicles', { vehicles: 1 });
    };
    const seen = () => [fields.table()['json/city.example.com']['city.example.com']['[]'][1], fields.table()['voi/vehicles'].app.vehicles[1]];
    look(); look();
    expect(seen()).toEqual([1, 1]);
    now = 10 * 60_000; look();
    expect(seen()).toEqual([1, 2]);
    now = 12 * 60 * 60_000; look();
    expect(seen()).toEqual([2, 3]);
  });
});
