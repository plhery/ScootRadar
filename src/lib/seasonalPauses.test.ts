import { describe, expect, it, vi } from 'vitest';
import '@/test/languages';

// A Canada whose scooters stop for the winter, as data/countries.json and a catalog would list
// it: Bird in Montréal from 16 November until 15 April, Lime from 1 December until 1 April in
// Montréal but all year in Laval, on one feed. The generated modules are what
// scripts/generate-provider-catalog.mjs would write for them.
const fixture = vi.hoisted(() => {
  const montreal = { city: 'Montréal', center: [45.5, -73.57] as [number, number],
    bounds: { south: 45.41, west: -73.98, north: 45.7, east: -73.47 } };
  const laval = { city: 'Laval', center: [45.58, -73.75] as [number, number],
    bounds: { south: 45.52, west: -73.89, north: 45.7, east: -73.52 } };
  return {
    laval,
    systems: [
      { id: 'bird_montreal', provider: 'bird', country: 'CA' as const, ...montreal,
        seasonal: { from: '11-16', until: '04-15', timeZone: 'America/Toronto' },
        discoveryUrl: 'https://mds.bird.co/gbfs/v2/public/montreal/gbfs.json' },
      { id: 'lime_quebec', provider: 'lime', country: 'CA' as const, ...montreal,
        areas: [{ ...montreal, seasonal: { from: '12-01', until: '04-01', timeZone: 'America/Toronto' } }, laval],
        discoveryUrl: 'https://data.lime.bike/api/partners/v2/gbfs/montreal/gbfs.json' },
      // Spin in Québec until the streets are clear, as in East Lansing.
      { id: 'spin_quebec', provider: 'spin', country: 'CA' as const, city: 'Québec', center: [46.81, -71.21] as [number, number],
        bounds: { south: 46.74, west: -71.35, north: 46.89, east: -71.12 },
        seasonal: { from: '11-27', until: 'clear' as const, timeZone: 'America/Toronto' },
        discoveryUrl: 'https://gbfs.spin.pm/api/gbfs/v2_3/quebec/gbfs' },
      // Station bikes that stop for the winter too, as nextbike's in Frýdek-Místek.
      { id: 'bixi_laval', provider: 'nextbike', country: 'CA' as const, ...laval, bikesOnly: true as const, bikeStations: true as const,
        seasonal: { from: '11-16', until: '04-15', timeZone: 'America/Toronto' },
        discoveryUrl: 'https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_xx/gbfs.json' },
    ],
  };
});

vi.mock('@/generated/countryCatalogs', async importOriginal => {
  const original = await importOriginal<typeof import('@/generated/countryCatalogs')>();
  return { CATALOG_SYSTEMS: [...original.CATALOG_SYSTEMS, ...fixture.systems] };
});
vi.mock('@/generated/countries', async importOriginal => {
  const original = await importOriginal<typeof import('@/generated/countries')>();
  return {
    ...original,
    COUNTRY_CODES: [...original.COUNTRY_CODES, 'CA'],
    COUNTRY_SOURCES: { ...original.COUNTRY_SOURCES, CA: 'canada' },
    COUNTRY_CONTINENTS: { ...original.COUNTRY_CONTINENTS, CA: 'north-america' },
    COUNTRY_NAMES: { ...original.COUNTRY_NAMES, CA: { en: 'Canada', de: 'Kanada', fr: 'Canada', it: 'Canada',
      nl: 'Canada', nb: 'Canada', pt: 'Canadá', es: 'Canadá', is: 'Kanada' } },
    COUNTRY_SEARCH_WORDS: { ...original.COUNTRY_SEARCH_WORDS, CA: [] },
    COUNTRY_ANCHORS: { ...original.COUNTRY_ANCHORS, CA: [56, -96] },
  };
});

const { BIKE_AREA_TOWNS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS } = await import('@/lib/regionalScooterSystems');
const { activeBikePause, activeSeasonalPause, seasonAt, feedPaused, pauseHolds, pausesReturn, providersOnBreak } = await import('@/lib/seasonalPauses');
const { feedCurfewEnds, feedCurfewed } = await import('@/lib/feedCurfews');
const { onBreakIn, querySnapshot } = await import('@/lib/scooterSnapshots');
const { dockModel } = await import('@/lib/dockModel');
const { translate } = await import('@/lib/i18n');
const { formatUiText } = await import('@/lib/uiText');
type FeedSnapshot = import('@/lib/scooterSnapshots').FeedSnapshot;
type DockInput = import('@/lib/dockModel').DockInput;
type AppLocale = import('@/lib/i18n').AppLocale;

const MONTREAL: [number, number] = [45.5, -73.57];
const LAVAL: [number, number] = [45.6, -73.75];
const JANUARY = Date.parse('2027-01-20T17:00:00Z');
const NOVEMBER = Date.parse('2026-11-20T17:00:00Z');
const JULY = Date.parse('2026-07-20T16:00:00Z');
const winter = { from: '11-16', until: '04-15', timeZone: 'America/Toronto' };
// The seasons the map page hands the dock once it has loaded the catalogs (useCatalogCoverage.ts).
const town = (name: string) => REGIONAL_SCOOTER_CITIES.find(city => city.city === name)!;
const seasonalPause: NonNullable<DockInput['seasonalPause']> = (point, now, seasonOver) => activeSeasonalPause(point, now, undefined, seasonOver);

