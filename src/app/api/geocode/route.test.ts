import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';

const rateLimitAllows = vi.hoisted(() => vi.fn());
const getCloudflareContext = vi.hoisted(() => vi.fn());

vi.mock('@/lib/rateLimit', () => ({ rateLimitAllows }));
vi.mock('@opennextjs/cloudflare', () => ({ getCloudflareContext }));

import { GET, POST } from '@/app/api/geocode/route';
import { RECORDED_GEOAPIFY_ANSWERS, RECORDED_PHOTON_ANSWERS } from '@/app/api/geocode/recordedAnswers';

function request(query: string, language?: string): NextRequest {
  const url = new URL('https://example.com/api/geocode');
  url.searchParams.set('q', query);
  if (language) url.searchParams.set('lang', language);
  return new NextRequest(url);
}

function postRequest(query: unknown, language: unknown = 'en', near?: unknown): NextRequest {
  return new NextRequest('https://example.com/api/geocode', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ q: query, lang: language, near }),
  });
}

const GEOAPIFY_HOST = 'api.geoapify.com';
const PHOTON_HOST = 'photon.komoot.io';

type PhotonRow = [properties: Record<string, unknown>, lat: number, lon: number];
type GeoapifyRow = [fields: Record<string, unknown>, lat: number, lon: number];
type GeoapifyRequest = 'towns' | 'nearby' | 'close' | 'anywhere';
/** What Geoapify answers every request, or each of a search's requests; one not given fails. */
type GeoapifyAnswers = GeoapifyRow[] | number | Partial<Record<GeoapifyRequest, GeoapifyRow[] | number>>;

/** Which of a search's requests Geoapify is asked: for towns, for places within 50 km or 5 km, or for places anywhere. */
function geoapifyRequest(url: URL): GeoapifyRequest {
  const filter = url.searchParams.get('filter');
  return url.searchParams.get('type') === 'city' ? 'towns' : filter?.endsWith(',5000') ? 'close' : filter ? 'nearby' : 'anywhere';
}

