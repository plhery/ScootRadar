import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const rateLimitAllows = vi.hoisted(() => vi.fn());
const getCloudflareContext = vi.hoisted(() => vi.fn());

vi.mock('@/lib/rateLimit', () => ({ rateLimitAllows }));
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext }));

import { POST } from '@/app/api/geocode/route';

type Point = [lat: number, lng: number];
const house = (street: string, housenumber: string, city: string, country_code: string, [lat, lon]: Point) =>
  ({ result_type: 'building', street, housenumber, city, country_code, lat, lon });

const kmApart = (a: Point, b: Point) =>
  Math.hypot((a[0] - b[0]) * 111.2, (a[1] - b[1]) * 111.2 * Math.cos(a[0] * Math.PI / 180));

/** Geoapify as its filter works: only the places inside the circle asked, all of them without one, `after` so many ms. */
function stubGeoapify(places: ReturnType<typeof house>[], after: (circle: Point | null) => number = () => 0) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    if (url.hostname !== 'api.geoapify.com') return new Response('', { status: 503 });
    const circle = circleOf(url);
    const ms = after(circle && circle.center);
    if (ms === Infinity) return new Promise<Response>(() => undefined);
    if (ms) await new Promise(resolve => setTimeout(resolve, ms));
    const results = places.filter(({ lat, lon }) => !circle || kmApart(circle.center, [lat, lon]) <= circle.km);
    return new Response(JSON.stringify({ results: url.searchParams.get('type') === 'city' ? [] : results }), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

function circleOf(url: URL): { center: Point; km: number } | null {
  const [, lng, lat, m] = url.searchParams.get('filter')?.match(/^circle:([-\d.]+),([-\d.]+),(\d+)$/) ?? [];
  return m ? { center: [Number(lat), Number(lng)], km: Number(m) / 1000 } : null;
}

/** What the search gives for an address, and how far from the map the places it asks for are, at the nearest. */
async function search(q: string, near: Point, places: ReturnType<typeof house>[], after?: (circle: Point | null) => number) {
  const fetchMock = stubGeoapify(places, after);
  const response = await POST(new NextRequest('https://example.com/api/geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q, lang: 'de', near, bikes: true }),
  }));
  const circles = fetchMock.mock.calls.map(([input]) => circleOf(new URL(String(input)))).filter(circle => circle !== null);
  // An error when nothing is found and Photon, stubbed as down, cannot say either.
  const answer = await response.json() as { title: string; subtitle: string }[] | { error: string };
  const rows = Array.isArray(answer) ? answer : [];
  return {
    /** The places it is asked for around. */
    around: new Set(circles.map(({ center }) => center.join())).size,
    km: Math.round(Math.min(...circles.map(({ center }) => kmApart(center, near)))),
    /** What it is asked for within 50 km of the map. */
    nearMap: fetchMock.mock.calls.map(([input]) => new URL(String(input))).filter(url => circleOf(url)?.km === 50).map(url => url.searchParams.get('text')),
    rows: rows.map(({ title, subtitle }) => `${title}, ${subtitle}`),
  };
}

beforeEach(() => {
  rateLimitAllows.mockResolvedValue(true);
  getCloudflareContext.mockResolvedValue({ env: { GEOAPIFY_API_KEY: 'key' } });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); });

const BADEN: Point = [47.47, 8.31];
const BASEL: Point = [47.56, 7.59];
const HALLE: Point = [51.48, 11.97];
const VIENNA_VIRGINIA: Point = [38.9, -77.26];
const ZURICH: Point = [47.37, 8.54];

// Both Badens have a Bahnhofstrasse 10 near them: live, those of Berndorf and Blumau by Baden bei Wien.
const BAHNHOFSTRASSEN = [
  house('Bahnhofstrasse', '10', 'Baden', 'ch', [47.4741, 8.3072]),
  house('Bahnhofstraße', '10', 'Berndorf', 'at', [47.9434, 16.1093]),
];