describe('a seasonal pause', () => {
  it('holds from its first day until the day the scooters are back, in its time zone, across the new year', () => {
    // Midnight in Montréal is 05:00 UTC in November, 04:00 in April.
    expect(pauseHolds(winter, Date.parse('2026-11-16T04:59:00Z'))).toBe(false);
    expect(pauseHolds(winter, Date.parse('2026-11-16T05:00:00Z'))).toBe(true);
    expect(pauseHolds(winter, JANUARY)).toBe(true);
    expect(pauseHolds(winter, Date.parse('2027-04-15T03:59:00Z'))).toBe(true);
    expect(pauseHolds(winter, Date.parse('2027-04-15T04:00:00Z'))).toBe(false);
    expect(pauseHolds(winter, JULY)).toBe(false);
    // One within a year.
    const summer = { from: '06-01', until: '09-01', timeZone: 'Europe/Oslo' };
    expect(pauseHolds(summer, JULY)).toBe(true);
    expect(pauseHolds(summer, JANUARY)).toBe(false);
  });

  it('says the month the scooters are back: the soonest, once every pause holds', () => {
    const early = { from: '12-01', until: '04-01', timeZone: 'America/Toronto' };
    expect(pausesReturn([winter, early], JANUARY)).toEqual({ month: 4 });
    expect(pausesReturn([winter, { ...early, until: '03-10' }], JANUARY)).toEqual({ month: 3 });
    expect(pausesReturn([winter, early], NOVEMBER)).toBeNull();
    expect(pausesReturn([], JANUARY)).toBeNull();
    expect(pausesReturn(undefined, JANUARY)).toBeNull();
  });
});

describe('a pause until the streets are clear', () => {
  // Skien's: from 15 December, back once the streets are clear of snow and ice.
  const clear = { from: '12-15', until: 'clear', timeZone: 'Europe/Oslo' };

  it('holds from its first day until 1 May at the latest, and again from the next 15 December', () => {
    // Midnight in Oslo is 23:00 UTC in December, 22:00 in April.
    expect(pauseHolds(clear, Date.parse('2026-12-14T22:59:00Z'))).toBe(false);
    expect(pauseHolds(clear, Date.parse('2026-12-14T23:00:00Z'))).toBe(true);
    expect(pauseHolds(clear, Date.parse('2027-03-20T12:00:00Z'))).toBe(true);
    expect(pauseHolds(clear, Date.parse('2027-04-30T21:59:00Z'))).toBe(true);
    expect(pauseHolds(clear, Date.parse('2027-04-30T22:00:00Z'))).toBe(false);
    expect(pauseHolds(clear, Date.parse('2027-10-18T12:00:00Z'))).toBe(false);
    expect(pauseHolds(clear, Date.parse('2027-12-15T12:00:00Z'))).toBe(true);
  });

  it('says since when, rather than a month, and goes first, as it may end any day', () => {
    expect(pausesReturn([clear], Date.parse('2027-01-20T12:00:00Z'))).toEqual({ from: '12-15' });
    const trondheim = { from: '12-02', until: '03-15', timeZone: 'Europe/Oslo' };
    expect(pausesReturn([trondheim, clear], Date.parse('2027-01-20T12:00:00Z'))).toEqual({ from: '12-15' });
    expect(pausesReturn([trondheim, clear], Date.parse('2026-12-10T12:00:00Z'))).toBeNull();
  });

  it('says it since the day the last of the operators stopped, in whatever order they are listed', () => {
    const january = Date.parse('2027-01-20T12:00:00Z');
    const earlier = { ...clear, from: '11-24' };
    expect(pausesReturn([earlier, clear], january)).toEqual({ from: '12-15' });
    expect(pausesReturn([clear, earlier], january)).toEqual({ from: '12-15' });
    // Across the new year, and beside one whose return is known.
    expect(pausesReturn([clear, { ...clear, from: '01-04' }], january)).toEqual({ from: '01-04' });
    expect(pausesReturn([clear, { from: '01-10', until: '03-15', timeZone: 'Europe/Oslo' }], january)).toEqual({ from: '01-10' });
  });
});