/** Answers Geoapify with its results and each Photon with its features, or with a status for a service that fails. */
function stubUpstreams({ geoapify = [], photon = [] }: { geoapify?: GeoapifyAnswers; photon?: PhotonRow[] | number }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    const rows = Array.isArray(geoapify) || typeof geoapify === 'number' ? geoapify : geoapify[geoapifyRequest(url)] ?? 500;
    const answer = url.hostname === GEOAPIFY_HOST
      ? typeof rows === 'number' ? rows : { results: rows.map(([fields, lat, lon]) => ({ ...fields, lat, lon })) }
      : typeof photon === 'number' ? photon : {
        type: 'FeatureCollection',
        features: photon.map(([properties, lat, lon]) => ({ type: 'Feature', properties, geometry: { type: 'Point', coordinates: [lon, lat] } })),
      };
    return typeof answer === 'number' ? new Response('', { status: answer }) : new Response(JSON.stringify(answer), { status: 200 });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

/** The URLs one service was asked. */
function asked(fetchMock: ReturnType<typeof vi.fn>, host: string): URL[] {
  return fetchMock.mock.calls.map(([input]) => new URL(String(input))).filter(url => url.hostname === host);
}

/** Answers as Geoapify and Photon did when the query was recorded. */
function stubRecordedAnswer(query: string) {
  return stubUpstreams({ geoapify: RECORDED_GEOAPIFY_ANSWERS[query] ?? [], photon: RECORDED_PHOTON_ANSWERS[query] ?? [] });
}

/** The rows shown, as a rider reads them. */
async function shownRows(response: Response) {
  return (await response.json() as { title: string; subtitle: string; covered: boolean }[])
    .map(({ title, subtitle, covered }) => [title, subtitle, covered]);
}

function inWorker(env: Record<string, unknown>) {
  getCloudflareContext.mockResolvedValue({ env });
}

// Inside the Zürich service area, and outside every service area.
const ZURICH: [number, number] = [47.3695, 8.5389];
const LAUSANNE: [number, number] = [46.5231, 6.6292];
const BERN: [number, number] = [46.948, 7.4474];
// Inside the Berlin service area, and in Paris, which has none.
const BERLIN: [number, number] = [52.52, 13.405];
const PARIS: [number, number] = [48.8566, 2.3522];

beforeEach(() => {
  rateLimitAllows.mockResolvedValue(true);
  getCloudflareContext.mockRejectedValue(new Error('getCloudflareContext has been called outside the Worker'));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('GET /api/geocode', () => {
  it.each([
    ['Munich', 'München, Germany', 'München', 'Germany'],
    ['Rome', 'Roma, Italy', 'Roma', 'Italy'],
    ['Zürich', 'Zürich, Switzerland', 'Zürich', 'Switzerland'],
    ['Bern', 'Bern, Switzerland', 'Bern', 'Switzerland'],
  ])('finds %s without a geocoding request', async (query, name, title, subtitle) => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const result = await POST(postRequest(query));
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual(expect.arrayContaining([
      expect.objectContaining({ display_name: name, title, subtitle, covered: true }),
    ]));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers a Swiss city with scooter data with the city itself, first and with a second line', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await GET(request('Biel'));

    expect(response.headers.get('x-geocoding-data-source')).toBe('Verified scooter city catalog');
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    await expect(response.json()).resolves.toEqual([
      { lat: 47.1368, lng: 7.2468, display_name: 'Biel/Bienne, Switzerland', title: 'Biel/Bienne', subtitle: 'Switzerland', covered: true },
      { lat: 52.024, lng: 8.5372, display_name: 'Bielefeld, Germany', title: 'Bielefeld', subtitle: 'Germany', covered: true },
      { lat: 49.82245, lng: 19.04686, display_name: 'Bielsko-Biała, Poland', title: 'Bielsko-Biała', subtitle: 'Poland', covered: true },
    ]);
    // The centre of the city, not of its canton or district.
    await expect((await GET(request('Zürich'))).json()).resolves.toEqual([
      { lat: 47.3769, lng: 8.5417, display_name: 'Zürich, Switzerland', title: 'Zürich', subtitle: 'Switzerland', covered: true },
    ]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('includes French scooter cities in searches', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"features":[]}')));
    const result = await POST(postRequest('Marseille', 'fr'));
    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toEqual([
      { lat: 43.2965, lng: 5.3698, display_name: 'Marseille, France', title: 'Marseille', subtitle: 'France', covered: true },
    ]);
  });

  it('finds a town of bikes alone, as Paris, for the website, which asks with bikes, and not for the apps', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const website = new NextRequest('https://example.com/api/geocode', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ q: 'Paris', lang: 'fr', bikes: true }) });
    // First, before the towns of the scooters an alias of theirs names after it.
    const found = await (await POST(website)).json() as { title: string }[];
    // A city, which the map page cannot tell from its centre, having no list of the bike towns.
    expect(found[0]).toEqual({ lat: 48.8566, lng: 2.3522, display_name: 'Paris, France', title: 'Paris', subtitle: 'France', covered: true,
      city: true });
    const apps = await (await POST(postRequest('Paris', 'fr'))).json() as { title: string }[];
    expect(apps.some(place => place.title === 'Paris')).toBe(false);
  });

  it('can still navigate to French cities when address search fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 503 })));
    const result = await GET(request('Lyon'));
    expect(result.status).toBe(200);
    await expect(result.json()).resolves.toEqual([
      { lat: 45.7578, lng: 4.832, display_name: 'Lyon, France', title: 'Lyon', subtitle: 'France', covered: true },
    ]);
  });

  it.each([
    ['de', 'Deutschland', 'Schweiz', 'Vereinigte Staaten', 'Italien'],
    ['fr', 'Allemagne', 'Suisse', 'États-Unis', 'Italie'],
    ['it', 'Germania', 'Svizzera', 'Stati Uniti', 'Italia'],
    ['es', 'Alemania', 'Suiza', 'Estados Unidos', 'Italia'],
    ['is', 'Þýskaland', 'Sviss', 'Bandaríkin', 'Ítalía'],
    ['en', 'Germany', 'Switzerland', 'United States', 'Italy'],
    // Upper case is the same language; a language the apps are not shown in gets English.
    ['DE', 'Deutschland', 'Schweiz', 'Vereinigte Staaten', 'Italien'],
    ['sv', 'Germany', 'Switzerland', 'United States', 'Italy'],
    [undefined, 'Germany', 'Switzerland', 'United States', 'Italy'],
  ])('writes the country of a city in the language asked for (%s)', async (language, germany, switzerland, unitedStates, italy) => {
    vi.stubGlobal('fetch', vi.fn());
    // Without a map centre, Switzerland is near.
    const expected = [
      { lat: 46.948, lng: 7.4474, display_name: 'Bern, Switzerland', title: 'Bern', subtitle: switzerland, covered: true },
      { lat: 45.6952, lng: 9.6742, display_name: 'Bergamo, Italy', title: 'Bergamo', subtitle: italy, covered: true },
      { lat: 60.39299, lng: 5.32415, display_name: 'Bergen, Norway', title: 'Bergen',
        subtitle: ({ de: 'Norwegen', DE: 'Norwegen', fr: 'Norvège', it: 'Norvegia', es: 'Noruega', is: 'Noregur' } as Record<string, string>)[language ?? 'en'] ?? 'Norway', covered: true },
      { lat: 37.8715, lng: -122.273, display_name: 'Berkeley, CA, United States', title: 'Berkeley, CA', subtitle: unitedStates, covered: true },
      { lat: 52.52, lng: 13.405, display_name: 'Berlin, Germany', title: 'Berlin', subtitle: germany, covered: true },
    ];

    await expect((await GET(request('Ber', language))).json()).resolves.toEqual(expected);
    await expect((await POST(postRequest('Ber', language))).json()).resolves.toEqual(expected);
  });

  it('asks in English when the language sent is not text', async () => {
    vi.stubGlobal('fetch', vi.fn());
    const [munich] = await (await POST(postRequest('München', 7))).json() as { subtitle: string }[];
    expect(munich.subtitle).toBe('Germany');
  });

  it('validates query length before asking a geocoding service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    const response = await GET(request('Z'));

    expect(response.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns 429 when the client exceeds the address-search limit', async () => {
    rateLimitAllows.mockResolvedValue(false);

    const response = await GET(request('Zurich HB'));

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
  });

  it('accepts address text in a non-cacheable POST body', async () => {
    stubUpstreams({});

    const response = await POST(postRequest('Bern Bahnhof', 'de'));

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(response.headers.get('x-geocoding-data-source')).toBe('Photon, OpenStreetMap');
  });

  it('says in Server-Timing how long the services took, when it asked them', async () => {
    stubUpstreams({});
    const now = vi.spyOn(performance, 'now').mockReturnValueOnce(1_000).mockReturnValueOnce(1_287.04);

    const response = await POST(postRequest('Bern Bahnhof', 'de'));

    expect(response.status).toBe(200);
    expect(response.headers.get('server-timing')).toBe('origin;dur=287.0');
    now.mockRestore();

    // A failure too; and nothing for a city of our list, found without asking.
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubUpstreams({ geoapify: 503, photon: 503 });
    const failed = await POST(postRequest('Bern Bahnhof', 'de'));
    expect(failed.status).toBe(502);
    expect(failed.headers.get('server-timing')).toMatch(/^origin;dur=\d+\.\d$/);
    vi.stubGlobal('fetch', vi.fn());
    expect((await POST(postRequest('Zürich'))).headers.get('server-timing')).toBeNull();
  });

  it('rejects malformed POST bodies without asking a geocoding service', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const invalidRequest = new NextRequest('https://example.com/api/geocode', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{',
    });

    const response = await POST(invalidRequest);

    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('address search results', () => {
  it('puts a town typed by its name first, with scooter data or without', async () => {
    stubUpstreams({ photon: [
      [{ type: 'street', name: 'Lausannegasse', city: 'Zürich', countrycode: 'CH' }, ...ZURICH],
      [{ type: 'city', name: 'Lausanne', state: 'Vaud', country: 'Switzerland', countrycode: 'CH' }, ...LAUSANNE],
      [{ type: 'street', name: 'Lausannestrasse', city: 'Zürich', countrycode: 'CH' }, 47.3712, 8.5391],
    ] });

    const results = await (await GET(request('lausanne'))).json() as { title: string; covered: boolean }[];

    expect(results.map(result => [result.title, result.covered])).toEqual([
      ['Lausanne', false], ['Lausannegasse', true], ['Lausannestrasse', true],
    ]);
  });

  it('puts the place named as typed first among those with scooter data, in any word order and spelling', async () => {
    stubUpstreams({ photon: [
      [{ type: 'house', name: 'Zürich Flughafen, OPC', city: 'Kloten', countrycode: 'CH' }, ...ZURICH],
      [{ type: 'house', name: 'Zürich Flughafen', city: 'Kloten', countrycode: 'CH' }, ...ZURICH],
      [{ type: 'house', name: 'Zürich Flughafen, Werft', city: 'Kloten', countrycode: 'CH' }, ...ZURICH],
    ] });

    const results = await (await GET(request('Flughafen Zuerich'))).json() as { title: string }[];

    expect(results.map(result => result.title)).toEqual(['Zürich Flughafen', 'Zürich Flughafen, OPC', 'Zürich Flughafen, Werft']);
  });

  it('reads an umlaut spelled out in a name, and nothing else into what was typed', async () => {
    const town = (name: string, lat: number, lng: number): PhotonRow => [{ type: 'city', name, country: 'Deutschland', countrycode: 'DE' }, lat, lng];
    const street = (name: string): PhotonRow => [{ type: 'street', name, city: 'Zürich', countrycode: 'CH' }, ...ZURICH];
    const answers = async (query: string, photon: PhotonRow[]) => {
      stubUpstreams({ photon });
      return (await (await POST(postRequest(query, 'de', ZURICH))).json() as { title: string }[]).map(place => place.title);
    };

    // A town whose name starts as typed comes before a street: "Muen" is on its way to München, and to Münster...
    expect(await answers('Muen', [street('Muenzgasse'), town('München', 48.1372, 11.5756)])).toEqual(['München', 'Münster', 'Muenzgasse']);
    // ...but "Joe" is not on its way to Johannisberg, as it was when "oe" was read as "o".
    expect(await answers('Joe', [town('Johannisberg', 49.99, 7.98), street('Joe-Kaeser-Weg')])).toEqual(['Joe-Kaeser-Weg', 'Johannisberg']);
  });

  it('ranks an address typed with ß as the same address typed with ss, and asks for it as typed', async () => {
    // Einsiedeln starts with the "e" that is left of "Straße" when the ß is taken for a space.
    const photon: PhotonRow[] = [
      [{ type: 'house', housenumber: '5', street: 'Bahnhofstrasse', postcode: '8840', city: 'Einsiedeln', countrycode: 'CH' }, 47.1281, 8.7529],
      [{ type: 'house', housenumber: '5', street: 'Bahnhofstrasse', postcode: '8001', city: 'Zürich', countrycode: 'CH' }, ...ZURICH],
      [{ type: 'house', housenumber: '50', street: 'Bahnhofstrasse', postcode: '8001', city: 'Zürich', countrycode: 'CH' }, 47.3712, 8.5391],
    ];
    const answers = async (query: string) => {
      const fetchMock = stubUpstreams({ photon });
      const results = await (await POST(postRequest(query))).json() as { title: string; subtitle: string }[];
      return { asked: asked(fetchMock, PHOTON_HOST)[0].searchParams.get('q'), results };
    };

    const typed = await answers('Bahnhofstraße 5');
    const swiss = await answers('Bahnhofstrasse 5');
    // Photon and Geoapify read ß themselves.
    expect(typed.asked).toBe('Bahnhofstraße 5');
    expect(typed.results).toEqual(swiss.results);
    expect(typed.results.map(result => [result.title, result.subtitle])).toEqual([
      ['Bahnhofstrasse 5', '8001 Zürich'], ['Bahnhofstrasse 50', '8001 Zürich'], ['Bahnhofstrasse 5', '8840 Einsiedeln'],
    ]);
  });

  it('ranks a place written with œ for the same word typed with oe, and one with it only inside a word after', async () => {
    stubUpstreams({ photon: [
      [{ type: 'district', name: 'Recoeurbe', city: 'Lausanne', countrycode: 'CH' }, ...LAUSANNE],
      [{ type: 'house', housenumber: '1', street: 'Chemin du Cœur', postcode: '1003', city: 'Lausanne', countrycode: 'CH' }, ...LAUSANNE],
    ] });

    const results = await (await GET(request('Coeur'))).json() as { title: string }[];

    // A typing mistake the service forgave: after what starts a word with what was typed.
    expect(results.map(result => result.title)).toEqual(['Chemin du Cœur 1', 'Recoeurbe']);
  });

  it('puts places near the map centre first, then those with scooter data', async () => {
    const photon: PhotonRow[] = [
      [{ type: 'street', name: 'Bahnhofstrasse', city: 'Berlin', countrycode: 'DE' }, ...BERLIN],
      [{ type: 'street', name: 'Bahnhofstrasse', city: 'Paris', countrycode: 'FR' }, ...PARIS],
      [{ type: 'street', name: 'Bahnhofstrasse', city: 'Zürich', countrycode: 'CH' }, ...ZURICH],
    ];
    const towns = async (near?: [number, number]) => {
      stubUpstreams({ photon });
      return (await (await POST(postRequest('Bahnhofstrasse', 'de', near))).json() as { subtitle: string }[]).map(place => place.subtitle);
    };

    // Nowhere in particular, as on the first view of the map: Switzerland first.
    expect(await towns()).toEqual(['Zürich', 'Berlin', 'Paris']);
    expect(await towns(ZURICH)).toEqual(['Zürich', 'Berlin', 'Paris']);
    expect(await towns(PARIS)).toEqual(['Paris', 'Berlin', 'Zürich']);
  });

  it('puts the address near the map centre before better-known ones farther away', async () => {
    stubUpstreams({ photon: [
      [{ type: 'house', name: 'Schaffhausen', housenumber: '1', street: 'Bahnhofstrasse', postcode: '8200', city: 'Schaffhausen', countrycode: 'CH' }, 47.6977, 8.6327],
      [{ type: 'house', housenumber: '1', street: 'Bahnhofstrasse', postcode: '7304', city: 'Maienfeld', countrycode: 'CH' }, 47.0098, 9.5303],
      [{ type: 'house', housenumber: '1', street: 'Bahnhofstrasse', postcode: '8001', city: 'Zürich', countrycode: 'CH' }, 47.3673, 8.5399],
    ] });

    const results = await (await POST(postRequest('Bahnhofstrasse 1', 'de', ZURICH))).json() as { subtitle: string }[];

    // Then the far ones: Schaffhausen, with scooter data, before Maienfeld without scooters.
    expect(results.map(result => result.subtitle)).toEqual(['8001 Zürich', 'Bahnhofstrasse 1, 8200 Schaffhausen', '7304 Maienfeld']);
  });

  it('ranks a town found by another of its names, or spelled without its letters, as typed by its name', async () => {
    const titles = async (query: string, town: PhotonRow) => {
      stubUpstreams({ photon: [[{ type: 'street', name: `${query}weg`, city: 'Zürich', countrycode: 'CH' }, ...ZURICH], town] });
      return (await (await GET(request(query))).json() as { title: string }[]).map(place => place.title);
    };

    expect(await titles('Mailand', [{ type: 'city', name: 'Milan', country: 'Italy' }, 45.4642, 9.1896])).toEqual(['Milano']);
    expect(await titles('Slupsk', [{ type: 'city', name: 'Słupsk', country: 'Polska' }, 54.4641, 17.0287])).toEqual(['Słupsk', 'Slupskweg']);
    // Not what is found for a street of its name.
    expect(await titles('Rue de Lyon', [{ type: 'city', name: 'Lyon', country: 'France' }, 45.7578, 4.832])).toEqual(['Rue de Lyonweg', 'Lyon']);
  });

  it('puts the towns whose names start as typed after those typed in full, the nearest first', async () => {
    const lausanne: PhotonRow = [{ type: 'city', name: 'Lausanne', state: 'Waadt', country: 'Schweiz', countrycode: 'CH' }, ...LAUSANNE];
    const leMont: PhotonRow = [{ type: 'city', name: 'Le Mont-sur-Lausanne', state: 'Waadt', country: 'Schweiz', countrycode: 'CH' }, 46.5582, 6.6315];
    // In the Basel service area, but far from Lausanne.
    const lausen: PhotonRow = [{ type: 'city', name: 'Lausen', state: 'Basel-Landschaft', country: 'Schweiz', countrycode: 'CH' }, 47.4714, 7.7604];
    const lausannegasse: PhotonRow = [{ type: 'street', name: 'Lausannegasse', city: 'Zürich', countrycode: 'CH' }, ...ZURICH];
    const titles = async (query: string, near: [number, number], photon: PhotonRow[]) => {
      stubUpstreams({ photon });
      return (await (await POST(postRequest(query, 'de', near))).json() as { title: string }[]).map(place => place.title);
    };

    expect(await titles('Lausanne', LAUSANNE, [lausannegasse, leMont, lausanne])).toEqual(['Lausanne', 'Le Mont-sur-Lausanne', 'Lausannegasse']);
    expect(await titles('Laus', LAUSANNE, [lausannegasse, lausen, lausanne, leMont])).toEqual(['Lausanne', 'Le Mont-sur-Lausanne', 'Lausen', 'Lausannegasse']);
    // Bergamo, Bergen, Berkeley, Berlin and Bern from our list first. Burgdorf is in the canton of Bern, not on the way to
    // it: it would come after Bernerstrasse, past the five shown.
    expect(await titles('Ber', ZURICH, [
      [{ type: 'city', name: 'Burgdorf', state: 'Bern', country: 'Schweiz', countrycode: 'CH' }, 47.0559, 7.6271],
      [{ type: 'city', name: 'Bergdietikon', state: 'Aargau', country: 'Schweiz', countrycode: 'CH' }, 47.3898, 8.3865],
      [{ type: 'street', name: 'Bernerstrasse', city: 'Zürich', countrycode: 'CH' }, 47.3889, 8.4986],
    ])).toEqual(['Bergamo', 'Bergen', 'Berkeley, CA', 'Berlin', 'Bern']);
  });
});

describe('the count of requests to Geoapify', () => {
  const CACHE = 'https://cache.example';
  const TOKEN = 'test-service-token';

  /** In the Worker, with the cache's address and token: the counts it is sent, once the answers are out. */
  function countedInWorker(extra: Record<string, unknown> = {}) {
    const pending: Promise<unknown>[] = [];
    getCloudflareContext.mockResolvedValue({
      env: { GEOAPIFY_API_KEY: 'test-key', SCOOTER_SNAPSHOT_API_URL: CACHE, SCOOTER_SNAPSHOT_API_TOKEN: TOKEN, ...extra },
      ctx: { waitUntil: (promise: Promise<unknown>) => pending.push(promise) },
    });
    return pending;
  }

  /** The counts sent to the cache, with the token they were sent with. */
  function counts(fetchMock: ReturnType<typeof vi.fn>) {
    return fetchMock.mock.calls.filter(([input]) => String(input).startsWith(`${CACHE}/api/geocode-usage`))
      .map(([input, init]) => [new URL(String(input)).pathname + new URL(String(input)).search,
        (init as RequestInit).method, ((init as RequestInit).headers as Record<string, string>).Authorization]);
  }

  it('sends the cache the number of requests a search sent to Geoapify, after the answer', async () => {
    const pending = countedInWorker();
    // The towns of the name and places close by, which find nothing as typed, then places anywhere.
    const fetchMock = stubUpstreams({ geoapify: { towns: [], nearby: [], anywhere: [] }, photon: [] });

    const response = await POST(postRequest('Kolosseum', 'de', ZURICH));
    await Promise.all(pending);

    expect(response.status).toBe(200);
    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(['towns', 'nearby', 'anywhere']);
    expect(counts(fetchMock)).toEqual([['/api/geocode-usage?geoapify=3', 'POST', `Bearer ${TOKEN}`]]);
  });

  it('sends nothing when no request went to Geoapify, or without the cache\'s token', async () => {
    const pending = countedInWorker({ GEOAPIFY_API_KEY: undefined });
    let fetchMock = stubUpstreams({ photon: [] });
    await POST(postRequest('Kolosseum', 'de', ZURICH));
    expect(counts(fetchMock)).toEqual([]);

    countedInWorker({ SCOOTER_SNAPSHOT_API_TOKEN: undefined });
    fetchMock = stubUpstreams({ geoapify: [] });
    await POST(postRequest('Kolosseum', 'de', ZURICH));
    expect(asked(fetchMock, GEOAPIFY_HOST)).not.toEqual([]);
    expect(counts(fetchMock)).toEqual([]);
    expect(pending).toEqual([]);
  });

  it('answers the search when the cache cannot count it', async () => {
    const pending = countedInWorker();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const geoapify = stubUpstreams({ geoapify: [[{ result_type: 'street', name: 'Bahnhofstrasse', city: 'Zürich', country_code: 'ch' }, 47.3726, 8.5389]] });
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
      new URL(String(input)).origin === CACHE ? new Response('{}', { status: 405 }) : geoapify(input)));

    const response = await POST(postRequest('Bahnhofstrasse', 'de', ZURICH));
    await Promise.all(pending);

    expect(await titlesOf(response)).toContain('Bahnhofstrasse');
    expect(warning.mock.calls.map(([line]) => JSON.parse(String(line)))).toContainEqual({ event: 'geoapify_count_failure', status: 405 });
    warning.mockRestore();
  });
});

async function titlesOf(response: Response) {
  return ((await response.json()) as { title: string }[]).map(place => place.title);
}