describe('an address typed with a town of our list whose name another town near the map has', () => {
  it('comes first in the town near the map, then in the one of the list', async () => {
    const { rows } = await search('Bahnhofstrasse 10, Baden', BADEN, BAHNHOFSTRASSEN);
    expect(rows).toEqual([expect.stringContaining('Baden'), expect.stringContaining('Berndorf')]);
  });

  it('stays in the town of the list where no town near the map has its name', async () => {
    const places = [house('Bahnhofstrasse', '10', 'Biel/Bienne', 'ch', [47.1334, 7.2425]), house('Bahnhofstrasse', '10', 'Zürich', 'ch', [47.37, 8.539])];
    const { rows } = await search('Bahnhofstrasse 10, Biel', ZURICH, places);
    expect(rows).toEqual([expect.stringContaining('Biel')]);
  });

  it('answers without the search around the map when that one stalls', async () => {
    const started = Date.now();
    const { rows } = await search('Bahnhofstrasse 10, Biel', ZURICH, [house('Bahnhofstrasse', '10', 'Biel/Bienne', 'ch', [47.1334, 7.2425])],
      circle => circle !== null && kmApart(circle, ZURICH) < 1 ? Infinity : 0);
    expect(rows).toEqual([expect.stringContaining('Biel')]);
    expect(Date.now() - started).toBeLessThan(3_000);
  });

  // Live, 23 December 2026: asked for as typed, Geoapify found nothing in Baden in Aargau nor in Scotland's Perth.
  it.each<[string, string, Point, string]>([
    ['the town first', 'Bahnhofstrasse 10, Baden', BADEN, 'Baden, Bahnhofstrasse 10'],
    ['the town first, without a comma', 'Bahnhofstrasse 10 Baden', BADEN, 'Baden, Bahnhofstrasse 10'],
    ['the town first, before a street alone', 'Bahnhofstrasse, Baden', BADEN, 'Baden, Bahnhofstrasse'],
    ['the town first, as spelled', '10 rue de Mulhouse, Saint-Louis', BASEL, 'Saint-Louis, 10 rue de Mulhouse'],
    ['what was typed with the town first', 'Baden, Bahnhofstrasse 10', BADEN, 'Baden, Bahnhofstrasse 10'],
    ['what was typed with a postcode', 'Bahnhofstrasse 10, 5400 Baden', BADEN, 'Bahnhofstrasse 10, 5400 Baden'],
  ])('is asked for around the map with %s: %s', async (_, q, near, text) => {
    const { nearMap } = await search(q, near, []);
    expect(nearMap).toEqual([text]);
  });

  it('waits for the search around the map when the town of the list has no such address', async () => {
    // Live, 23 December 2026: 0.5 to 3.1 seconds for these addresses, and Austria's alone were shown after 1.5.
    const { rows } = await search('Bahnhofstrasse 10, Baden', BADEN, BAHNHOFSTRASSEN,
      circle => circle !== null && kmApart(circle, BADEN) < 1 ? 1_900 : 0);
    expect(rows).toEqual([expect.stringContaining('Baden'), expect.stringContaining('Berndorf')]);
  });

  it('goes by the country typed after the town', async () => {
    const { km, rows } = await search('Bahnhofstrasse 10, Baden, Schweiz', BADEN, BAHNHOFSTRASSEN);
    expect(km).toBeLessThan(50);
    expect(rows[0]).toContain('Baden');
    // The country says which one: over Aargau, Austria's is asked for alone.
    const austria = await search('Bahnhofstrasse 10, Baden, Österreich', BADEN, BAHNHOFSTRASSEN);
    expect(austria.around).toBe(1);
    expect(austria.rows).toEqual([expect.stringContaining('Berndorf')]);
  });

  it('knows the town by its name without what tells it from another', async () => {
    const { rows } = await search('Parkstraße 10, Halle', HALLE, [house('Parkstraße', '10', 'Halle (Saale)', 'de', [51.49, 11.96])]);
    expect(rows).toEqual([expect.stringContaining('Halle (Saale)')]);
  });

  it.each<[string, string, Point]>([
    ['Baden, in Switzerland, not in Austria', 'Bahnhofstrasse 10, Baden', BADEN],
    ['Saint-Louis, by Basel, not in Missouri', '10 rue de Mulhouse, Saint-Louis', BASEL],
    ['Halle (Saale), not Halle in Belgium', 'Parkstraße 10, Halle', HALLE],
    ['Vienna, by Washington, not in Austria', '200 Maple Ave E, Vienna', VIENNA_VIRGINIA],
  ])('is looked for around the map too: %s', async (_, q, near) => {
    const { km } = await search(q, near, []);
    expect(km).toBeLessThan(50);
  });
});