describe('a city with a winter pause', () => {
  it('keeps the pauses of its areas, and none where one area has scooters all year', () => {
    const city = (id: string) => REGIONAL_SCOOTER_CITIES.find(entry => entry.id === id);
    expect(city('ca:Montréal')?.pauses).toEqual([winter, { from: '12-01', until: '04-01', timeZone: 'America/Toronto' }]);
    expect(city('ca:Montréal')).not.toHaveProperty('seasonal');
    expect(city('ca:Laval')).not.toHaveProperty('pauses');
  });

  it('pauses a feed only when every area of it is in its pause', () => {
    expect(feedPaused('canada:bird_montreal', JANUARY)).toBe(true);
    expect(feedPaused('canada:bird_montreal', JULY)).toBe(false);
    // Lime runs in Laval all year.
    expect(feedPaused('canada:lime_quebec', JANUARY)).toBe(false);
    expect(feedPaused('national:lime_zurich', JANUARY)).toBe(false);
  });

  it('pauses a feed of bikes alone in its pause, and tells no season for its town', () => {
    expect(feedPaused('canada:bixi_laval', JANUARY)).toBe(true);
    expect(feedPaused('canada:bixi_laval', JULY)).toBe(false);
    // Laval has Lime's scooters all year; the bikes' pause is none of the town's.
    expect(REGIONAL_SCOOTER_CITIES.find(entry => entry.id === 'ca:Laval')).not.toHaveProperty('pauses');
    expect(activeSeasonalPause(LAVAL, JANUARY)).toBeNull();
  });

  it('tells a rider in it when the scooters are back, once every operator has stopped', () => {
    expect(activeSeasonalPause(MONTREAL, JANUARY)).toEqual({ city: 'Montréal', month: 4 });
    // Lime runs until December.
    expect(activeSeasonalPause(MONTREAL, NOVEMBER)).toBeNull();
    expect(activeSeasonalPause(MONTREAL, JULY)).toBeNull();
    // Laval's bounds take in the north of Montréal: there, someone rides.
    expect(activeSeasonalPause([45.65, -73.6], JANUARY)).toBeNull();
    expect(activeSeasonalPause(LAVAL, JANUARY)).toBeNull();
    expect(activeSeasonalPause(null, JANUARY)).toBeNull();
  });

  it('has operators that are quiet rather than down', () => {
    const feed = (id: string, provider: string, changes: Partial<FeedSnapshot> = {}): FeedSnapshot => ({
      id, source: 'canada' as FeedSnapshot['source'], provider, coverage: [fixture.systems[0].bounds], vehicles: [],
      observedAt: JANUARY - 3_600_000, attemptedAt: JANUARY - 60_000, stale: false, failed: true, skipped: false, ...changes });
    const snapshot = (feeds: FeedSnapshot[]) => ({ version: 1 as const, updatedAt: JANUARY, feeds,
      overview: { generatedAt: JANUARY, feedIds: [], cities: [] } });
    const query = (providers: string[]) => ({ bounds: fixture.systems[0].bounds, minBattery: 0, providers: new Set(providers) });
    const bird = feed('canada:bird_montreal', 'bird');
    const lime = feed('canada:lime_quebec', 'lime', { coverage: [fixture.systems[0].bounds, fixture.laval.bounds] });

    // Bird, in its pause, failing: nothing to show, which is no failure.
    const quiet = querySnapshot(snapshot([bird, lime]), query(['bird']), 14, JANUARY);
    expect(quiet.vehicles).toEqual([]);
    expect(quiet.meta).toMatchObject({ failedSources: [], partial: false });
    expect(quiet.meta.sources).toMatchObject({ canada: 'skipped' });
    // Lime is not in its pause in Laval, so it is down, and named.
    const down = querySnapshot(snapshot([bird, lime]), query(['bird', 'lime']), 14, JANUARY);
    expect(down.vehicles).toEqual([]);
    expect(down.meta).toMatchObject({ failedSources: ['canada:lime_quebec'], partial: true });
    // Bird back early is served.
    const vehicle = { provider: 'bird', lat: 45.5, lng: -73.57, battery: 80, range_m: null, vehicle_id: 'b1', deep_link: null, distance_m: null };
    const back = querySnapshot(snapshot([{ ...bird, failed: false, observedAt: JANUARY - 60_000, vehicles: [vehicle] }]),
      query(['bird']), 16, JANUARY);
    expect(back.vehicles).toHaveLength(1);
    expect(back.meta.sources).toMatchObject({ canada: 'fresh' });
    // Out of its pause, Bird failing is down.
    expect(querySnapshot(snapshot([{ ...bird, observedAt: JULY - 3_600_000 }]), query(['bird']), 14, JULY).meta)
      .toMatchObject({ failedSources: ['canada:bird_montreal'], partial: true });
  });

  it('shows the pause, not "refreshing" over the scooters last listed, while a request collects the feed again', () => {
    // Bird's last collection listed a scooter an hour ago, half an hour before its pause began, slowly, as an app map
    // would: collected again for the request, out of season it would stand faded under "refreshing".
    const PAUSED = Date.parse('2026-11-16T05:30:00Z');
    const vehicle = { provider: 'bird', lat: 45.5, lng: -73.57, battery: 80, range_m: null, vehicle_id: 'b1', deep_link: null, distance_m: null };
    const at = (now: number): FeedSnapshot => ({ id: 'canada:bird_montreal', source: 'canada' as FeedSnapshot['source'], provider: 'bird',
      coverage: [fixture.systems[0].bounds], vehicles: [vehicle], observedAt: now - 3_600_000, attemptedAt: now - 3_600_000,
      collectionMs: 40_000, stale: false, failed: false, skipped: false });
    const answer = (now: number, options: Parameters<typeof querySnapshot>[4]) => querySnapshot({ version: 1, updatedAt: now,
      feeds: [at(now)], overview: { generatedAt: now, feedIds: [], cities: [] } },
    { bounds: fixture.systems[0].bounds, minBattery: 0 }, 16, now, options);
    const refreshing = { refreshing: new Set(['canada:bird_montreal']), comingSoon: new Set(['canada:bird_montreal']) };
    const idle = { idleInView: new Set(['canada:bird_montreal']) };

    for (const options of [refreshing, idle]) {
      const paused = answer(PAUSED, options);
      expect(paused.vehicles).toEqual([]);
      expect(paused.lastSeen).toBeUndefined();
      expect(paused.meta).toMatchObject({ failedSources: [], partial: false, stale: false });
      expect(paused.meta.sources).toMatchObject({ canada: 'skipped' });
      expect([paused.meta.refreshing, paused.meta.followUpMs, paused.meta.lastSeenAt]).toEqual([undefined, undefined, undefined]);
      expect(paused.meta.refreshAfterSeconds).toBe(60);
    }
    // Read since the pause began, its scooters are back (backInPause), and stand faded as in season.
    expect(answer(JANUARY, refreshing)).toMatchObject({ lastSeen: { vehicles: [{ vehicle_id: 'b1' }] }, meta: { refreshing: true } });
    // In season, the same feed stands faded while it comes.
    const inSeason = answer(JULY, refreshing);
    expect(inSeason.lastSeen?.vehicles).toHaveLength(1);
    expect(inSeason.meta).toMatchObject({ refreshing: true, followUpMs: 0 });
    expect(answer(JULY, idle).lastSeen?.vehicles).toHaveLength(1);
  });

  it('says so in the dock, in every language, with the month the scooters are back', () => {
    const input: DockInput = {
      count: 0, originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true,
      meta: { generatedAt: new Date(JANUARY).toISOString(), partial: false, stale: false, failedSources: [], sources: {},
        truncated: false, totalVehicles: 0, mode: 'vehicles', zoom: 14 },
      lastUpdated: JANUARY - 30_000, now: JANUARY, representedCount: 0, viewportProviders: ['bird', 'lime'],
      viewportCenter: MONTREAL, providerCounts: {}, providersInView: new Set(), enabledProviders: new Set(['bird', 'lime']),
      unfilteredCount: 0, seasonalPause,
    };
    const model = dockModel(input);
    if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
    const notice = model.notices.find(entry => entry.kind === 'season');
    expect(notice).toEqual({ kind: 'season', text: { key: 'dock.season', values: { city: 'Montréal' }, month: 4 } });
    expect(dockModel({ ...input, now: JULY, lastUpdated: JULY - 30_000 })).not.toMatchObject({ notices: [{ kind: 'season' }] });

    const say = (locale: AppLocale, region?: string) => formatUiText(notice!.text, { locale, region,
      t: (key, values) => translate(locale, key, values, region), formatNumber: String });
    expect(say('en')).toBe('Off season in Montréal: scooters are back in April');
    expect(say('de')).toBe('Saisonpause in Montréal: Scooter wieder im April');
    expect(say('fr')).toBe('Pause saisonnière à Montréal\u00a0: retour des trottinettes en avril');
    expect(say('it')).toBe('Pausa stagionale a Montréal: monopattini di nuovo in aprile');
    expect(say('nb')).toBe('Montréal: sesongpause, elsparkesykler igjen i april');
    expect(say('nl')).toBe('Seizoenspauze in Montréal: deelsteps terug in april');
    expect(say('pt')).toBe('Pausa sazonal em Montréal: trotinetes de volta em abril');
    expect(say('es')).toBe('Pausa de temporada en Montréal: los patinetes vuelven en abril');
    expect(say('es', 'MX')).toBe('Pausa de temporada en Montréal: los scooters vuelven en abril');
    expect(say('is')).toBe('Montréal: árstíðabundið hlé, rafskúturnar koma aftur í apríl');
  });

  it('says since when where the scooters come back once the streets are clear, until they are in view', () => {
    // Skien in January, in its pause from 15 December, with nothing on the map.
    const skien: [number, number] = [59.2075, 9.6107];
    const january = Date.parse('2027-01-20T12:00:00Z');
    const input: DockInput = {
      count: 0, originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true,
      meta: { generatedAt: new Date(january).toISOString(), partial: false, stale: false, failedSources: [], sources: {},
        truncated: false, totalVehicles: 0, mode: 'vehicles', zoom: 14 },
      lastUpdated: january - 30_000, now: january, representedCount: 0, viewportProviders: ['ryde'],
      viewportCenter: skien, providerCounts: {}, providersInView: new Set(), enabledProviders: new Set(['ryde']),
      unfilteredCount: 0, seasonalPause,
    };
    const notices = (changes: Partial<DockInput>) => {
      const model = dockModel({ ...input, ...changes });
      if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
      return model.notices.filter(entry => entry.kind === 'season');
    };
    const [notice] = notices({});
    expect(notice).toEqual({ kind: 'season', text: { key: 'dock.seasonUntilClear', values: { city: 'Skien' }, date: '12-15' } });
    // Ryde back in March: its scooters on the map, and the notice gives way.
    const march = Date.parse('2027-03-20T12:00:00Z');
    const back = { now: march, lastUpdated: march - 30_000, providerCounts: { ryde: 12 }, providersInView: new Set(['ryde']) };
    expect(notices({ ...back, count: 12, unfilteredCount: 12 })).toEqual([]);
    // Also where a battery minimum on the server leaves the count before filters unknown.
    expect(notices({ ...back, count: 12, unfilteredCount: null })).toEqual([]);
    // Without them, it holds until 1 May, then the map is an empty town again.
    expect(notices({ now: march, lastUpdated: march - 30_000 })).toEqual([notice]);
    const may = Date.parse('2027-05-01T12:00:00Z');
    expect(notices({ now: may, lastUpdated: may - 30_000 })).toEqual([]);

    const say = (locale: AppLocale, region?: string) => formatUiText(notice!.text, { locale, region,
      t: (key, values) => translate(locale, key, values, region), formatNumber: String });
    expect(say('en')).toBe('Off season in Skien: from 15 December until the streets are clear');
    expect(say('en', 'US')).toBe('Off season in Skien: from December 15 until the streets are clear');
    expect(say('de')).toBe('Saisonpause in Skien: ab 15. Dezember, bis die Strassen schnee- und eisfrei sind');
    expect(say('fr')).toBe('Pause saisonnière à Skien\u00a0: dès le 15 décembre, jusqu’à ce que les rues soient dégagées');
    expect(say('it')).toBe('Pausa stagionale a Skien: dal 15 dicembre finché le strade non saranno libere da neve e ghiaccio');
    expect(say('nb')).toBe('Skien: sesongpause fra 15. desember til det er snø- og isfritt');
    expect(say('nl')).toBe('Seizoenspauze in Skien: vanaf 15 december tot de straten sneeuw- en ijsvrij zijn');
    expect(say('pt')).toBe('Pausa sazonal em Skien: a partir de 15 de dezembro, até as ruas estarem livres de neve e gelo');
    expect(say('es')).toBe('Pausa de temporada en Skien: desde el 15 de diciembre hasta que las calles estén libres de nieve y hielo');
    expect(say('is')).toBe('Skien: árstíðabundið hlé frá 15. desember þar til göturnar verða auðar');
  });

  it('says bikes where the bike shares are closed for the winter and no other app rents any, until a bike is in view', () => {
    const at = (name: string) => BIKE_AREA_TOWNS.find(city => city.city === name)!.center;
    const bikes = new Set(['bike'] as const), both = new Set(['scooter', 'bike'] as const);
    const january = Date.parse('2027-01-20T12:00:00Z');
    expect(seasonAt(at('Vilnius'), january, undefined, bikes)).toEqual({ city: 'Vilnius', month: 4, bikes: true });
    // Its scooters run all year: nothing to say without bikes alone chosen.
    expect(seasonAt(at('Vilnius'), january)).toBeNull();
    expect(seasonAt(at('Vilnius'), january, undefined, both)).toBeNull();
    // The scooters are away too, and their season goes first with both.
    expect(seasonAt(at('Trondheim'), january, undefined, bikes)).toEqual({ city: 'Trondheim', spring: true, bikes: true });
    expect(seasonAt(at('Trondheim'), january, undefined, both)).toEqual({ city: 'Trondheim', month: 3 });
    // A town of bikes alone.
    for (const kinds of [bikes, both]) {
      expect(seasonAt(at('Frýdek-Místek'), january, undefined, kinds)).toEqual({ city: 'Frýdek-Místek', month: 3, bikes: true });
    }
    expect(seasonAt(at('Frýdek-Místek'), january)).toBeNull();
    expect(seasonAt(at('Frýdek-Místek'), JULY, undefined, bikes)).toBeNull();
    // Donkey Republic's bikes ran on in Helsinki until 10 December, as an app of scooters would in Vilnius.
    expect(seasonAt(at('Helsinki'), Date.parse('2026-11-20T12:00:00Z'), undefined, bikes)).toBeNull();
    expect(seasonAt(at('Helsinki'), january, undefined, bikes)).toEqual({ city: 'Helsinki', from: '12-10', bikes: true });
    expect(activeBikePause(at('Vilnius'), january, REGIONAL_SCOOTER_SYSTEMS)).toBeNull();
    expect(activeBikePause(null, january)).toBeNull();

    const input: DockInput = {
      count: 0, originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true,
      meta: { generatedAt: new Date(january).toISOString(), partial: false, stale: false, failedSources: [], sources: {},
        truncated: false, totalVehicles: 0, mode: 'vehicles', zoom: 14 },
      lastUpdated: january - 30_000, now: january, representedCount: 0, viewportProviders: ['trondheim_bysykkel'],
      viewportCenter: at('Trondheim'), providerCounts: {}, providersInView: new Set(), enabledProviders: new Set(['trondheim_bysykkel']),
      unfilteredCount: 0, vehicles: 'bike', seasonalPause: (point, now, seasonOver) => seasonAt(point, now, seasonOver, bikes),
    };
    const season = (changes: Partial<DockInput>) => {
      const model = dockModel({ ...input, ...changes });
      if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
      return model.notices.filter(entry => entry.kind === 'season').map(entry => entry.text);
    };
    const [spring] = season({});
    const [april] = season({ viewportCenter: at('Vilnius'), viewportProviders: ['cyclocity_vilnius'] });
    expect([spring.key, april.key]).toEqual(['dock.seasonUntilSpring.bike', 'dock.season.bike']);
    expect(season({ count: 1, unfilteredCount: 1, providerCounts: { trondheim_bysykkel: 1 }, bikesInView: 1,
      providersInView: new Set(['trondheim_bysykkel']) })).toEqual([]);
    const say = (text: typeof spring, locale: AppLocale) => formatUiText(text, { locale,
      t: (key, values) => translate(locale, key, values), formatNumber: String });
    expect((['en', 'de', 'fr', 'it', 'nb', 'nl', 'pt', 'es', 'is'] as const).map(locale => [say(spring, locale), say(april, locale)])).toEqual([
      ['Off season in Trondheim: bikes are back in spring', 'Off season in Vilnius: bikes are back in April'],
      ['Saisonpause in Trondheim: Bikes wieder im Frühling', 'Saisonpause in Vilnius: Bikes wieder im April'],
      ['Pause saisonnière à Trondheim\u00a0: retour des vélos au printemps', 'Pause saisonnière à Vilnius\u00a0: retour des vélos en avril'],
      ['Pausa stagionale a Trondheim: bici di nuovo in primavera', 'Pausa stagionale a Vilnius: bici di nuovo in aprile'],
      ['Trondheim: sesongpause, syklene er tilbake til våren', 'Vilnius: sesongpause, sykler igjen i april'],
      ['Seizoenspauze in Trondheim: deelfietsen terug in het voorjaar', 'Seizoenspauze in Vilnius: deelfietsen terug in april'],
      ['Pausa sazonal em Trondheim: bicicletas de volta na primavera', 'Pausa sazonal em Vilnius: bicicletas de volta em abril'],
      ['Pausa de temporada en Trondheim: las bicis vuelven en primavera', 'Pausa de temporada en Vilnius: las bicis vuelven en abril'],
      ['Trondheim: árstíðabundið hlé, hjólin koma aftur í vor', 'Vilnius: árstíðabundið hlé, hjólin koma aftur í apríl'],
    ]);
  });
});