// Our own list of the cities with scooter data, and the towns Geoapify finds anywhere.
describe('cities and towns', () => {
  beforeEach(() => {
    inWorker({ GEOAPIFY_API_KEY: 'test-key' });
  });

  async function titles(response: Response) {
    return ((await response.json()) as { title: string }[]).map(place => place.title);
  }

  it('asks only for the towns of a city typed in full, and puts the city of our list first', async () => {
    const fetchMock = stubUpstreams({ geoapify: { towns: [
      [{ result_type: 'city', name: 'Freiburg', city: 'Freiburg', state: 'Freiburg', country: 'Schweiz', country_code: 'ch' }, 46.8065, 7.1619],
      [{ result_type: 'city', name: 'Freiburg im Breisgau', city: 'Freiburg im Breisgau', state: 'Baden-Württemberg', country: 'Deutschland', country_code: 'de' }, 47.9959, 7.8522],
    ] } });

    const response = await POST(postRequest('Freiburg', 'de', BERN));

    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(['towns']);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Verified scooter city catalog, Geoapify, OpenStreetMap');
    // Fribourg too, which is Freiburg in German; Geoapify's Freiburg im Breisgau is the one of our list.
    expect(await shownRows(response)).toEqual([['Freiburg im Breisgau', 'Deutschland', true], ['Freiburg', 'Schweiz', false]]);
  });

  it('lists the cities a few letters could become first, then the towns they start, then places', async () => {
    const fetchMock = stubUpstreams({ geoapify: {
      towns: [
        [{ result_type: 'city', name: 'Beromünster', city: 'Beromünster', state: 'Luzern', country: 'Schweiz', country_code: 'ch' }, 47.2076, 8.1924],
        [{ result_type: 'city', name: 'Bern', city: 'Bern', state: 'Bern', country: 'Schweiz', country_code: 'ch' }, 46.9481, 7.4474],
        [{ result_type: 'city', name: 'Bergdietikon', city: 'Bergdietikon', state: 'Aargau', country: 'Schweiz', country_code: 'ch' }, 47.3898, 8.3865],
        // Found by another of its names: three letters are no name typed in full.
        [{ result_type: 'city', name: 'Bärschwil', city: 'Bärschwil', state: 'Solothurn', country: 'Schweiz', country_code: 'ch' }, 47.3819, 7.4728],
      ],
      nearby: [[{ result_type: 'street', name: 'Bernerstrasse', city: 'Zürich', country_code: 'ch' }, 47.3889, 8.4986]],
    } });

    const response = await POST(postRequest('Ber', 'de', ZURICH));

    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(['towns', 'nearby']);
    // Five at most, so Bernerstrasse, a place, is left out.
    expect(await titles(response)).toEqual(['Bergamo', 'Bergen', 'Berkeley, CA', 'Berlin', 'Bern']);
  });

  it('takes a town of the name typed close to a city of our list for that city, ranked as that town', async () => {
    stubUpstreams({ geoapify: {
      towns: [[{ result_type: 'city', name: 'Rom', city: 'Rom', state: 'Latium', country: 'Italien', country_code: 'it' }, 41.8933, 12.4829]],
      nearby: [],
      anywhere: [],
    } });

    // Rome, which "Rom" names in German, before Romanshorn, whose name it starts, close by.
    expect(await shownRows(await POST(postRequest('Rom', 'de', [47.555, 9.39])))).toEqual([
      ['Roma', 'Italien', true], ['Romanshorn', 'Schweiz', true],
    ]);
  });

  it('leaves out the hamlets, quarters and stations Geoapify finds for towns, and its near misses', async () => {
    stubUpstreams({ geoapify: {
      towns: [
        [{ result_type: 'city', name: 'Lausanne', city: 'Lausanne', state: 'Waadt', country: 'Schweiz', country_code: 'ch' }, ...LAUSANNE],
        [{ result_type: 'city', name: 'Lausanne', city: 'Loché-sur-Indrois', state: 'Centre-Loire', country: 'Frankreich', country_code: 'fr' }, 47.0889, 1.2208],
        [{ result_type: 'suburb', name: 'Lausanne', city: 'Ouchy', country: 'Schweiz', country_code: 'ch' }, 46.5076, 6.6268],
        [{ result_type: 'amenity', name: 'Lausanne', street: 'Place de la Gare', city: 'Lausanne', country_code: 'ch' }, 46.5168, 6.6291],
        [{ result_type: 'city', name: 'Laussonne', city: 'Laussonne', state: 'Auvergne-Rhône-Alpes', country: 'Frankreich', country_code: 'fr', rank: { confidence: 0.7 } }, 44.9694, 4.0517],
        [{ result_type: 'city', name: 'Le Mont-sur-Lausanne', city: 'Le Mont-sur-Lausanne', state: 'Waadt', country: 'Schweiz', country_code: 'ch' }, 46.5582, 6.6315],
      ],
      nearby: [],
      anywhere: [],
    } });

    expect(await titles(await POST(postRequest('Lausanne', 'de', ZURICH)))).toEqual(['Lausanne', 'Le Mont-sur-Lausanne']);
  });

  it('waits for towns as long as for places, and a second and a half at most', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'Date'] });
    const lausanne: GeoapifyRow = [{ result_type: 'city', name: 'Lausanne', city: 'Lausanne', country: 'Schweiz', country_code: 'ch' }, ...LAUSANNE];
    const answer = (rows: GeoapifyRow[], afterMs: number) => new Promise<Response>(resolve => setTimeout(() => resolve(
      new Response(JSON.stringify({ results: rows.map(([fields, lat, lon]) => ({ ...fields, lat, lon })) }))), afterMs));
    const search = (townsAfterMs: number, placesAfterMs: number) => {
      vi.stubGlobal('fetch', vi.fn(async (input: URL) => geoapifyRequest(input) === 'towns'
        ? answer([lausanne], townsAfterMs)
        : answer([[{ result_type: 'street', name: 'Lausannestrasse', city: 'Zürich', country_code: 'ch' }, 47.3712, 8.5391]], placesAfterMs)));
      let answered = false;
      const response = POST(postRequest('Lausanne', 'de', ZURICH)).then(async result => { answered = true; return titles(result); });
      return { response, answered: () => answered };
    };

    const late = search(60_000, 500);
    await vi.advanceTimersByTimeAsync(1_499);
    expect(late.answered()).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(await late.response).toEqual(['Lausannestrasse']);

    const slowPlaces = search(2_500, 3_000);
    await vi.advanceTimersByTimeAsync(3_000);
    expect(await slowPlaces.response).toEqual(['Lausanne', 'Lausannestrasse']);
  });

  it('still shows the cities of our list when the services fail', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    stubUpstreams({ geoapify: 503, photon: 503 });

    const response = await POST(postRequest('Ber', 'de', ZURICH));

    expect(response.status).toBe(200);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Verified scooter city catalog');
    expect(await titles(response)).toEqual(['Bergamo', 'Bergen', 'Berkeley, CA', 'Berlin', 'Bern']);
  });
});

describe('places where the app has cities', () => {
  it('asks Photon in Europe, without regions, in the language of the app where it has one, near the map centre', async () => {
    const fetchMock = stubUpstreams({});

    await POST(postRequest('Rue de Rivoli 10', 'fr', [48.856613, 2.352222]));
    await POST(postRequest('Via Roma 10', 'it', [45.0703, 7.6869]));

    const [paris, turin] = asked(fetchMock, PHOTON_HOST);
    expect(paris.origin + paris.pathname).toBe('https://photon.komoot.io/api/');
    expect(Object.fromEntries(paris.searchParams)).toEqual(expect.objectContaining({
      q: 'Rue de Rivoli 10', lang: 'fr', bbox: '-32,27.5,45,72', location_bias_scale: '0.1',
      // To about a kilometre: no more than is needed to favour a neighbourhood.
      lat: '48.86', lon: '2.35',
    }));
    expect(paris.searchParams.getAll('layer')).toEqual(['house', 'street', 'locality', 'district', 'city', 'other']);
    // Photon has no Italian names: places keep their own.
    expect(turin.searchParams.get('lang')).toBe('default');
  });

  it.each([['Paris'], [[48.86]], [[48.86, 2.35, 0]], [['48.86', '2.35']], [[95, 2.35]], [[48.86, null]], [{ lat: 48.86, lng: 2.35 }]])(
    'takes %j for no map centre',
    async near => {
      const fetchMock = stubUpstreams({});

      expect((await POST(postRequest('Rue de Rivoli 10', 'fr', near))).status).toBe(200);

      expect(asked(fetchMock, PHOTON_HOST)[0].searchParams.has('lat')).toBe(false);
    }
  );

  it.each<[properties: Record<string, unknown>, title: string, subtitle: string]>([
    [{ type: 'house', housenumber: '10', street: 'Kaiserstraße', postcode: '76131', city: 'Karlsruhe', countrycode: 'DE' }, 'Kaiserstraße 10', '76131 Karlsruhe'],
    [{ type: 'house', housenumber: '10', street: 'Rue de Rivoli', postcode: '75004', city: 'Paris', countrycode: 'FR' }, '10 Rue de Rivoli', '75004 Paris'],
    [{ type: 'house', housenumber: '221B', street: 'Baker Street', postcode: 'NW1 6XE', city: 'London', countrycode: 'GB' }, '221B Baker Street', 'NW1 6XE London'],
    [{ type: 'house', street: 'Rue de Bercy', postcode: '75012', city: 'Paris', countrycode: 'FR' }, 'Rue de Bercy', '75012 Paris'],
    [{ type: 'house', name: 'Gare de Lyon', street: 'Place Louis Armand', postcode: '75012', city: 'Paris', countrycode: 'FR' }, 'Gare de Lyon', 'Place Louis Armand, 75012 Paris'],
    [{ type: 'house', name: 'Migros', housenumber: '152', street: 'Limmatstrasse', postcode: '8005', city: 'Zürich', countrycode: 'CH' }, 'Migros', 'Limmatstrasse 152, 8005 Zürich'],
    [{ type: 'house', name: 'Tromsø lufthavn', postcode: '9016', locality: 'Langnes', countrycode: 'NO' }, 'Tromsø lufthavn', '9016 Langnes'],
    // A street has a postcode in each of its parts; it is named by its town alone.
    [{ type: 'street', name: 'Karl Johans gate', postcode: '0154', city: 'Oslo', district: 'Sentrum', countrycode: 'NO' }, 'Karl Johans gate', 'Oslo'],
    [{ type: 'city', name: 'Épinay-sur-Orge', postcode: '91360', county: 'Essonne', state: 'Île-de-France', country: 'France' }, 'Épinay-sur-Orge', 'Île-de-France, France'],
    [{ type: 'city', name: 'Tromsø', county: 'Troms', country: 'Norge' }, 'Tromsø', 'Troms, Norge'],
    [{ type: 'city', name: 'Oslo', county: 'Oslo', country: 'Norge' }, 'Oslo', 'Norge'],
    [{ type: 'locality', name: 'Alexanderplatz', city: 'Berlin', district: 'Mitte' }, 'Alexanderplatz', 'Berlin'],
    [{ type: 'district', name: 'Kreuzberg', city: 'Berlin' }, 'Kreuzberg', 'Berlin'],
    [{ type: 'other', name: "L'Yon", county: 'Vendée', state: 'Pays de la Loire', country: 'France' }, "L'Yon", 'Vendée'],
    [{ type: 'other', name: 'Mont Blanc', state: 'Auvergne-Rhône-Alpes', country: 'France' }, 'Mont Blanc', 'Auvergne-Rhône-Alpes, France'],
    [{ type: 'somethingNew', name: '  Two\n lines ' }, 'Two lines', ''],
  ])('reads Photon place %j as "%s" and "%s"', async (properties, title, subtitle) => {
    stubUpstreams({ photon: [[properties, ...PARIS]] });

    await expect((await GET(request('anything'))).json()).resolves.toEqual([{
      lat: PARIS[0],
      lng: PARIS[1],
      // Split at its first comma by app versions that predate title and subtitle.
      display_name: subtitle ? `${title}, ${subtitle}` : title,
      title,
      subtitle,
      covered: false,
    }]);
  });

  it('leaves out Photon places without a name or a position', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ features: [
      null,
      {},
      { properties: { type: 'city', name: 'Nowhere' } },
      { properties: { type: 'city', name: 'Nowhere' }, geometry: { coordinates: 'here' } },
      { properties: { type: 'street', name: 'Rue de Rivoli' }, geometry: { coordinates: [200, 48.86] } },
      { properties: { type: 'street', name: 'Rue de Rivoli' }, geometry: { coordinates: [2.35, null] } },
      { properties: { type: 'house', housenumber: '10' }, geometry: { coordinates: [2.35, 48.86] } },
      { properties: 'Rue de Rivoli', geometry: { coordinates: [2.35, 48.86] } },
      { geometry: { coordinates: [2.35, 48.86] } },
      { properties: { type: 'street', name: 'Rue de Rivoli', city: 'Paris' }, geometry: { coordinates: [2.35, 48.86] } },
    ] }))));

    const results = await (await POST(postRequest('Rue de Rivoli', 'fr', PARIS))).json() as { title: string; subtitle: string }[];

    expect(results.map(result => [result.title, result.subtitle])).toEqual([['Rue de Rivoli', 'Paris']]);
  });

  it('lists a street once, not each of its parts, and a station once, not with its building, platforms and stops', async () => {
    stubUpstreams({ photon: [
      [{ type: 'street', name: 'Karl Johans gate', postcode: '0154', city: 'Oslo' }, 59.9119, 10.7465],
      [{ type: 'street', name: 'Karl Johans gate', postcode: '0162', city: 'Oslo' }, 59.9142, 10.7375],
      [{ type: 'street', name: 'Karl Johans gate', postcode: '1707', city: 'Sarpsborg' }, 59.2846, 11.111],
      [{ type: 'house', name: 'Gare de Lyon-Diderot', street: 'Boulevard Diderot', postcode: '75012', city: 'Paris' }, 48.8457, 2.3715],
      [{ type: 'house', name: 'Gare de Lyon - Diderot', street: 'Rue de Lyon', postcode: '75012', city: 'Paris' }, 48.846, 2.3721],
      // The same name a kilometre away is another place.
      [{ type: 'house', name: 'Gare de Lyon-Diderot', street: 'Rue de Lyon', postcode: '75012', city: 'Paris' }, 48.8547, 2.3715],
    ] });

    const results = await (await POST(postRequest('anything', 'en', PARIS))).json() as { title: string; subtitle: string }[];

    expect(results.map(result => [result.title, result.subtitle])).toEqual([
      ['Gare de Lyon-Diderot', 'Boulevard Diderot, 75012 Paris'],
      ['Gare de Lyon-Diderot', 'Rue de Lyon, 75012 Paris'],
      ['Karl Johans gate', 'Oslo'],
      ['Karl Johans gate', 'Sarpsborg'],
    ]);
  });

  it('lists a landmark once with what bears its name inside its outline, and two shops of a chain 300 m apart twice', async () => {
    stubUpstreams({ photon: [
      // Photon's extent: west, north, east, south.
      [{ type: 'house', name: 'Gare de Lyon', street: 'Place Louis Armand', postcode: '75012', city: 'Paris', extent: [2.37, 48.847, 2.378, 48.843] }, 48.8447, 2.3738],
      // 300 m from the station's middle, at the end of its platforms.
      [{ type: 'house', name: 'Gare de Lyon', street: 'Rue de Bercy', postcode: '75012', city: 'Paris' }, 48.8434, 2.3776],
      [{ type: 'house', name: 'Monoprix', street: 'Boulevard Diderot', postcode: '75012', city: 'Paris', extent: [2.374, 48.846, 2.3744, 48.8457] }, 48.8458, 2.3742],
      [{ type: 'house', name: 'Monoprix', street: 'Rue de Lyon', postcode: '75012', city: 'Paris' }, 48.8476, 2.378],
      // A street holds no other of its name, as a quarter or a town holds none: they may be other streets.
      [{ type: 'street', name: 'Rue de Lyon', city: 'Paris', extent: [2.369, 48.853, 2.374, 48.844] }, 48.849, 2.3715],
      [{ type: 'street', name: 'Rue de Lyon', city: 'Paris 12e' }, 48.8525, 2.373],
    ] });

    const results = await (await POST(postRequest('anything', 'en', PARIS))).json() as { title: string; subtitle: string }[];

    expect(results.map(result => [result.title, result.subtitle])).toEqual([
      ['Gare de Lyon', 'Place Louis Armand, 75012 Paris'],
      ['Monoprix', 'Boulevard Diderot, 75012 Paris'],
      ['Monoprix', 'Rue de Lyon, 75012 Paris'],
      ['Rue de Lyon', 'Paris'],
      ['Rue de Lyon', 'Paris 12e'],
    ]);
  });

  it('lists a street once where its town is written two ways, hyphens and accents aside, and the street of another town apart', async () => {
    stubUpstreams({ photon: [
      // Two pieces of Dizengoff Street, 570 m apart: Geoapify writes Tel Aviv both ways.
      [{ type: 'street', name: 'Dizengoff', city: 'Tel Aviv', countrycode: 'IL' }, 32.0738, 34.7809],
      [{ type: 'street', name: 'Dizengoff', city: 'Tel-Aviv', countrycode: 'IL' }, 32.0754, 34.7752],
      [{ type: 'street', name: 'Dizengoff', city: 'Rishon LeZion', countrycode: 'IL' }, 31.98, 34.8137],
      // Two pieces of Bahnhofstrasse, 870 m apart.
      [{ type: 'street', name: 'Bahnhofstrasse', city: 'Zürich', countrycode: 'CH' }, 47.3667, 8.5393],
      [{ type: 'street', name: 'Bahnhofstrasse', city: 'Zurich', countrycode: 'CH' }, 47.3745, 8.539],
    ] });

    const results = await (await POST(postRequest('anything', 'en', PARIS))).json() as { title: string; subtitle: string }[];

    expect(results.map(result => [result.title, result.subtitle])).toEqual([
      ['Dizengoff', 'Tel Aviv'],
      ['Dizengoff', 'Rishon LeZion'],
      ['Bahnhofstrasse', 'Zürich'],
    ]);
  });

  it.each<[geoapify: number | null, photon: number | 'invalid', status: number, retryAfter: string | null]>([
    [null, 503, 502, '30'],
    [null, 429, 503, '60'],
    [null, 500, 502, '30'],
    [null, 'invalid', 502, null],
    // Photon's failure is the search's: Geoapify's was stood in for.
    [503, 429, 503, '60'],
    [429, 503, 502, '30'],
  ])('fails only when every service asked fails (Geoapify %s, Photon %s)', async (geoapify, photon, status, retryAfter) => {
    if (geoapify !== null) inWorker({ GEOAPIFY_API_KEY: 'test-key' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
      const answer = input.hostname === GEOAPIFY_HOST ? geoapify : photon;
      return answer === 'invalid' ? new Response('{"results":[]}') : new Response('', { status: answer ?? 200 });
    }));

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(response.status).toBe(status);
    expect(response.headers.get('retry-after')).toBe(retryAfter);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
  });

  it('answers that the search timed out when every service asked did', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new DOMException('The operation timed out.', 'TimeoutError'); }));

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(response.status).toBe(504);
    await expect(response.json()).resolves.toEqual({ error: 'Address search timed out.' });
  });
});

