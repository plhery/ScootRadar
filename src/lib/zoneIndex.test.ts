import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { DATED_ZONE_CITIES } from '@/generated/datedZoneCities';
import { ZONE_INDEX_PATH, zoneIndexAnswer } from './zoneIndex';

const FILE = readFileSync('public/zones/v1/index.json', 'utf8');
const URL_ = `https://scootradar.com${ZONE_INDEX_PATH}`;
const assets = (text = FILE, status = 200) =>
  ({ fetch: vi.fn<(request: Request | string) => Promise<Response>>(async () => new Response(text, { status, headers: { ETag: '"file"', 'Content-Type': 'application/json' } })) });
const every = (JSON.parse(FILE) as { cities: { id: string }[] }).cities.map(city => city.id);
const read = async (when: string) => {
  const answer = await zoneIndexAnswer(new Request(URL_), assets(), Date.parse(when));
  return JSON.parse(await answer.text()) as { format: number; cities: { id: string; authority: string; days?: unknown }[] };
};

describe('the index of the zones the apps download', () => {
  it('is its file on a day no city sets zones for, the request passed on as it is', async () => {
    const files = assets();
    const request = new Request(URL_, { headers: { 'If-None-Match': '"file"' } });
    const answer = await zoneIndexAnswer(request, files, Date.parse('2026-12-28T12:00:00Z'));
    expect(files.fetch.mock.calls).toEqual([[request]]);
    expect(answer.headers.get('ETag')).toBe('"file"');
    expect(await answer.text()).toBe(FILE);
  });

  it('has San Francisco\'s high-tide areas from midnight there of the first day to midnight of the last, under those days\' name', async () => {
    for (const [when, authority] of [
      ['2027-01-18T07:59:59Z', null], ['2027-01-18T08:00:00Z', 'SFMTA, Jan 18–24'], ['2027-01-25T07:59:59Z', 'SFMTA, Jan 18–24'], ['2027-01-25T08:00:00Z', null],
      ['2027-02-17T08:00:00Z', 'SFMTA, Feb 17–21'], ['2027-02-22T07:59:59Z', 'SFMTA, Feb 17–21'], ['2027-02-22T08:00:00Z', null],
    ] as const) {
      const index = await read(when);
      expect(index.format, when).toBe(1);
      expect(index.cities.map(city => city.id), when).toEqual(authority ? [...every, 'sanfranciscotides'] : every);
      if (authority) expect(index.cities.at(-1), when).toMatchObject({ authority });
      // The days are ours to know: an app is told what is there today.
      expect(index.cities.every(city => !('days' in city)), when).toBe(true);
    }
  });

  it('lists a city of those days as it does the others, field for field', () => {
    const [listed] = (JSON.parse(FILE) as { cities: object[] }).cities;
    for (const city of DATED_ZONE_CITIES) expect(Object.keys(city).filter(key => key !== 'days')).toEqual(Object.keys(listed));
  });

  it('asks for the whole file on such a day, whatever the caller holds, and has none of its checks kept', async () => {
    const files = assets();
    const answer = await zoneIndexAnswer(new Request(URL_, { headers: { 'If-None-Match': '"file"' } }), files, Date.parse('2027-01-20T12:00:00Z'));
    expect(files.fetch.mock.calls).toEqual([[URL_]]);
    expect(answer.status).toBe(200);
    expect(answer.headers.get('ETag')).toBeNull();
    expect(answer.headers.get('Content-Type')).toBe('application/json');
    expect(answer.headers.get('Cache-Control')).toBe('public, max-age=0, must-revalidate');
  });

  it('is what the file is when it can\'t be read or is no list, and for a HEAD request', async () => {
    const day = Date.parse('2027-01-20T12:00:00Z');
    expect((await zoneIndexAnswer(new Request(URL_), assets('', 500), day)).status).toBe(500);
    expect(await (await zoneIndexAnswer(new Request(URL_), assets('<html>'), day)).text()).toBe('<html>');
    const files = assets();
    const head = new Request(URL_, { method: 'HEAD' });
    await zoneIndexAnswer(head, files, day);
    expect(files.fetch.mock.calls).toEqual([[head]]);
  });
});