describe('the season of a town whose neighbours\' boxes hold it too', () => {
  const january = Date.parse('2027-01-20T12:00:00Z');
  it('is that of the town whose centre is nearest, as its breaks are', () => {
    // Oslo's box, with scooters all winter, holds Lørenskog's centre, and Helsinki's, with Voi's until 22 December,
    // holds Vantaa's: neither said a word.
    expect(seasonalPause(town('Lørenskog').center, january, new Set())).toEqual({ city: 'Lørenskog', month: 3, besideOpen: true });
    expect(seasonalPause(town('Vantaa').center, Date.parse('2026-12-15T12:00:00Z'), new Set())).toMatchObject({ city: 'Vantaa', besideOpen: true });
    expect(seasonalPause(town('Vantaa').center, january, new Set())).toEqual({ city: 'Vantaa', from: '12-12' });
    expect(seasonalPause(town('Oslo').center, january, new Set())).toBeNull();
    // Pickering's holds Ajax's, and Edmonton's St. Albert's: each was told the other's.
    expect(seasonalPause(town('Ajax, ON').center, january, new Set())).toEqual({ city: 'Ajax, ON', from: '11-15' });
    expect(seasonalPause(town('Pickering, ON').center, january, new Set())).toEqual({ city: 'Pickering, ON', month: 4 });
    expect(seasonalPause(town('St. Albert, AB').center, january, new Set())).toMatchObject({ city: 'St. Albert, AB' });
    // Zürich's, whose towns have no pauses, and the open sea's.
    expect(seasonalPause([47.3769, 8.5417], january, new Set())).toBeNull();
    expect(seasonalPause([30, -40], january, new Set())).toBeNull();
  });

  /** The dock over the town's centre in January, its operators listing nothing. */
  const dock = (city: string, changes: Partial<DockInput> = {}) => dockModel({
    count: 0, originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true,
    meta: { generatedAt: new Date(january).toISOString(), partial: false, stale: false, failedSources: [], sources: {},
      truncated: false, totalVehicles: 0, mode: 'clusters', zoom: 13 },
    lastUpdated: january - 30_000, now: january, representedCount: 0, viewportProviders: ['ryde', 'voi'],
    viewportCenter: town(city).center, providerCounts: {}, providersInView: new Set(), enabledProviders: new Set(['ryde', 'voi']),
    unfilteredCount: 0, seasonalPause, ...changes,
  });
  const told = (...input: Parameters<typeof dock>) => {
    const model = dock(...input);
    return model.kind === 'summary' ? model.notices.filter(entry => entry.kind === 'season').map(entry => entry.text.values?.city) : model.kind;
  };

  it('gives way beside a town with scooters once some are in view, which may be that town\'s', () => {
    expect(told('Lørenskog')).toEqual(['Lørenskog']);
    expect(told('Lørenskog', { count: 9, unfilteredCount: 9, providerCounts: { voi: 9 } })).toEqual([]);
    // One with a month to wait for and no such neighbour stays, as before.
    expect(told('Pickering, ON', { count: 9, unfilteredCount: 9, providerCounts: { voi: 9 } })).toEqual(['Pickering, ON']);
  });

  it('is told beside bikes, with Both, which say nothing of the scooters', () => {
    const bikes = { vehicles: 'both', count: 12, unfilteredCount: 12, providerCounts: { nextbike: 12 } } as const;
    expect(told('Kiruna', { ...bikes, bikesInView: 12 })).toEqual(['Kiruna']);
    expect(told('Kiruna', { ...bikes, bikesInView: 11 })).toEqual([]);
  });

  it('is why the map is empty, not a range minimum, which the server applies to groups', () => {
    // The server left the scooters under it out: the map can't tell whether there are any.
    expect(told('Kiruna', { minRange: 5000, unfilteredCount: null })).toEqual(['Kiruna']);
    // In a town that has its scooters it may be the filter.
    expect(told('Oslo', { minRange: 5000, unfilteredCount: null })).toBe('filtersHideAll');
    // So it is with bikes ticked off in view, whatever the season.
    expect(told('Kiruna', { vehicles: 'both', minRange: 5000, unfilteredCount: null, providerCounts: { nextbike: 3 }, bikesInView: 3 })).toBe('filtersHideAll');
  });
});