// Geoapify where the Worker has its key, and Photon standing in for it.
describe('Geoapify', () => {
  const RIVOLI: PhotonRow = [{ type: 'house', housenumber: '10', street: 'Rue de Rivoli', postcode: '75004', city: 'Paris', countrycode: 'FR' }, 48.8556, 2.3594];

  beforeEach(() => {
    inWorker({ GEOAPIFY_API_KEY: 'test-key' });
  });

  /** Geoapify answering with a status, a page, or an error, after it has taken some time; Photon with Rivoli. */
  function stubGeoapify(geoapify: number | string | Error, takesMs = 0) {
    const fetchMock = vi.fn(async (input: URL) => {
      if (input.hostname !== GEOAPIFY_HOST) {
        return new Response(JSON.stringify({ features: [{ properties: RIVOLI[0], geometry: { coordinates: [RIVOLI[2], RIVOLI[1]] } }] }));
      }
      vi.setSystemTime(Date.now() + takesMs);
      if (geoapify instanceof Error) throw geoapify;
      return typeof geoapify === 'number' ? new Response('', { status: geoapify }) : new Response(geoapify);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  async function titles(response: Response) {
    return ((await response.json()) as { title: string }[]).map(place => place.title);
  }

  it('asks Geoapify alone for places within 50 km of the map centre, in the language of the app', async () => {
    const fetchMock = stubUpstreams({ geoapify: [[{ result_type: 'street', name: 'Karl Johans gate', city: 'Oslo', country_code: 'no' }, 59.9119, 10.7465]] });

    await POST(postRequest('Rue de Rivoli 10', 'fr', [48.856613, 2.352222]));
    const response = await POST(postRequest('Karl Johans gate', 'nb', [59.91, 10.75]));

    const [paris, ...oslo] = asked(fetchMock, GEOAPIFY_HOST);
    expect(paris.origin + paris.pathname).toBe('https://api.geoapify.com/v1/geocode/autocomplete');
    expect(Object.fromEntries(paris.searchParams)).toEqual({
      text: 'Rue de Rivoli 10',
      lang: 'fr',
      limit: '20',
      // To about a kilometre, longitude first.
      bias: 'proximity:2.35,48.86',
      filter: 'circle:2.35,48.86,50000',
      format: 'json',
      apiKey: 'test-key',
    });
    // Geoapify names places, and towns, in every language of the app.
    expect(oslo.map(url => [geoapifyRequest(url), url.searchParams.get('lang')])).toEqual([['towns', 'nb'], ['nearby', 'nb']]);
    expect(asked(fetchMock, PHOTON_HOST)).toEqual([]);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Geoapify, OpenStreetMap');
    expect(await titles(response)).toEqual(['Karl Johans gate']);
  });

  it('asks Geoapify for a postcode when only a number is typed, with its town or without', async () => {
    const fetchMock = stubUpstreams({ geoapify: [[{ result_type: 'postcode', postcode: '8004', city: 'Zürich', country_code: 'ch' }, 47.3769, 8.5232]] });

    await POST(postRequest('8004', 'de', ZURICH));
    await POST(postRequest('8004 Zürich', 'de', ZURICH));
    await POST(postRequest('Langstrasse 120', 'de', ZURICH));

    expect(asked(fetchMock, GEOAPIFY_HOST).map(url => [url.searchParams.get('text'), url.searchParams.get('type')])).toEqual([
      ['8004', 'postcode'], ['8004', 'postcode'], ['Langstrasse 120', null],
    ]);
  });

  it('asks for places anywhere, still near the map centre, when none within 50 km of it is what was typed', async () => {
    const zurichHb: GeoapifyRow = [{ result_type: 'amenity', name: 'Zürich HB', street: 'Bahnhofplatz', postcode: '8001', city: 'Zürich', country_code: 'ch' }, 47.3779, 8.5403];
    // Geoapify's near misses: what it found for some of what was typed.
    const zurichstrasse: GeoapifyRow = [{ result_type: 'street', name: 'Zürichstrasse', city: 'Münchenbuchsee', country_code: 'ch', rank: { confidence: 0 } }, 47.0215, 7.4513];
    const search = async (nearby: GeoapifyRow[]) => {
      const fetchMock = stubUpstreams({ geoapify: { towns: [], nearby, anywhere: [zurichHb] } });
      const response = await POST(postRequest('Zürich HB', 'de', BERN));
      return {
        asked: asked(fetchMock, GEOAPIFY_HOST).map(url => [geoapifyRequest(url), url.searchParams.get('bias')]),
        titles: await titles(response),
      };
    };

    expect(await search([])).toEqual({
      asked: [['towns', 'proximity:7.45,46.95'], ['nearby', 'proximity:7.45,46.95'], ['anywhere', 'proximity:7.45,46.95']],
      titles: ['Zürich HB'],
    });
    // After what was found for what was typed.
    expect((await search([zurichstrasse])).titles).toEqual(['Zürich HB', 'Zürichstrasse']);
    expect((await search([zurichHb])).asked.map(([request]) => request)).toEqual(['towns', 'nearby']);
  });

  it('asks for places within 5 km when only squares farther away bear the name typed: "Piazza Duomo" from Milan\'s', async () => {
    const square = (name: string, city: string, lat: number, lng: number): GeoapifyRow =>
      [{ result_type: 'street', name, city, country_code: 'it' }, lat, lng];
    const farther = [square('Piazza Duomo', 'Bergamo', 45.7036, 9.6627), square('Piazza Duomo', 'Pavia', 45.1848, 9.1537)];
    const search = async (query: string, nearby: GeoapifyRow[]) => {
      const fetchMock = stubUpstreams({ geoapify: { towns: [], nearby, close: [square('Piazza del Duomo', 'Milano', 45.4641, 9.1896)] } });
      const response = await POST(postRequest(query, 'it', [45.464, 9.19]));
      return { asked: asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest), towns: (await shownRows(response)).map(([, subtitle]) => subtitle) };
    };

    expect(await search('Piazza Duomo', farther)).toEqual({ asked: ['towns', 'nearby', 'close'], towns: ['Milano', 'Bergamo', 'Pavia'] });
    // Nor does one close by that is named otherwise do.
    const gallery = square('Galleria Piazza Duomo', 'Milano', 45.465, 9.1905);
    expect((await search('Piazza Duomo', [gallery, ...farther])).asked).toEqual(['towns', 'nearby', 'close']);
    // One close by of the name does, and so does a name typed only in part, or a town's or a station's.
    expect((await search('Piazza Duomo', [square('Piazza Duomo', 'Milano', 45.4641, 9.1896), ...farther])).asked).toEqual(['towns', 'nearby']);
    expect((await search('Piazza Duo', [gallery, ...farther])).asked).toEqual(['towns', 'nearby']);
    expect((await search('Crema', [[{ result_type: 'city', name: 'Crema', country_code: 'it' }, 45.3626, 9.6872]])).asked).toEqual(['towns', 'nearby']);
    expect((await search('Bergamo FS', [[{ result_type: 'amenity', name: 'Bergamo FS', city: 'Bergamo', country_code: 'it' }, 45.6907, 9.6752]])).asked)
      .toEqual(['towns', 'nearby']);
  });

  it('asks for places within 5 km of the map centre when the twenty within 50 km are all farther: "Bahnhof" over Zürich HB', async () => {
    // Twenty houses of Lottstetten's Bahnhofstraße, 28 km away, as Geoapify answered "Bahnhof" within 50 km.
    const lottstetten: GeoapifyRow[] = Array.from({ length: 20 }, (_, index) =>
      [{ result_type: 'building', housenumber: String(index + 1), street: 'Bahnhofstraße', postcode: '79807', city: 'Lottstetten', country_code: 'de' }, 47.626, 8.5675]);
    const zurich: GeoapifyRow[] = [
      [{ result_type: 'street', name: 'Bahnhofstrasse', city: 'Zürich', country_code: 'ch' }, 47.3758, 8.5392],
      [{ result_type: 'street', name: 'Bahnhofplatz', city: 'Zürich', country_code: 'ch' }, 47.3775, 8.5389],
      [{ result_type: 'street', name: 'Bahnhofquai', city: 'Zürich', country_code: 'ch' }, 47.3785, 8.5415],
    ];
    const search = async (nearby: GeoapifyRow[]) => {
      const fetchMock = stubUpstreams({ geoapify: { towns: [], nearby, close: zurich } });
      const response = await POST(postRequest('Bahnhof', 'de', [47.378, 8.54]));
      return {
        asked: asked(fetchMock, GEOAPIFY_HOST).map(url => [geoapifyRequest(url), url.searchParams.get('filter')]),
        rows: (await shownRows(response)).map(([title, subtitle]) => `${title}, ${subtitle}`),
      };
    };

    expect(await search(lottstetten)).toEqual({
      asked: [['towns', null], ['nearby', 'circle:8.54,47.38,50000'], ['close', 'circle:8.54,47.38,5000']],
      // Lottstetten's twenty houses as their street.
      rows: ['Bahnhofstrasse, Zürich', 'Bahnhofplatz, Zürich', 'Bahnhofquai, Zürich', 'Bahnhofstraße, Lottstetten'],
    });
    // Not when Geoapify gave fewer, which are all it has within 50 km, nor when one of them is close.
    expect((await search(lottstetten.slice(1))).asked.map(([request]) => request)).toEqual(['towns', 'nearby']);
    expect((await search([...lottstetten.slice(1), zurich[0]])).asked.map(([request]) => request)).toEqual(['towns', 'nearby']);
  });

  it('ranks a synthesized local Broadway above the distant town', async () => {
    const building = (number: string): GeoapifyRow => [
      { result_type: 'building', street: 'Broadway', housenumber: number, city: 'New York', country_code: 'us' }, 40.717, -74.005,
    ];
    stubUpstreams({ geoapify: {
      nearby: [building('100'), building('102')],
      towns: [[{ result_type: 'city', name: 'Broadway', city: 'Broadway', country: 'United Kingdom', country_code: 'gb' }, 52.035, -1.86]],
    } });
    const rows = await shownRows(await POST(postRequest('Broadway', 'en', [40.717, -74.006])));
    expect(rows.filter(row => row[0] === 'Broadway')).toHaveLength(2);
    expect(rows[0][0]).toBe('Broadway');
    expect(rows[0][1]).toContain('New York');
  });

  it('lists a street within 5 km once, before the addresses and shops on it, but not a place named as typed on it', async () => {
    const lottstetten: GeoapifyRow[] = Array.from({ length: 20 }, (_, index) =>
      [{ result_type: 'building', housenumber: String(index + 1), street: 'Bahnhofstraße', postcode: '79807', city: 'Lottstetten', country_code: 'de' }, 47.626, 8.5675]);
    const house = (street: string, housenumber: string, lat: number, lon: number, name?: string): GeoapifyRow =>
      [{ result_type: name ? 'amenity' : 'building', ...(name ? { name } : {}), housenumber, street, postcode: '8001', city: 'Zurich', country_code: 'ch' }, lat, lon];
    // As the live search showed Geoapify's places within 5 km of Zürich HB for "Bahnhof" on 15 November 2026, then
    // the square itself, a shop on it named as typed, and the one address found on Bahnhofquai.
    const zurich: GeoapifyRow[] = [
      house('Bahnhofstrasse', '80', 47.375, 8.5392),
      house('Bahnhofstrasse', '78', 47.3749, 8.5391, 'Swarovski'),
      house('Bahnhofstrasse', '78', 47.3749, 8.5391),
      house('Bahnhofstrasse', '76', 47.3748, 8.539, 'Salt'),
      house('Bahnhofstrasse', '76', 47.3748, 8.5391),
      house('Bahnhofplatz', '15', 47.3772, 8.5394, 'Bahnhof Buffet'),
      house('Bahnhofplatz', '5', 47.3767, 8.5403, 'McDonald\'s'),
      [{ result_type: 'street', name: 'Bahnhofplatz', city: 'Zurich', country_code: 'ch' }, 47.3775, 8.5389],
      house('Bahnhofquai', '9', 47.3786, 8.5416),
    ];
    const rows = async (query: string, close: GeoapifyRow[]) => {
      stubUpstreams({ geoapify: { towns: [], nearby: lottstetten, close } });
      return (await shownRows(await POST(postRequest(query, 'en', [47.378, 8.54])))).map(([title, subtitle]) => `${title}, ${subtitle}`);
    };

    expect(await rows('Bahnhof', zurich)).toEqual([
      // At its address nearest the map centre: Bahnhofstrasse 80.
      'Bahnhofstrasse, Zurich',
      'Bahnhof Buffet, Bahnhofplatz 15, 8001 Zurich',
      'Bahnhofplatz, Zurich',
      'Bahnhofquai 9, 8001 Zurich',
      'Bahnhofstraße, Lottstetten',
    ]);
    const [street] = await (await POST(postRequest('Bahnhof', 'en', [47.378, 8.54]))).json() as { lat: number; lng: number; display_name: string }[];
    expect(street).toMatchObject({ lat: 47.375, lng: 8.5392, display_name: 'Bahnhofstrasse, Zurich' });
    // An address typed with its number is the address.
    expect((await rows('Bahnhofstrasse 7', [house('Bahnhofstrasse', '78', 47.3749, 8.5391), house('Bahnhofstrasse', '76', 47.3748, 8.5391)])).slice(0, 2))
      .toEqual(['Bahnhofstrasse 78, 8001 Zurich', 'Bahnhofstrasse 76, 8001 Zurich']);
  });

  it('lists a street within 50 km once too: Lottstetten\'s Bahnhofstraße for "Bahnhof" over Zürich HB', async () => {
    const lottstetten = (housenumber: string): GeoapifyRow =>
      [{ result_type: 'building', housenumber, street: 'Bahnhofstraße', postcode: '79807', city: 'Lottstetten', country_code: 'de' }, 47.6262, 8.5690];
    // As the live search showed Geoapify's places within 50 km of Zürich HB for "Bahnhof" on 15 November 2026: three
    // houses of Lottstetten's Bahnhofstraße, the stop named after it on Hauptstraße, and Grießen's Bahnhofstraße 1,
    // then more of Lottstetten's houses up to twenty.
    const nearby: GeoapifyRow[] = [
      lottstetten('7'),
      [{ result_type: 'amenity', name: 'Lottstetten Bahnhofstraße', street: 'Hauptstraße', postcode: '79807', city: 'Lottstetten', country_code: 'de' }, 47.626, 8.5701],
      lottstetten('2'),
      lottstetten('8'),
      [{ result_type: 'building', housenumber: '1', street: 'Bahnhofstraße', postcode: '79771', city: 'Grießen', country_code: 'de' }, 47.6273, 8.4125],
      ...Array.from({ length: 15 }, (_, index) => lottstetten(String(index + 10))),
    ];
    // And within 5 km, as many places of Zürich's Bahnhofstrasse, which fold into one.
    const close: GeoapifyRow[] = Array.from({ length: 20 }, (_, index) =>
      [{ result_type: 'building', housenumber: String(80 - index * 2), street: 'Bahnhofstrasse', postcode: '8001', city: 'Zurich', country_code: 'ch' }, 47.375 - index * 0.0001, 8.5392]);
    const rows = async (answers: { nearby: GeoapifyRow[]; close?: GeoapifyRow[] }) => {
      stubUpstreams({ geoapify: { towns: [], ...answers } });
      return (await shownRows(await POST(postRequest('Bahnhof', 'en', [47.378, 8.54])))).map(([title, subtitle]) => `${title}, ${subtitle}`);
    };

    expect(await rows({ nearby, close })).toEqual([
      'Bahnhofstrasse, Zurich',
      'Bahnhofstraße, Lottstetten',
      // Named as typed, and not on the street.
      'Lottstetten Bahnhofstraße, Hauptstraße, 79807 Lottstetten',
      // One house of its street.
      'Bahnhofstraße 1, 79771 Grießen',
    ]);
    // Without places within 5 km to ask for, as when one within 50 km is close.
    expect(await rows({ nearby: [close[0], ...nearby.slice(0, 5)] })).toEqual([
      'Bahnhofstrasse 80, 8001 Zurich',
      'Bahnhofstraße, Lottstetten',
      'Lottstetten Bahnhofstraße, Hauptstraße, 79807 Lottstetten',
      'Bahnhofstraße 1, 79771 Grießen',
    ]);
  });

  it('lists a street found anywhere once too, over a city without one or without a map centre, but not an address typed with its number', async () => {
    const house = (housenumber: string, lat: number): GeoapifyRow =>
      [{ result_type: 'building', housenumber, street: 'Bahnhofstrasse', postcode: '8001', city: 'Zurich', country_code: 'ch' }, lat, 8.5392];
    const zurich = [house('80', 47.375), house('82', 47.3752)];
    const rows = async (query: string, near: [number, number] | undefined, answers: GeoapifyAnswers) => {
      stubUpstreams({ geoapify: answers });
      return (await shownRows(await POST(postRequest(query, 'en', near)))).map(([title, subtitle]) => `${title}, ${subtitle}`);
    };

    // Over Paris, where Geoapify finds nothing within 50 km, its houses anywhere.
    expect(await rows('Bahnhof', PARIS, { towns: [], nearby: [], anywhere: zurich })).toEqual(['Bahnhofstrasse, Zurich']);
    // Without a centre, its houses in the rider's country and anywhere.
    expect(await rows('Bahnhof', undefined, { towns: [], nearby: zurich, anywhere: zurich })).toEqual(['Bahnhofstrasse, Zurich']);
    expect(await rows('Bahnhofstrasse 8', PARIS, { towns: [], nearby: [], anywhere: zurich }))
      .toEqual(['Bahnhofstrasse 80, 8001 Zurich', 'Bahnhofstrasse 82, 8001 Zurich']);
  });

  it('asks Photon anywhere, still near the map centre, when Geoapify finds nothing: "Bahnhofstrase 10"', async () => {
    const fetchMock = stubRecordedAnswer('Bahnhofstrase 10');

    const response = await POST(postRequest('Bahnhofstrase 10', 'de', ZURICH));

    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(['nearby', 'anywhere']);
    const [photon] = asked(fetchMock, PHOTON_HOST);
    expect(photon.searchParams.has('bbox')).toBe(false);
    expect([photon.searchParams.get('lat'), photon.searchParams.get('lon')]).toEqual(['47.37', '8.54']);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Geoapify, Photon, OpenStreetMap');
    expect((await shownRows(response)).slice(0, 2)).toEqual([
      ['Bahnhofstrasse 10', '8001 Zürich', true],
      ['Satellite Office Zürich Haus Gryffenberg', 'Bahnhofstrasse 10, 8001 Zürich', true],
    ]);
  });

  it('shows Geoapify\'s near misses without asking Photon, as fast as before: "Alexanderpltz"', async () => {
    const fetchMock = stubRecordedAnswer('Alexanderpltz');

    const response = await POST(postRequest('Alexanderpltz', 'de', BERLIN));

    expect(asked(fetchMock, PHOTON_HOST)).toEqual([]);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Geoapify, OpenStreetMap');
    expect((await shownRows(response)).slice(0, 3).map(([title]) => title)).toEqual(['Alexander Plaza', 'Alexanderplatz', 'Alexanderplatz']);
  });

  it('says the search failed, not that there is no such place, when Geoapify finds nothing and Photon cannot answer', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubUpstreams({ geoapify: { towns: [], nearby: [], anywhere: [] }, photon: 521 });

    const response = await POST(postRequest('Place du Châtelet Paris', 'fr', ZURICH));

    expect(asked(fetchMock, PHOTON_HOST)).toHaveLength(1);
    expect(response.status).toBe(502);
    expect(response.headers.get('retry-after')).toBe('30');
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: 'photon_failure', failure: 'unavailable', reason: 'HTTP 521' }));

    // Nothing, where both say so.
    stubUpstreams({ geoapify: { towns: [], nearby: [], anywhere: [] }, photon: [] });
    const none = await POST(postRequest('Place du Châtelet Paris', 'fr', ZURICH));
    expect(none.status).toBe(200);
    await expect(none.json()).resolves.toEqual([]);
  });

  it('looks for an address typed with a town of bikes alone in the town, for the website and the apps that show it', async () => {
    const luzern: GeoapifyRow = [{ result_type: 'building', housenumber: '10', street: 'Pilatusstrasse', postcode: '6003', city: 'Luzern', country_code: 'ch', rank: { confidence: 1 } }, 47.0493, 8.3073];
    const centres = async (bikes: boolean) => {
      const fetchMock = stubUpstreams({ geoapify: { nearby: [luzern] } });
      await POST(new NextRequest('http://localhost/api/geocode', { method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ q: 'Pilatusstrasse 10, Luzern', lang: 'de', near: ZURICH, bikes }) }));
      return asked(fetchMock, GEOAPIFY_HOST).map(url => [url.searchParams.get('text'), url.searchParams.get('filter')]);
    };

    expect(await centres(true)).toEqual([['Pilatusstrasse 10', expect.stringMatching(/^circle:8\.3\d*,47\.0\d*,15000$/)]]);
    expect(await centres(false)).toEqual([['Pilatusstrasse 10, Luzern', 'circle:8.54,47.37,50000']]);
  });

  it('puts the quarter of Zürich named Seefeld before the towns of its name far from Zürich, in their order', async () => {
    stubRecordedAnswer('Seefeld');

    // Seefeld in Bavaria and Seefeld in Upper Austria, named as typed, before the towns whose names start so.
    expect(await shownRows(await POST(postRequest('Seefeld', 'de', ZURICH)))).toEqual([
      ['Seefeld', 'Zürich', true],
      ['Seefeld', 'Bayern, Deutschland', true],
      ['Seefeld', 'Oberösterreich, Österreich', false],
      ['Seefelden', 'Baden-Württemberg, Deutschland', false],
      ['Seefeld in Tirol', 'Tirol, Österreich', false],
    ]);
  });

  it('asks for the towns of the name typed anywhere, but not for an address or a postcode', async () => {
    const fetchMock = stubUpstreams({ geoapify: [[{ result_type: 'street', name: 'Langstrasse', city: 'Zürich', country_code: 'ch' }, ...ZURICH]] });

    await POST(postRequest('Lausanne', 'de', ZURICH));
    await GET(request('Lausanne', 'de'));
    await POST(postRequest('Langstrasse 120', 'de', ZURICH));
    await POST(postRequest('8004', 'de', ZURICH));
    await POST(postRequest('Kolosseum, Roma', 'de', ZURICH));

    expect(asked(fetchMock, GEOAPIFY_HOST).filter(url => geoapifyRequest(url) === 'towns').map(url => Object.fromEntries(url.searchParams))).toEqual([
      { text: 'Lausanne', lang: 'de', limit: '20', bias: 'proximity:8.54,47.37', type: 'city', format: 'json', apiKey: 'test-key' },
      { text: 'Lausanne', lang: 'de', limit: '20', bias: 'countrycode:ch', type: 'city', format: 'json', apiKey: 'test-key' },
    ]);
  });

  it('looks for an address typed with a city of our list in that city, without its name, wherever the map is', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const biel: GeoapifyRow = [{ result_type: 'building', housenumber: '10', street: 'Bahnhofstrasse', postcode: '2501', city: 'Biel/Bienne', country_code: 'ch', rank: { confidence: 0.75 } }, 47.1334, 7.2425];
    const lyss: GeoapifyRow = [{ result_type: 'building', housenumber: '10', street: 'Bahnhofstrasse', postcode: '3250', city: 'Lyss', country_code: 'ch' }, 47.0745, 7.3065];
    const asks = (fetchMock: ReturnType<typeof vi.fn>, host: string, ...params: string[]) =>
      asked(fetchMock, host).map(url => params.map(param => url.searchParams.get(param)));

    const inBiel = stubUpstreams({ geoapify: { nearby: [lyss, biel] } });
    const response = await POST(postRequest('Bahnhofstrasse 10, Biel', 'de', ZURICH));
    // No towns for an address. Around the map too, with the town's name, for another of it (namesakes.test.ts).
    expect(asks(inBiel, GEOAPIFY_HOST, 'text', 'bias', 'filter')).toEqual([
      ['Bahnhofstrasse 10', 'proximity:7.2468,47.1368', 'circle:7.2468,47.1368,15000'],
      ['Biel, Bahnhofstrasse 10', 'proximity:8.54,47.37', 'circle:8.54,47.37,50000'],
    ]);
    // The one in Biel first: its town was typed.
    expect((await shownRows(response)).map(([, subtitle]) => subtitle)).toEqual(['2501 Biel/Bienne', '3250 Lyss']);

    // Nothing in Biel: anywhere, near it, with its name.
    const anywhere = stubUpstreams({ geoapify: { nearby: [], anywhere: [biel] } });
    await POST(postRequest('Bahnhofstrasse 10 Biel', 'de'));
    expect(asks(anywhere, GEOAPIFY_HOST, 'text', 'bias', 'filter')).toEqual([
      ['Bahnhofstrasse 10', 'proximity:7.2468,47.1368', 'circle:7.2468,47.1368,15000'],
      ['Bahnhofstrasse 10 Biel', 'proximity:7.2468,47.1368', null],
    ]);

    // And so Photon, when it stands in.
    const photon = stubUpstreams({ geoapify: 503 });
    await POST(postRequest('Bahnhofstrasse 10 Biel', 'de', ZURICH));
    expect(asks(photon, PHOTON_HOST, 'q', 'lat', 'lon')).toEqual([['Bahnhofstrasse 10 Biel', '47.1368', '7.2468']]);
  });

  it('asks Geoapify for places in Switzerland and anywhere at once without a map centre', async () => {
    const fetchMock = stubUpstreams({ geoapify: [
      [{ result_type: 'building', housenumber: '1', street: 'Bahnhofstrasse', postcode: '8001', city: 'Zürich', country_code: 'ch' }, 47.3717, 8.5389],
    ] });

    await GET(request('Bahnhofstrasse 1', 'de'));
    await POST(postRequest('Bahnhofstrasse 1', 'de'));

    const places = asked(fetchMock, GEOAPIFY_HOST);
    expect(places.map(url => url.searchParams.get('bias'))).toEqual(['countrycode:ch', 'countrycode:ch', 'countrycode:ch', 'countrycode:ch']);
    // In Switzerland, and anywhere, though the address was found there.
    expect(places.map(url => url.searchParams.get('filter'))).toEqual(['countrycode:ch', null, 'countrycode:ch', null]);
  });

  it('lists what is found anywhere without a map centre when Geoapify fails to answer for the rider\'s country, and the reverse', async () => {
    const bahnhofstrasse: GeoapifyRow = [{ result_type: 'building', housenumber: '1', street: 'Bahnhofstrasse', postcode: '8001', city: 'Zürich', country_code: 'ch' }, 47.3717, 8.5389];
    for (const geoapify of [{ nearby: 503, anywhere: [bahnhofstrasse] }, { nearby: [bahnhofstrasse], anywhere: 503 }]) {
      const fetchMock = stubUpstreams({ geoapify });

      const response = await POST(postRequest('Bahnhofstrasse 1', 'de'));

      expect(await shownRows(response)).toEqual([['Bahnhofstrasse 1', '8001 Zürich', true]]);
      expect(asked(fetchMock, PHOTON_HOST)).toEqual([]);
    }
  });

  it.each<[fields: Record<string, unknown>, title: string, subtitle: string]>([
    [{ result_type: 'building', housenumber: '120', street: 'Langstrasse', postcode: '8004', city: 'Zürich', suburb: 'Kreis 4', country_code: 'ch' }, 'Langstrasse 120', '8004 Zürich'],
    [{ result_type: 'building', housenumber: '10', street: 'Rue de Rivoli', postcode: '75004', city: 'Paris', country_code: 'fr' }, '10 Rue de Rivoli', '75004 Paris'],
    [{ result_type: 'amenity', name: 'Don Leone', housenumber: '31', street: 'Bäckerstrasse', postcode: '8004', city: 'Zürich', country_code: 'ch' }, 'Don Leone', 'Bäckerstrasse 31, 8004 Zürich'],
    // A street has a postcode in each of its parts; it is named by its town alone.
    [{ result_type: 'street', name: 'Karl Johans gate', street: 'Karl Johans gate', postcode: '0154', city: 'Oslo', suburb: 'Sentrum', country_code: 'no' }, 'Karl Johans gate', 'Oslo'],
    [{ result_type: 'city', name: 'Colonia', city: 'Colonia', state: 'Renania Settentrionale-Vestfalia', country: 'Germania', country_code: 'de' }, 'Colonia', 'Renania Settentrionale-Vestfalia, Germania'],
    // A hamlet, by the town it is part of.
    [{ result_type: 'city', name: 'Mailand', city: 'Leutkirch im Allgäu', state: 'Baden-Württemberg', country: 'Deutschland', country_code: 'de' }, 'Mailand', 'Leutkirch im Allgäu'],
    // A quarter and a postcode are named in their own fields.
    [{ result_type: 'suburb', suburb: 'Kreis 4', city: 'Zürich', country_code: 'ch' }, 'Kreis 4', 'Zürich'],
    [{ result_type: 'district', district: 'Mitte', city: 'Berlin', country_code: 'de' }, 'Mitte', 'Berlin'],
    [{ result_type: 'postcode', postcode: '8004', city: 'Zürich', country_code: 'ch' }, '8004', 'Zürich'],
    [{ result_type: 'unknown', name: 'Uetliberg', state: 'Zürich', country: 'Schweiz', country_code: 'ch' }, 'Uetliberg', 'Zürich, Schweiz'],
  ])('reads Geoapify place %j as "%s" and "%s"', async (fields, title, subtitle) => {
    stubUpstreams({ geoapify: [[fields, ...PARIS]] });

    await expect((await GET(request('anything'))).json()).resolves.toEqual([{
      lat: PARIS[0],
      lng: PARIS[1],
      display_name: subtitle ? `${title}, ${subtitle}` : title,
      title,
      subtitle,
      covered: false,
    }]);
  });

  it('leaves out counties, regions, countries, places in unserved countries and places without a name or a position', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ results: [
      null,
      'Springfield',
      { result_type: 'county', name: 'Springfield', country: 'United States', country_code: 'us', lat: 39.8, lon: -89.65 },
      { result_type: 'state', name: 'Springfield', country: 'Österreich', country_code: 'at', lat: 47.5, lon: 14.5 },
      { result_type: 'country', name: 'Springfield', country_code: 'xx', lat: 47.5, lon: 14.5 },
      { result_type: 'city', name: 'Springfield', state: 'Illinois', country: 'United States', country_code: 'us', lat: 39.7989, lon: -89.6544 },
      { result_type: 'city', name: 'Springfield', state: 'Greater Accra', country: 'Ghana', country_code: 'gh', lat: 5.55, lon: -0.2 },
      { result_type: 'city', name: 'Springfield', country_code: 'gb' },
      { result_type: 'city', name: 'Springfield', country_code: 'gb', lat: '51.7', lon: '0.5' },
      { result_type: 'building', housenumber: '1', country_code: 'gb', lat: 51.7, lon: 0.5 },
      { name: 'Springfield', country_code: 'gb', lat: 51.7, lon: 0.5 },
      { result_type: 'city', name: 'Springfield', state: 'England', country: 'United Kingdom', country_code: 'gb', lat: 51.7486, lon: 0.4625 },
    ] }))));

    const results = await (await GET(request('Springfield'))).json() as { title: string; subtitle: string }[];

    expect(results.map(result => [result.title, result.subtitle])).toEqual([
      ['Springfield', 'England, United Kingdom'], ['Springfield', 'Illinois, United States'],
    ]);
  });

  it('ranks a town found by another of its names as typed by it, but not one found for a near miss of it', async () => {
    const titles = async (query: string, geoapify: GeoapifyRow[]) => {
      stubUpstreams({ geoapify });
      return (await (await POST(postRequest(query, 'de', ZURICH))).json() as { title: string }[]).map(place => place.title);
    };

    expect(await titles('Rheinfall', [
      [{ result_type: 'city', name: 'Rheinwald', state: 'Graubünden', country: 'Schweiz', country_code: 'ch', rank: { confidence: 0.7 } }, 46.5317, 9.2579],
      [{ result_type: 'city', name: 'Neuhausen am Rheinfall', state: 'Schaffhausen', country: 'Schweiz', country_code: 'ch', rank: { confidence: 1 } }, 47.6812, 8.6197],
    ])).toEqual(['Neuhausen am Rheinfall', 'Rheinwald']);
    expect(await titles('Slupsk', [
      [{ result_type: 'street', name: 'Slupskweg', city: 'Zürich', country_code: 'ch', rank: { confidence: 1 } }, ...ZURICH],
      [{ result_type: 'city', name: 'Słupsk', state: 'Woiwodschaft Pommern', country: 'Polen', country_code: 'pl', rank: { confidence: 1 } }, 54.4641, 17.0287],
    ])).toEqual(['Słupsk', 'Slupskweg']);
    expect(await titles('Mailand', [
      [{ result_type: 'street', name: 'Mailandweg', city: 'Zürich', country_code: 'ch' }, ...ZURICH],
      [{ result_type: 'city', name: 'Milan', state: 'Lombardei', country: 'Italien', country_code: 'it', rank: { confidence: 1 } }, 45.4642, 9.1896],
    ])).toEqual(['Milano']);
  });

  it('ranks the quarter of a postcode above the town whose postcode starts with it', async () => {
    stubUpstreams({ geoapify: [
      [{ result_type: 'city', name: 'Pompei', postcode: '80045', city: 'Pompei', state: 'Campania', country: 'Italia', country_code: 'it' }, 40.7491, 14.5009],
      [{ result_type: 'suburb', name: 'Werd', postcode: '8004', city: 'Zürich', suburb: 'Werd', country_code: 'ch' }, 47.3726, 8.5262],
    ] });

    const results = await (await POST(postRequest('8004', 'de', ZURICH))).json() as { title: string }[];

    expect(results.map(result => result.title)).toEqual(['Werd', 'Pompei']);
  });

  it.each<[geoapify: number | string | Error, failure: string]>([
    // Out of the day's credits, or a key it no longer takes.
    [429, 'rateLimited'],
    [401, 'unavailable'],
    [503, 'unavailable'],
    ['{"results":"none"}', 'invalid'],
    [new TypeError('Network connection lost.'), 'unavailable'],
    [new DOMException('The operation timed out.', 'TimeoutError'), 'timedOut'],
  ])('asks Photon when Geoapify answers %s', async (geoapify, failure) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubGeoapify(geoapify);

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(asked(fetchMock, GEOAPIFY_HOST)).toHaveLength(1);
    expect(asked(fetchMock, PHOTON_HOST)[0].searchParams.get('q')).toBe('Rue de Rivoli 10');
    expect(response.headers.get('x-geocoding-data-source')).toBe('Photon, OpenStreetMap');
    expect(await titles(response)).toEqual(['10 Rue de Rivoli']);
    expect(warn).toHaveBeenCalledWith(JSON.stringify({ event: 'geoapify_fallback', failure }));
  });

  it('gives Geoapify five seconds, and Photon the rest of the ten one search has', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeouts = vi.spyOn(AbortSignal, 'timeout');
    stubGeoapify(new DOMException('The operation timed out.', 'TimeoutError'), 5_000);

    await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(timeouts.mock.calls).toEqual([[5_000], [5_000]]);
  });

  it('gives the search anywhere five seconds too, and Photon what the two left', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeouts = vi.spyOn(AbortSignal, 'timeout');
    const fetchMock = vi.fn(async (input: URL) => {
      if (input.hostname !== GEOAPIFY_HOST) return new Response(JSON.stringify({ features: [] }));
      vi.setSystemTime(Date.now() + (geoapifyRequest(input) === 'nearby' ? 3_000 : 5_000));
      if (geoapifyRequest(input) === 'nearby') return new Response(JSON.stringify({ results: [] }));
      throw new DOMException('The operation timed out.', 'TimeoutError');
    });
    vi.stubGlobal('fetch', fetchMock);

    await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(['nearby', 'anywhere']);
    expect(timeouts.mock.calls).toEqual([[5_000], [5_000], [2_000]]);
  });

  it('gives Photon what Geoapify left of the ten seconds when Geoapify finds nothing', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const timeouts = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
      if (input.hostname !== GEOAPIFY_HOST) return new Response(JSON.stringify({ features: [] }));
      vi.setSystemTime(Date.now() + 1_000);
      return new Response(JSON.stringify({ results: [] }));
    }));

    await POST(postRequest('Bahnhofstrase 10', 'de', ZURICH));

    expect(timeouts.mock.calls).toEqual([[5_000], [5_000], [8_000]]);
  });

  it('leaves our own Photon three seconds of what Geoapify left, and the public one the rest', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    inWorker({ GEOAPIFY_API_KEY: 'test-key', PHOTON_API_URL: 'https://photon.example.ch/api/' });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeouts = vi.spyOn(AbortSignal, 'timeout');
    vi.stubGlobal('fetch', vi.fn(async (input: URL) => {
      vi.setSystemTime(Date.now() + (input.hostname === GEOAPIFY_HOST ? 4_000 : 3_000));
      throw new DOMException('The operation timed out.', 'TimeoutError');
    }));

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(timeouts.mock.calls).toEqual([[5_000], [3_000], [3_000]]);
    expect(response.status).toBe(504);
  });
});