describe('a pause until spring', () => {
  // Hoppy's in Kos, as the catalog has it: none from 3 November 2026, and no day set for their return.
  const spring = { from: '11-03', until: 'spring', timeZone: 'Europe/Athens' };
  const KOS: [number, number] = [36.8938, 27.2877];
  const january = Date.parse('2027-01-20T12:00:00Z');

  it('holds from its first day until 1 May at the latest, and is told only where no other end is known', () => {
    expect(pauseHolds(spring, Date.parse('2026-11-02T21:59:00Z'))).toBe(false); // midnight in Athens is 22:00 UTC
    expect(pauseHolds(spring, Date.parse('2026-11-02T22:00:00Z'))).toBe(true);
    expect(pauseHolds(spring, Date.parse('2027-04-30T20:59:00Z'))).toBe(true);
    expect(pauseHolds(spring, Date.parse('2027-04-30T21:00:00Z'))).toBe(false);
    expect(pausesReturn([spring], january)).toEqual({ spring: true });
    expect(pausesReturn([spring, { ...spring, until: '03-10' }], january)).toEqual({ month: 3 });
    expect(pausesReturn([spring, { ...spring, from: '12-15', until: 'clear' }], january)).toEqual({ from: '12-15' });
    expect(pausesReturn([spring], Date.parse('2027-07-01T12:00:00Z'))).toBeNull();
  });

  it('says in every language that the scooters of Kos are back in spring, while none is in view', () => {
    const notices = (now: number, inView: number) => {
      const model = dockModel({
        count: inView, originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true,
        meta: { generatedAt: new Date(now).toISOString(), partial: false, stale: false, failedSources: [], sources: {},
          truncated: false, totalVehicles: inView, mode: 'vehicles', zoom: 14, seasonOver: inView ? [] : ['greece:hoppy_gr_kos'] },
        lastUpdated: now - 30_000, now, representedCount: inView, viewportProviders: ['hoppy'], viewportCenter: KOS,
        providerCounts: inView ? { hoppy: inView } : {}, providersInView: new Set(inView ? ['hoppy'] : []),
        enabledProviders: new Set(['hoppy']), unfilteredCount: inView, seasonalPause,
      });
      if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
      return model.notices.filter(entry => entry.kind === 'season');
    };
    const [notice] = notices(january, 0);
    expect(notice).toEqual({ kind: 'season', text: { key: 'dock.seasonUntilSpring', values: { city: 'Kos' } } });
    // Hoppy back at Easter: its scooters on the map, and the notice gives way.
    expect(notices(Date.parse('2027-03-28T12:00:00Z'), 40)).toEqual([]);
    expect(notices(Date.parse('2027-05-02T12:00:00Z'), 0)).not.toContainEqual(notice);

    const say = (locale: AppLocale) => formatUiText(notice!.text, { locale,
      t: (key, values) => translate(locale, key, values), formatNumber: String });
    expect(say('en')).toBe('Off season in Kos: scooters are back in spring');
    expect(say('de')).toBe('Saisonpause in Kos: Scooter wieder im Frühling');
    expect(say('fr')).toBe('Pause saisonnière à Kos\u00a0: retour des trottinettes au printemps');
    expect(say('it')).toBe('Pausa stagionale a Kos: monopattini di nuovo in primavera');
    expect(say('nb')).toBe('Kos: sesongpause, elsparkesyklene er tilbake til våren');
    expect(say('nl')).toBe('Seizoenspauze in Kos: deelsteps terug in het voorjaar');
    expect(say('pt')).toBe('Pausa sazonal em Kos: trotinetes de volta na primavera');
    expect(say('es')).toBe('Pausa de temporada en Kos: los patinetes vuelven en primavera');
    expect(say('is')).toBe('Kos: árstíðabundið hlé, rafskúturnar koma aftur í vor');
  });

  it('is named in the answers as a closed season while the feed lists nothing, for the apps that read no such end', () => {
    const answer = (vehicles: FeedSnapshot['vehicles'], now = january) => querySnapshot({ version: 1, updatedAt: now,
      feeds: [{ id: 'greece:hoppy_gr_kos', source: 'greece' as FeedSnapshot['source'], provider: 'hoppy',
        coverage: [{ south: 36.8666, west: 27.174, north: 36.9192, east: 27.3618 }], vehicles,
        observedAt: now - 60_000, attemptedAt: now - 60_000, stale: false, failed: false, skipped: false }],
      overview: { generatedAt: now, feedIds: [], cities: [] } },
    { bounds: { south: 36.88, west: 27.27, north: 36.91, east: 27.31 }, minBattery: 0 }, 16, now);
    expect(answer([]).meta).toMatchObject({ seasonOver: ['greece:hoppy_gr_kos'], failedSources: [], partial: false });
    const back = answer([{ vehicle_id: 'kos-1', lat: 36.8938, lng: 27.2877, provider: 'hoppy', battery: 80, range_m: null,
      distance_m: null, deep_link: null }]);
    expect(back.vehicles).toHaveLength(1);
    expect(back.meta.seasonOver).toBeUndefined();
    expect(answer([], Date.parse('2027-05-02T12:00:00Z')).meta.seasonOver).toBeUndefined();
  });

  it('is told by a chip for its first month, with no day or streets to wait for', () => {
    const kos = REGIONAL_SCOOTER_CITIES.find(city => city.id === 'gr:Kos')!;
    expect(providersOnBreak(kos, Date.parse('2026-11-10T12:00:00Z'))).toEqual([{ provider: 'hoppy', city: 'Kos' }]);
    expect(providersOnBreak(kos, Date.parse('2026-12-22T12:00:00Z'))).toEqual([]);
  });
});

describe('a night ban', () => {
  it('curfews a feed while it holds at every area of it, or at the one its operator closes them all for', () => {
    // Dott in Trondheim: Friday 16 October 2026 at 23:30, Saturday at 05:00, and Monday at 23:30.
    expect(feedCurfewed('norway:dott_no_trondheim', Date.parse('2026-10-16T21:30:00Z'))).toBe(true);
    expect(feedCurfewed('norway:dott_no_trondheim', Date.parse('2026-10-17T03:00:00Z'))).toBe(false);
    expect(feedCurfewed('norway:dott_no_trondheim', Date.parse('2026-10-12T21:30:00Z'))).toBe(false);
    // Stjørdal, next door, bans no night.
    expect(feedCurfewed('norway:dott_no_stjordal', Date.parse('2026-10-16T21:30:00Z'))).toBe(false);
    // Kristiansand bans 00:00–05:00 after Friday and Saturday, Vennesla 00:00–04:00 every night: Voi closes both for
    // Kristiansand's ban, and neither for Vennesla's alone.
    expect(feedCurfewed('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-16T22:30:00Z'))).toBe(true);
    expect(feedCurfewed('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-17T02:30:00Z'))).toBe(true);
    expect(feedCurfewed('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-17T03:00:00Z'))).toBe(false);
    expect(feedCurfewed('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-13T22:30:00Z'))).toBe(false);
    // Sandnes bans none, though Stavanger does, before holidays too: Voi closes both, Ryde neither.
    for (const [night, closed] of [['2026-10-16T22:30:00Z', true], ['2026-10-17T03:00:00Z', false], ['2026-10-14T22:30:00Z', false],
      ['2026-12-25T00:30:00Z', true], ['2026-12-25T04:00:00Z', false], ['2027-01-01T01:07:00Z', true], ['2026-12-31T01:07:00Z', false]] as const) {
      expect(feedCurfewed('norway:voi_no_stavanger_sandnes', Date.parse(night)), night).toBe(closed);
      expect(feedCurfewed('norway:ryde_no_stavanger', Date.parse(night)), night).toBe(false);
    }
    expect(feedCurfewed('national:voiscooters.com', Date.parse('2026-10-16T22:30:00Z'))).toBe(false);
  });

  it('ends for a feed when the first ban in force at one of its areas ends', () => {
    // Bergen's central Lime group: its ban holds after Friday, until 05:00, but not after Wednesday.
    expect(feedCurfewEnds('norway:lime_no_app_bergen_014', Date.parse('2026-10-31T00:00:00Z'))).toBe(Date.parse('2026-10-31T04:00:00Z'));
    expect(feedCurfewEnds('norway:lime_no_app_bergen_014', Date.parse('2026-10-29T00:24:00Z'))).toBeUndefined();
    // Vennesla's ends at 04:00 every night, Kristiansand's at 05:00 after Friday: the first, then the other.
    expect(feedCurfewEnds('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-16T22:30:00Z'))).toBe(Date.parse('2026-10-17T02:00:00Z'));
    expect(feedCurfewEnds('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-17T02:30:00Z'))).toBe(Date.parse('2026-10-17T03:00:00Z'));
    expect(feedCurfewEnds('norway:voi_no_kristiansand_vennesla', Date.parse('2026-10-13T22:30:00Z'))).toBe(Date.parse('2026-10-14T02:00:00Z'));
    expect(feedCurfewEnds('national:voiscooters.com', Date.parse('2026-10-16T22:30:00Z'))).toBeUndefined();
  });
});