// Our own Photon where the Worker names one, and komoot's public one standing in for it.
describe('our own Photon', () => {
  const OWN_PHOTON = 'https://photon.example.ch/api/';
  const PUBLIC_PHOTON = 'https://photon.komoot.io/api/';
  const TOKEN = { PHOTON_ACCESS_CLIENT_ID: 'id.access', PHOTON_ACCESS_CLIENT_SECRET: 'secret' };
  const RIVOLI: PhotonRow = [{ type: 'house', housenumber: '10', street: 'Rue de Rivoli', postcode: '75004', city: 'Paris', countrycode: 'FR' }, 48.8556, 2.3594];

  /** Our own Photon answering with a status, a page, or an error, after it has taken some time; the public one with Rivoli. */
  function stubOwnPhoton(own: number | string | Error, takesMs = 0) {
    const fetchMock = vi.fn(async (input: URL) => {
      if (input.hostname !== new URL(OWN_PHOTON).hostname) {
        return new Response(JSON.stringify({ features: [{ properties: RIVOLI[0], geometry: { coordinates: [RIVOLI[2], RIVOLI[1]] } }] }));
      }
      vi.setSystemTime(Date.now() + takesMs);
      if (own instanceof Error) throw own;
      return typeof own === 'number' ? new Response('', { status: own }) : new Response(own);
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  /** Each Photon asked, in order, with the Access token it was sent. */
  function photonsAsked(fetchMock: ReturnType<typeof vi.fn>) {
    return fetchMock.mock.calls
      .map(([input, init]) => [new URL(String(input)), new Headers((init as RequestInit).headers)] as const)
      .map(([url, headers]) => [url.origin + url.pathname, headers.get('CF-Access-Client-Id'), headers.get('CF-Access-Client-Secret')]);
  }

  async function titles(response: Response) {
    return ((await response.json()) as { title: string }[]).map(place => place.title);
  }

  it.each<[url: string | undefined, id: string | undefined, secret: string | undefined, photon: (string | null)[]]>([
    [OWN_PHOTON, 'id.access', 'secret', [OWN_PHOTON, 'id.access', 'secret']],
    // Half a token is none.
    [OWN_PHOTON, 'id.access', '', [OWN_PHOTON, null, null]],
    [OWN_PHOTON, undefined, 'secret', [OWN_PHOTON, null, null]],
    // The public one never sees the token.
    ['http://photon.example.ch/api/', 'id.access', 'secret', [PUBLIC_PHOTON, null, null]],
    ['', 'id.access', 'secret', [PUBLIC_PHOTON, null, null]],
    [undefined, 'id.access', 'secret', [PUBLIC_PHOTON, null, null]],
  ])('asks the Photon set in PHOTON_API_URL only over HTTPS, with the Access token only if whole (%s)', async (url, id, secret, photon) => {
    inWorker({ PHOTON_API_URL: url, PHOTON_ACCESS_CLIENT_ID: id, PHOTON_ACCESS_CLIENT_SECRET: secret });
    const fetchMock = stubUpstreams({ photon: [RIVOLI] });

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(photonsAsked(fetchMock)).toEqual([photon]);
    expect(asked(fetchMock, new URL(String(photon[0])).hostname)[0].searchParams.get('q')).toBe('Rue de Rivoli 10');
    expect(await titles(response)).toEqual(['10 Rue de Rivoli']);
    expect(response.headers.get('x-geocoding-data-source')).toBe('Photon, OpenStreetMap');
  });

  it.each<[own: number | string | Error, failure: string]>([
    [502, 'unavailable'],
    // Cloudflare Access's sign-in page, for a token it no longer takes.
    ['<!DOCTYPE html><title>Sign in ・ Cloudflare Access</title>', 'unavailable'],
    [new TypeError('Network connection lost.'), 'unavailable'],
    [new DOMException('The operation timed out.', 'TimeoutError'), 'timedOut'],
  ])('asks the public Photon when ours answers %s', async (own, failure) => {
    inWorker({ PHOTON_API_URL: OWN_PHOTON, ...TOKEN });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubOwnPhoton(own);

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(photonsAsked(fetchMock)).toEqual([[OWN_PHOTON, 'id.access', 'secret'], [PUBLIC_PHOTON, null, null]]);
    expect(await titles(response)).toEqual(['10 Rue de Rivoli']);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({ event: 'photon_fallback', failure });
  });

  it('gives ours three seconds, and the public one the rest of the ten one search has', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    inWorker({ PHOTON_API_URL: OWN_PHOTON, ...TOKEN });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const timeouts = vi.spyOn(AbortSignal, 'timeout');
    stubOwnPhoton(new DOMException('The operation timed out.', 'TimeoutError'), 3_000);

    await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(timeouts.mock.calls).toEqual([[3_000], [7_000]]);
  });

  it('does not send the public Photon what ours turned away as too many', async () => {
    inWorker({ PHOTON_API_URL: OWN_PHOTON, ...TOKEN });
    const fetchMock = stubOwnPhoton(429);

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(photonsAsked(fetchMock)).toEqual([[OWN_PHOTON, 'id.access', 'secret']]);
    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toBe('60');
  });
});

// The scooter cache, which asks komoot's Photon from its server's address (server/photonRelay.ts).
describe('Photon asked by the cache', () => {
  const CACHE = 'https://cache.example';
  const WORKER = { GEOAPIFY_API_KEY: 'test-key', SCOOTER_SNAPSHOT_API_URL: CACHE, SCOOTER_SNAPSHOT_API_TOKEN: 'test-service-token' };
  const RIVOLI = JSON.stringify({ features: [{ properties: { type: 'house', housenumber: '10', street: 'Rue de Rivoli',
    postcode: '75004', city: 'Paris', countrycode: 'FR' }, geometry: { coordinates: [2.3594, 48.8556] } }] });

  /** Geoapify answering with a status or finding nothing, the cache with a status, an error or Rivoli, and Photon with Rivoli. */
  function stubSearch({ geoapify = 200, cache = 200 }: { geoapify?: number; cache?: number | Error } = {}) {
    const fetchMock = vi.fn(async (input: URL, init?: RequestInit) => {
      if (input.hostname === GEOAPIFY_HOST) return new Response('{"results":[]}', { status: geoapify });
      if (input.href.startsWith(`${CACHE}/api/geocode-usage`)) return new Response(null, { status: 204 });
      if (input.origin !== CACHE) return new Response(RIVOLI);
      if (cache instanceof Error) throw cache;
      return new Response(cache === 200 && init?.method === 'POST' ? RIVOLI : '{}', { status: cache });
    });
    vi.stubGlobal('fetch', fetchMock);
    return fetchMock;
  }

  /** Whom Photon's places were asked of, in order. */
  const askedForPlaces = (fetchMock: ReturnType<typeof stubSearch>) => fetchMock.mock.calls
    .map(([input]) => input.origin + input.pathname)
    .filter(url => url === `${CACHE}/api/photon` || url === 'https://photon.komoot.io/api/');

  it.each([['finds nothing', 200], ['fails', 503]])('asks the cache when Geoapify %s, with the text in no URL', async (_, geoapify) => {
    inWorker(WORKER);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubSearch({ geoapify });

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(await shownRows(response)).toEqual([['10 Rue de Rivoli', '75004 Paris', false]]);
    expect(response.headers.get('x-geocoding-data-source')).toContain('Photon, OpenStreetMap');
    expect(askedForPlaces(fetchMock)).toEqual([`${CACHE}/api/photon`]);
    const [url, init] = fetchMock.mock.calls.find(([input]) => input.pathname === '/api/photon')!;
    expect(url.search).toBe('');
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual', headers: { Authorization: 'Bearer test-service-token' } });
    expect((init!.body as URLSearchParams).get('q')).toBe('Rue de Rivoli 10');
    expect((init!.body as URLSearchParams).getAll('layer')).toContain('house');
  });

  it('asks neither when Geoapify finds places', async () => {
    inWorker(WORKER);
    const fetchMock = stubUpstreams({ geoapify: [[{ result_type: 'street', name: 'Bahnhofstrasse', city: 'Zürich', country_code: 'ch' }, 47.3726, 8.5389]] });
    await POST(postRequest('Bahnhofstrasse', 'de', ZURICH));
    expect(asked(fetchMock, new URL(CACHE).hostname).filter(url => url.pathname === '/api/photon')).toEqual([]);
    expect(asked(fetchMock, PHOTON_HOST)).toEqual([]);
  });

  it.each<[cache: number | Error, reason: string | undefined]>([
    [502, 'HTTP 502'],
    // A cache from before it asked Photon, or one that no longer takes the token.
    [405, 'HTTP 405'],
    [401, 'HTTP 401'],
    [new TypeError('Network connection lost.'), 'TypeError: Network connection lost.'],
    [new DOMException('The operation timed out.', 'TimeoutError'), undefined],
  ])('asks Photon itself when the cache answers %s, without the cache\'s token', async (cache, reason) => {
    inWorker(WORKER);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubSearch({ cache });

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(await shownRows(response)).toEqual([['10 Rue de Rivoli', '75004 Paris', false]]);
    expect(askedForPlaces(fetchMock)).toEqual([`${CACHE}/api/photon`, 'https://photon.komoot.io/api/']);
    const [, init] = fetchMock.mock.calls.find(([input]) => input.hostname === PHOTON_HOST)!;
    expect(new Headers(init!.headers).get('authorization')).toBeNull();
    expect(warn.mock.calls.map(([line]) => JSON.parse(String(line))))
      .toContainEqual({ event: 'photon_fallback', failure: reason ? 'unavailable' : 'timedOut', ...(reason && { reason }) });
  });

  it('asks nobody again when Photon tells the cache there were too many searches', async () => {
    inWorker(WORKER);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = stubSearch({ cache: 429 });

    const response = await POST(postRequest('Rue de Rivoli 10', 'fr', PARIS));

    expect(response.status).toBe(503);
    expect(askedForPlaces(fetchMock)).toEqual([`${CACHE}/api/photon`]);
  });
});

type ShownRow = [title: string, subtitle: string, covered: boolean];
const NO_DATA = false;
const DATA = true;

// The rows a rider sees across Europe, answered as Photon answered them.
describe('recorded Photon answers', () => {
  it.each<[query: string, language: string, near: [number, number], rows: ShownRow[]]>([
    // Fifteen rows: the station, its building, its platforms, its stops. Paris has no rental scooters.
    ['Gare de Lyon', 'fr', [48.86, 2.35], [
      ['Gare de Lyon', 'Place Louis Armand, 75012 Paris', NO_DATA],
      ['Gare de Lyon - Van Gogh', 'Rue de Bercy, 75012 Paris', NO_DATA],
      ['Gare de Lyon-Diderot', 'Boulevard Diderot, 75012 Paris', NO_DATA],
    ]],
    // The square, as a place, a street, a station and its entrances.
    ['Alexanderplatz', 'de', [52.52, 13.4], [['Alexanderplatz', 'Berlin', DATA]]],
    // The street in seven parts, then the shops on it before the streets of the same name in other towns.
    ['Karl Johans gate', 'nb', [59.91, 10.75], [
      ['Karl Johans gate', 'Oslo', DATA],
      ['PARADIS Gelateria Karl Johans gate', 'Karl Johans gate, 0153 Oslo', DATA],
      ['7-Eleven Karl Johans gate', 'Karl Johans gate, 0153 Oslo', DATA],
      ['Krogh Optikk Karl Johansgate 2', 'Karl Johans gate, 0154 Oslo', DATA],
      ['Karl Johan hotell', 'Karl Johans gate, 0162 Oslo', DATA],
    ]],
    // The one in Paris first, although the suburbs have scooters and Paris has none.
    ['Rue de Rivoli 10', 'fr', [48.86, 2.35], [
      ['10 Rue de Rivoli', '75004 Paris', NO_DATA],
      ['Rivoli Collection', 'Rue du Château Landon, 75010 Paris', NO_DATA],
      ['10 Rue de Rivoli', '78450 Villepreux', DATA],
      ['10 Rue de Rivoli', '91360 Épinay-sur-Orge', NO_DATA],
      ['10 Rue de Rivoli', '76600 Le Havre', DATA],
    ]],
    // Fifteen platforms, stops and entrances of the one station.
    ['Hauptbahnhof', 'de', [48.14, 11.57], [['Hauptbahnhof', 'Bahnhofplatz, 80335 München', DATA]]],
  ])('answers "%s" with the places a rider would choose', async (query, language, near, rows) => {
    stubUpstreams({ photon: RECORDED_PHOTON_ANSWERS[query] });

    const response = await POST(postRequest(query, language, near));
    const results = await response.json() as { title: string; subtitle: string; covered: boolean }[];

    expect(response.headers.get('x-geocoding-data-source')).toBe('Photon, OpenStreetMap');
    expect(results.map(result => [result.title, result.subtitle, result.covered])).toEqual(rows);
  });
});

// The rows a rider sees, answered as Geoapify answered them.
describe('recorded Geoapify answers', () => {
  beforeEach(() => {
    inWorker({ GEOAPIFY_API_KEY: 'test-key' });
  });

  it.each<[query: string, language: string, near: [number, number] | undefined, requests: GeoapifyRequest[], rows: ShownRow[]]>([
    // The station and its entrances, each under its own name.
    ['Gare de Lyon', 'fr', [48.86, 2.35], ['towns', 'nearby'], [
      ['Gare de Lyon', 'Place Louis Armand, 75012 Paris', NO_DATA],
      ['Gare de Lyon-Diderot', 'Boulevard Diderot, 75012 Paris', NO_DATA],
      ['Gare de Lyon - Place Louis Armand', 'Place Louis Armand, 75012 Paris', NO_DATA],
      ['Gare de Lyon - Van Gogh', 'Quai de la Rapée, 75012 Paris', NO_DATA],
      ['Gare de Lyon - Chalon', 'Rue de Chalon, 75012 Paris', NO_DATA],
    ]],
    // Not the squares of the same name in four other German towns, 200 km and more away.
    ['Alexanderplatz', 'de', [52.52, 13.4], ['towns', 'nearby'], [['Alexanderplatz', 'Berlin', DATA]]],
    ['Karl Johans gate', 'nb', [59.91, 10.75], ['towns', 'nearby'], [['Karl Johans gate', 'Oslo', DATA]]],
    // The one in Paris, then its street, before the same address in the towns around.
    ['Rue de Rivoli 10', 'fr', [48.86, 2.35], ['nearby'], [
      ['10 Rue de Rivoli', '75004 Paris', NO_DATA],
      ['Rue de Rivoli', 'Paris', NO_DATA],
      ['10 Rue de Rivoli', '78450 Villepreux', DATA],
      ['10 Rue de Rivoli', '91360 Épinay-sur-Orge', NO_DATA],
      ['10 Rue de Rivoli', '78950 Gambais', NO_DATA],
    ]],
    // Turin's first, before the Via Roma 10 of the towns around it.
    ['Via Roma 10', 'it', [45.07, 7.69], ['nearby'], [
      ['Via Roma 10', '10123 Torino', DATA],
      ['Via Romagnano 10', '10145 Torino', DATA],
      ['Via Roma', 'Torino', DATA],
      ['Via Roma 10', '10099 Torino', DATA],
      ['Via Roma 10', '10025 Pino Torinese', DATA],
    ]],
    // The address, then the hotel and the bakery at it. No towns for an address.
    ['Langstrasse 120', 'de', [47.37, 8.54], ['nearby'], [
      ['Langstrasse 120', '8004 Zürich', DATA],
      ['Nani City Hotel', 'Langstrasse 120, 8004 Zürich', DATA],
      ['happybeck', 'Langstrasse 120, 8004 Zürich', DATA],
      ['Langstrasse', 'Zürich', DATA],
      ['Langstrasse 120', '8966 Lieli', DATA],
    ]],
    // A restaurant by its name, only those close to the map.
    ['Don Leone', 'de', [47.37, 8.54], ['towns', 'nearby'], [
      ['Don Leone', 'Bäckerstrasse 31, 8004 Zürich', DATA],
      ['Don Leone', 'Waffenplatzstrasse 15, 8002 Zürich', DATA],
      ['Don Leone Delivery', 'Gotthardstrasse 40, 8800 Thalwil', DATA],
    ]],
    // Zürich's postcode, not those elsewhere that start with it.
    ['8004', 'de', [47.37, 8.54], ['nearby'], [['8004', 'Zürich', DATA]]],
    // The town at the falls, then the streets named after them, each once and not as its houses, and the church at
    // them, not the towns Geoapify found for a near miss of the name. Its twenty within 50 km are all farther than
    // 5 km: places within 5 km are asked for too, which were not recorded and answer here with an error, as for "Ber"
    // and "Laus" (the rows are those of the 50 km answer alone).
    ['Rheinfall', 'de', [47.37, 8.54], ['towns', 'nearby', 'close'], [
      ['Neuhausen am Rheinfall', 'Schaffhausen, Schweiz', DATA],
      ['Rheinfallweg', 'Dachsen', DATA],
      ['Rheinfallstrasse', 'Dachsen', DATA],
      ['Rheinfallstraße', 'Altenburg', DATA],
      ['Ev. ref. Kirche Laufen am Rheinfall', 'Rheinfallweg 7, 8447 Dachsen', DATA],
    ]],
    // None in Switzerland, whose places would come first; of twenty across the world, the American ones Geoapify knows best, none of them nearer Switzerland than another.
    ['Springfield', 'en', undefined, ['towns', 'nearby', 'anywhere'], [
      ['Springfield', 'Missouri, United States', NO_DATA],
      ['Springfield', 'Illinois, United States', NO_DATA],
      ['Springfield', 'Massachusetts, United States', NO_DATA],
      ['Springfield', 'Oregon, United States', NO_DATA],
      ['Springfield', 'Ohio, United States', NO_DATA],
    ]],
    // Munich's, not the quarters of the name in Stuttgart and Saarbrücken found for towns.
    ['Hauptbahnhof', 'de', [48.14, 11.56], ['towns', 'nearby'], [['München Hauptbahnhof', 'Arnulfstraße, 80335 München', DATA]]],
    // Nothing of the name within 50 km of Zürich: Lausanne, the towns that bear its name, a township in Pennsylvania.
    ['Lausanne', 'de', [47.37, 8.54], ['towns', 'nearby', 'anywhere'], [
      ['Lausanne', 'Waadt, Schweiz', NO_DATA],
      ['Le Mont-sur-Lausanne', 'Waadt, Schweiz', NO_DATA],
      ['Cheseaux-sur-Lausanne', 'Waadt, Schweiz', NO_DATA],
      ['Romanel-sur-Lausanne', 'Waadt, Schweiz', NO_DATA],
      ['Lausanne Township', 'Pennsylvania, Vereinigte Staaten von Amerika', NO_DATA],
    ]],
    // Milan, which "Mailand" names in German, before the street of the name close by.
    ['Mailand', 'de', [47.37, 8.54], ['towns'], [
      ['Milano', 'Italien', DATA],
    ]],
    // Nothing within 50 km of Zürich: the one in Rome.
    ['Kolosseum Rom', 'de', [47.37, 8.54], ['towns', 'nearby', 'anywhere'], [['Kolosseum', 'Piazza del Colosseo, 00184 Rom', DATA]]],
    // From Bern, the station in Zürich, not the Zürichstrasse close by.
    ['Zürich HB', 'de', [46.95, 7.44], ['towns', 'nearby', 'anywhere'], [
      ['Zürich HB', 'Walchebrücke, 8021 Zürich', DATA],
      ['Zürich HB SZU Süd', 'Militärbrücke, 8004 Zürich', DATA],
      ['Taxistand Zürich HB', 'Bahnhofpassage, 8021 Zürich', DATA],
      ['Sihlpost/HB', 'Kasernenstrasse, 8004 Zürich', DATA],
      ['Avia Service HB', 'Ausstellungsstrasse, 8021 Zürich', DATA],
    ]],
    // In Biel, wherever the map is, then in the towns around it. And around the map, for another Biel.
    ['Bahnhofstrasse 10 Biel', 'de', [47.37, 8.54], ['nearby', 'nearby'], [
      ['Bahnhofstrasse 10', '2501 Biel', DATA],
      ['Bahnhofstrasse 10', '3292 Lyss', DATA],
      ['Bahnhofstrasse 10', '3293 Dotzigen', DATA],
      ['Bahnhofstrasse 10', '2542 Pieterlen', DATA],
      ['Bahnhofstrasse 10', '3250 Lyss', DATA],
    ]],
    // The city of our list, then the other towns of the name, for one request.
    ['Freiburg', 'de', [46.95, 7.44], ['towns'], [
      ['Freiburg im Breisgau', 'Deutschland', DATA],
      ['Freiburg', 'Schweiz', NO_DATA],
      ['Freiburg', 'Grand Est, Frankreich', NO_DATA],
      ['Freiburg (Elbe)', 'Niedersachsen, Deutschland', NO_DATA],
    ]],
    // The cities of our list it may become, then the towns it starts close by.
    ['Ber', 'de', [47.37, 8.54], ['towns', 'nearby', 'close'], [
      ['Bergamo', 'Italien', DATA],
      ['Bergen', 'Norwegen', DATA],
      ['Berkeley, CA', 'Vereinigte Staaten', DATA],
      ['Berlin', 'Deutschland', DATA],
      ['Bern', 'Schweiz', DATA],
    ]],
    // Rome, which "Rom" names in German, before Romanshorn, whose name it starts.
    ['Rom', 'de', [47.37, 8.54], ['towns', 'nearby'], [
      ['Roma', 'Italien', DATA],
      ['Romanshorn', 'Schweiz', DATA],
      ['Romont', 'Freiburg, Schweiz', NO_DATA],
      ['Romanel-sur-Lausanne', 'Waadt, Schweiz', NO_DATA],
      ['Römerswil', 'Luzern, Schweiz', NO_DATA],
    ]],
    // On its way to Lausanne, then to Lausen, farther.
    ['Laus', 'fr', [46.52, 6.63], ['towns', 'nearby', 'close'], [
      ['Lausanne', 'Vaud, Suisse', NO_DATA],
      ['Lausen', 'Bâle-Campagne, Suisse', DATA],
      ['Route de Lausanne', 'Villette (Lavaux)', NO_DATA],
      ['Route de Lausanne', 'Rolle', NO_DATA],
      ['Route de Lausanne', 'Prangins', NO_DATA],
    ]],
  ])('answers "%s" with the places a rider would choose', async (query, language, near, requests, rows) => {
    const fetchMock = stubRecordedAnswer(query);

    const response = await POST(postRequest(query, language, near));
    const results = await response.json() as { title: string; subtitle: string; covered: boolean }[];

    expect(asked(fetchMock, GEOAPIFY_HOST).map(geoapifyRequest)).toEqual(requests);
    expect(asked(fetchMock, PHOTON_HOST)).toEqual([]);
    expect(response.headers.get('x-geocoding-data-source')).toBe(['Freiburg', 'Ber', 'Rom', 'Mailand'].includes(query)
      ? 'Verified scooter city catalog, Geoapify, OpenStreetMap'
      : 'Geoapify, OpenStreetMap');
    expect(results.map(result => [result.title, result.subtitle, result.covered])).toEqual(rows);
  });
});

it('rate limits malformed bodies before attempting to read them', async () => {
  rateLimitAllows.mockResolvedValue(false);
  const req = new NextRequest('https://example.com/api/geocode', { method: 'POST', body: '{' });
  const response = await POST(req);
  expect(response.status).toBe(429);
  expect(req.bodyUsed).toBe(false);
  expect(rateLimitAllows).toHaveBeenCalledOnce();
});

it('caps streamed bodies without a Content-Length, counting UTF-8 bytes', async () => {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({ start(controller) {
    controller.enqueue(encoder.encode('{"q":"Zurich","extra":"'));
    controller.enqueue(encoder.encode('é'.repeat(2100)));
    controller.enqueue(encoder.encode('"}'));
    controller.close();
  } });
  const req = new NextRequest('https://example.com/api/geocode', { method: 'POST', body: stream });
  expect((await POST(req)).status).toBe(413);
  expect(rateLimitAllows).toHaveBeenCalledOnce();
});