describe('a provider on a seasonal break', () => {
  const QUEBEC = town('Québec');
  const DAY = 86_400_000;

  it('is told with the day its scooters are back, the whole break, when every area of it has one', () => {
    // Bird from 16 November, Lime's Montréal area from 1 December; Lime runs in Laval all year.
    expect(providersOnBreak(town('Montréal'), NOVEMBER)).toEqual([{ provider: 'bird', city: 'Montréal', back: '2027-04-15' }]);
    expect(providersOnBreak(town('Montréal'), JANUARY)).toEqual(expect.arrayContaining([
      { provider: 'bird', city: 'Montréal', back: '2027-04-15' }, { provider: 'lime', city: 'Montréal', back: '2027-04-01' }]));
    expect(providersOnBreak(town('Montréal'), Date.parse('2027-04-10T16:00:00Z'))).toEqual([{ provider: 'bird', city: 'Montréal', back: '2027-04-15' }]);
    expect(providersOnBreak(town('Montréal'), JULY)).toEqual([]);
    // Lime, on the same feed, has scooters in Laval, where Bird never ran.
    expect(providersOnBreak(town('Laval'), JANUARY)).toEqual([]);
  });

  it('is told for the first month of a break until the streets are clear, with no day', () => {
    expect(providersOnBreak(QUEBEC, Date.parse('2026-12-15T17:00:00Z'))).toEqual([{ provider: 'spin', city: 'Québec', untilClear: true }]);
    expect(providersOnBreak(QUEBEC, Date.parse('2026-12-26T17:00:00Z'))).toHaveLength(1);
    expect(providersOnBreak(QUEBEC, Date.parse('2026-12-27T17:00:00Z'))).toEqual([]);
    expect(providersOnBreak(QUEBEC, JANUARY)).toEqual([]);
  });

  it('is told for the first month after its operator closed the season, and not where that day is unknown', () => {
    const closed = (since: number | null) => new Map([['canada:spin_quebec', since]]);
    const july = Date.parse('2026-07-20T16:00:00Z');
    // Closed by Spin itself, out of the catalog's pause: no day to give.
    expect(providersOnBreak(QUEBEC, july, closed(july - 5 * DAY))).toEqual([{ provider: 'spin', city: 'Québec' }]);
    expect(providersOnBreak(QUEBEC, july, closed(july - 31 * DAY))).toEqual([]);
    // Saved closed before the cache kept the day.
    expect(providersOnBreak(QUEBEC, july, closed(null))).toEqual([]);
  });

  it('is in the answers for a view, scooters only, of the providers that run in it', () => {
    const feed = (id: string, provider: string): FeedSnapshot => ({
      id, source: 'canada' as FeedSnapshot['source'], provider, coverage: [fixture.systems[0].bounds], vehicles: [],
      observedAt: JANUARY - 60_000, attemptedAt: JANUARY - 60_000, stale: false, failed: false, skipped: true });
    const snapshot = { version: 1 as const, updatedAt: JANUARY,
      feeds: [feed('canada:bird_montreal', 'bird'), feed('canada:lime_quebec', 'lime')],
      overview: { generatedAt: JANUARY, feedIds: [], cities: [] } };
    const bounds = { south: 45.49, west: -73.58, north: 45.51, east: -73.56 };
    const answer = querySnapshot(snapshot, { bounds, minBattery: 0 }, 16, JANUARY);
    expect(answer.meta.onBreak?.map(entry => entry.provider).sort()).toEqual(['bird', 'lime']);
    expect(answer.meta.onBreak).toContainEqual({ provider: 'bird', city: 'Montréal', back: '2027-04-15' });
    expect(querySnapshot(snapshot, { bounds, minBattery: 0, vehicleKinds: new Set(['bike']) }, 16, JANUARY).meta)
      .not.toHaveProperty('onBreak');
    expect(querySnapshot(snapshot, { bounds, minBattery: 0 }, 16, JULY).meta).not.toHaveProperty('onBreak');
  });

  it('is judged by the town at the view\'s centre, whichever boxes of its neighbours hold it too', () => {
    // The box of Bird's Mississauga area, out all winter, holds Brampton's centre, and Windsor's holds Detroit's.
    const at = Date.parse('2026-12-21T17:00:00Z');
    const onBreak = ([lat, lng]: [number, number]) => onBreakIn({ version: 1, updatedAt: at, feeds: [], overview: { generatedAt: at, feedIds: [], cities: [] } },
      { south: lat - 0.008, west: lng - 0.005, north: lat + 0.008, east: lng + 0.005 }, undefined, at, ['bird', 'lime', 'voi']);
    const birdInBrampton = [{ provider: 'bird', city: 'Brampton, ON', back: '2027-04-01' }];
    expect(onBreak([43.755, -79.78])).toEqual(birdInBrampton);
    expect(onBreak([43.6866, -79.7599])).toEqual(birdInBrampton);
    expect(onBreak([43.7155, -79.7220])).toEqual(birdInBrampton);
    expect(onBreak(town('Mississauga, ON').center)).toEqual([
      { provider: 'bird', city: 'Mississauga, ON', untilClear: true }, { provider: 'lime', city: 'Mississauga, ON', untilClear: true },
    ]);
    expect(onBreak(town('Detroit, MI').center)).toEqual([]);
    // Zürich's, and the open sea's: no town whose operators pause.
    expect(onBreak([47.3769, 8.5417])).toEqual([]);
    expect(onBreak([30, -40])).toEqual([]);
  });
});
