import { expect, it } from 'vitest';
import { createSnapshotMetrics } from './metrics';
import { createVisitorLedger } from './visitorLedger';
import { buildCityOverview, VEHICLE_MAX_AGE_MS, type FeedSnapshot, type MobilitySnapshot } from '../src/lib/scooterSnapshots';

const now = 1_800_000_000_000;
const feed = (changes: Partial<FeedSnapshot>): FeedSnapshot => ({ id: 'national:voiscooters.com', source: 'national',
  provider: 'voi', coverage: [], vehicles: [], observedAt: now - 60_000, attemptedAt: now - 30_000, stale: false,
  failed: false, skipped: false, ...changes });
const snapshot = (feeds: FeedSnapshot[]): MobilitySnapshot => ({ version: 1, updatedAt: now - 5_000, feeds,
  overview: buildCityOverview(feeds, now - 600_000) });
const sample = (text: string, line: string) => text.split('\n').find(candidate => candidate.startsWith(`${line} `))?.split(' ')[1];

it('exports the state of every attempted feed as the map sees it', () => {
  const metrics = createSnapshotMetrics('abc123');
  const vehicle: FeedSnapshot['vehicles'][number] = { provider: 'voi', lat: 47.37, lng: 8.54, battery: null, range_m: null,
    vehicle_id: null, deep_link: null, distance_m: null };
  const text = metrics.render(snapshot([
    feed({ vehicles: [vehicle, vehicle] }),
    feed({ id: 'germany:dott_de_leipzig', source: 'germany', provider: 'dott', failed: true, vehicles: [vehicle],
      observedAt: now - VEHICLE_MAX_AGE_MS - 1_000 }),
    feed({ id: 'national:lime_zurich', provider: 'lime', failed: true }),
    feed({ id: 'italy:never', source: 'italy', attemptedAt: 0, observedAt: 0 }),
    feed({ id: 'national:skipped', skipped: true }),
    feed({ id: 'sweden:qick_se_orebro', source: 'sweden', provider: 'qick' }),
  ]), now);
  const voi = 'feed="national:voiscooters.com",source="national",provider="voi"';
  const leipzig = 'feed="germany:dott_de_leipzig",source="germany",provider="dott"';
  expect(sample(text, `scootradar_feed_state{${voi},state="ok"}`)).toBe('1');
  expect(sample(text, `scootradar_feed_state{${voi},state="expired"}`)).toBe('0');
  expect(sample(text, `scootradar_feed_state{${leipzig},state="expired"}`)).toBe('1');
  expect(sample(text, 'scootradar_feed_state{feed="national:lime_zurich",source="national",provider="lime",state="failing"}')).toBe('1');
  expect(sample(text, `scootradar_feed_vehicles{${voi}}`)).toBe('2');
  expect(sample(text, `scootradar_feed_priced_vehicles{${voi}}`)).toBe('0');
  // Expired positions are not served.
  expect(sample(text, `scootradar_feed_vehicles{${leipzig}}`)).toBe('0');
  expect(sample(text, `scootradar_feed_priced_vehicles{${leipzig}}`)).toBe('0');
  expect(sample(text, `scootradar_feed_observation_timestamp_seconds{${voi}}`)).toBe(String((now - 60_000) / 1000));
  expect(sample(text, `scootradar_feed_parking_up{${leipzig}}`)).toBe('0');
  // An app map collects no parking, so it has none to miss.
  expect(sample(text, 'scootradar_feed_state{feed="sweden:qick_se_orebro",source="sweden",provider="qick",state="ok"}')).toBe('1');
  expect(text).not.toContain('scootradar_feed_parking_up{feed="sweden:qick_se_orebro"');
  expect(text).not.toContain('italy:never');
  expect(text).not.toContain('national:skipped');
  expect(sample(text, 'scootradar_build_info{version="abc123"}')).toBe('1');
  expect(sample(text, 'scootradar_snapshot_updated_timestamp_seconds')).toBe(String((now - 5_000) / 1000));
});

it('says which feeds are in their seasonal pause, for the feed-stopped alert to ignore', () => {
  const asked: number[] = [];
  const metrics = createSnapshotMetrics('abc123', { paused: (id, at) => {
    asked.push(at);
    return id === 'canada:bird_montreal';
  } });
  const text = metrics.render(snapshot([feed({}), feed({ id: 'canada:bird_montreal', source: 'canada' as FeedSnapshot['source'], provider: 'bird',
    failed: true, observedAt: now - VEHICLE_MAX_AGE_MS - 1_000 })]), now);
  expect(sample(text, 'scootradar_feed_paused{feed="canada:bird_montreal",source="canada",provider="bird"}')).toBe('1');
  expect(sample(text, 'scootradar_feed_paused{feed="national:voiscooters.com",source="national",provider="voi"}')).toBe('0');
  expect(asked.every(at => at === now)).toBe(true);
  // No catalog feed pauses today.
  expect(createSnapshotMetrics().render(snapshot([feed({})]), now)).toContain(
    'scootradar_feed_paused{feed="national:voiscooters.com",source="national",provider="voi"} 0');
});

it('counts a catalog feed whose operator lists nothing as empty, but not an inactive Swiss system', () => {
  const metrics = createSnapshotMetrics('abc123', { paused: id => id === 'canada:bird_ca_ottawa' });
  const text = metrics.render(snapshot([
    feed({}),
    // Bird's town with no scooter and no time, and Dott's paused region, are skipped.
    feed({ id: 'canada:bird_ca_saskatoon', source: 'canada' as FeedSnapshot['source'], provider: 'bird', skipped: true }),
    feed({ id: 'canada:bird_ca_ottawa', source: 'canada' as FeedSnapshot['source'], provider: 'bird', skipped: true }),
    feed({ id: 'uk:beryl_gb_brighton', source: 'uk' as FeedSnapshot['source'], provider: 'beryl' }),
    // sharedmobility.ch still lists Bird in Biel, which sent its last position long ago.
    feed({ id: 'national:bird-biel', provider: 'bird', skipped: true }),
    // Lime's group standing by for its national feed asks Lime for nothing.
    feed({ id: 'switzerland:lime_ch_app_zurich_004', source: 'switzerland' as FeedSnapshot['source'], provider: 'lime', skipped: true }),
    feed({ id: 'switzerland:lime_ch_app_kloten_000', source: 'switzerland' as FeedSnapshot['source'], provider: 'lime', skipped: true }),
  ]), now);
  const saskatoon = 'feed="canada:bird_ca_saskatoon",source="canada",provider="bird"';
  expect(sample(text, `scootradar_feed_vehicles{${saskatoon}}`)).toBe('0');
  expect(sample(text, `scootradar_feed_paused{${saskatoon}}`)).toBe('0');
  expect(sample(text, 'scootradar_feed_paused{feed="canada:bird_ca_ottawa",source="canada",provider="bird"}')).toBe('1');
  // A skipped feed has no state.
  expect(sample(text, `scootradar_feed_state{${saskatoon},state="ok"}`)).toBeUndefined();
  expect(sample(text, `scootradar_feed_info{${saskatoon},country="Canada"}`)).toBe('1');
  expect(text).toContain('scootradar_feed_info{feed="uk:beryl_gb_brighton",source="uk",provider="beryl",country="United Kingdom"} 1\n');
  expect(sample(text, 'scootradar_feed_info{feed="national:voiscooters.com",source="national",provider="voi",country="Switzerland"}')).toBe('1');
  expect(text).not.toContain('national:bird-biel');
  expect(text).not.toContain('lime_ch_app_zurich');
  expect(sample(text, 'scootradar_feed_vehicles{feed="switzerland:lime_ch_app_kloten_000",source="switzerland",provider="lime"}')).toBe('0');
});

it('renders just the counters for the scrape of each container, computing no gauge', () => {
  const metrics = createSnapshotMetrics('abc123', { curfewed: () => { throw new Error('a gauge was computed'); },
    upstreamCache: () => ({ entries: 3, capacity: 10, evictions: 1 }) });
  metrics.recordCollection({ id: 'national:voiscooters.com', source: 'national', provider: 'voi' }, false, 0.25);
  metrics.recordRequest('/api/scooters', 200, 0.01);
  const text = metrics.render(snapshot([feed({})]), now, true);
  expect(sample(text, 'scootradar_feed_collections_total{feed="national:voiscooters.com",source="national",provider="voi",outcome="ok"}')).toBe('1');
  expect(sample(text, 'scootradar_http_requests_total{route="/api/scooters",status="200"}')).toBe('1');
  expect(sample(text, 'scootradar_upstream_cache_evictions_total')).toBe('1');
  expect(text).toContain('process_cpu_seconds_total ');
  const types = text.split('\n').filter(line => line.startsWith('# TYPE ')).map(line => line.split(' ')[3]);
  expect(new Set(types)).toEqual(new Set(['counter', 'histogram', 'summary']));
});

it('buckets visitors by the Lime refreshes they set off in each quarter hour', () => {
  const metrics = createSnapshotMetrics();
  const quarter = 15 * 60_000;
  const start = Math.floor(now / quarter) * quarter;
  metrics.recordLimeWakes('a', 2, start);
  metrics.recordLimeWakes('a', 1, start + quarter - 1);
  metrics.recordLimeWakes('b', 1, start + 60_000);
  metrics.recordLimeWakes('c', 0, start + 60_000);
  // The next quarter starts afresh: a's 20 refreshes there are counted when it closes.
  metrics.recordLimeWakes('a', 20, start + quarter);
  const text = metrics.render(undefined, start + quarter);
  expect(sample(text, 'scootradar_lime_wake_clients_total{refreshes="1"}')).toBe('1');
  expect(sample(text, 'scootradar_lime_wake_clients_total{refreshes="2-3"}')).toBe('1');
  expect(sample(text, 'scootradar_lime_wakes_total{refreshes="2-3"}')).toBe('3');
  expect(sample(text, 'scootradar_lime_wake_clients_total{refreshes="16+"}')).toBe('0');
  const later = metrics.render(undefined, start + 2 * quarter, true);
  expect(sample(later, 'scootradar_lime_wake_clients_total{refreshes="16+"}')).toBe('1');
  expect(sample(later, 'scootradar_lime_wakes_total{refreshes="16+"}')).toBe('20');
  // A render begun before then, ending after a wake of the new quarter, leaves the quarter open: two scrapes can
  // render at once (chunks).
  metrics.recordLimeWakes('d', 1, start + 2 * quarter + 1_000);
  const begunBefore = metrics.render(undefined, start + 2 * quarter - 1_000, true);
  expect(sample(begunBefore, 'scootradar_lime_wake_clients_total{refreshes="1"}')).toBe('1');
  const next = metrics.render(undefined, start + 3 * quarter, true);
  expect(sample(next, 'scootradar_lime_wake_clients_total{refreshes="1"}')).toBe('2');
});

it('renders in parts that make the same text, each family of the feeds\' gauges apart', () => {
  const metrics = createSnapshotMetrics('abc123', { upstreamCache: () => ({ entries: 3, capacity: 10, evictions: 1 }) });
  const feeds = [feed({}), feed({ id: 'germany:dott_de_leipzig', source: 'germany', provider: 'dott' })];
  metrics.recordCollection(feeds[0], false, 0.25);
  // The process's own figures change from one render to the next.
  const steady = (text: string) => text.split('\n').filter(line => !/^(# (HELP|TYPE) )?(process|nodejs)_/.test(line)).join('\n');
  for (const countersOnly of [false, true]) {
    const parts = [...metrics.chunks(snapshot(feeds), now, countersOnly)];
    expect(steady(parts.join(''))).toBe(steady(metrics.render(snapshot(feeds), now, countersOnly)));
    for (const part of parts.filter(Boolean)) expect(part.endsWith('\n')).toBe(true);
    if (!countersOnly) {
      expect(parts.length).toBeGreaterThan(10);
      const state = parts.find(part => part.startsWith('# HELP scootradar_feed_state '))!;
      expect(state.split('\n').filter(line => line && !line.startsWith('#'))).toHaveLength(2 * 3);
    }
  }
});

it('exports the visitors by requests and areas, counters to each container and the last quarter hour as gauges', () => {
  const visitors = createVisitorLedger();
  const metrics = createSnapshotMetrics('abc123', { visitors: at => visitors.counts(at) });
  const quarter = 15 * 60_000;
  const start = Math.floor(now / quarter) * quarter;
  const view = (index: number) => ({ south: 47.36, west: 8.53 + index, north: 47.38, east: 8.56 + index });
  for (let index = 0; index < 40; index++) visitors.record('192.0.2.1', view(index), 16, start);
  visitors.record('192.0.2.2', view(0), 16, start);
  metrics.recordLoweredZoom();
  // Our own scripts' sweep, by their token: counted apart from the riders'.
  for (let index = 0; index < 34; index++) visitors.record('192.0.2.3', view(index), 16, start, 'verified', 'browser', 'none', true);
  metrics.recordLoweredZoom(true);
  const counters = metrics.render(undefined, start + quarter, true);
  expect(sample(counters, 'scootradar_own_checks_total{kind="requests"}')).toBe('34');
  expect(sample(counters, 'scootradar_own_checks_total{kind="uncollected"}')).toBe('2');
  expect(sample(counters, 'scootradar_own_checks_total{kind="sweeps"}')).toBe('1');
  expect(sample(counters, 'scootradar_own_checks_total{kind="zoom_lowered"}')).toBe('1');
  expect(sample(counters, 'scootradar_visitors_total{requests="16-60"}')).toBe('1');
  expect(sample(counters, 'scootradar_visitors_total{requests="1-15"}')).toBe('1');
  expect(sample(counters, 'scootradar_visitor_areas_total{areas="32-63"}')).toBe('1');
  expect(sample(counters, 'scootradar_visitor_areas_total{areas="1"}')).toBe('1');
  expect(sample(counters, 'scootradar_unwatched_requests_total')).toBe('8');
  expect(sample(counters, 'scootradar_scooter_zoom_lowered_total')).toBe('1');
  expect(counters).not.toContain('scootradar_visitor_max_');
  const gauges = metrics.render(undefined, start + quarter);
  expect(sample(gauges, 'scootradar_visitor_max_requests')).toBe('40');
  expect(sample(gauges, 'scootradar_visitor_max_areas')).toBe('40');
});

it('exports the requests by client, the visitors of each closed day by quarter hours, and those past the allowance', () => {
  const visitors = createVisitorLedger();
  const metrics = createSnapshotMetrics('abc123', { visitors: at => visitors.counts(at) });
  const quarter = 15 * 60_000;
  const day = 24 * 60 * quarter / 15;
  const start = Math.floor(now / day) * day;
  const view = { south: 47.36, west: 8.53, north: 47.38, east: 8.56 };
  for (let index = 0; index < 10; index++) visitors.record('192.0.2.1', view, 16, start + index * quarter, 'app');
  visitors.record('192.0.2.2', view, 16, start, 'verified');
  visitors.record('192.0.2.3', view, 16, start, 'other');
  const today = metrics.render(undefined, start + 9 * quarter);
  expect(sample(today, 'scootradar_scooter_requests_by_client_total{client="app"}')).toBe('10');
  expect(sample(today, 'scootradar_scooter_requests_by_client_total{client="verified"}')).toBe('1');
  expect(sample(today, 'scootradar_scooter_requests_by_client_total{client="other"}')).toBe('1');
  expect(sample(today, 'scootradar_scooter_requests_by_client_total{client="map"}')).toBe('0');
  expect(sample(today, 'scootradar_past_allowance_requests_total')).toBe('2');
  expect(sample(today, 'scootradar_held_requests_total{reason="allowance"}')).toBe('0');
  expect(sample(today, 'scootradar_held_requests_total{reason="daily"}')).toBe('0');
  expect(sample(today, 'scootradar_held_requests_total{reason="hourly"}')).toBe('0');
  expect(sample(today, 'scootradar_held_requests_total{reason="referrer"}')).toBe('0');
  expect(sample(today, 'scootradar_pass_required_total')).toBe('0');
  expect(sample(today, 'scootradar_scooter_requests_by_referrer_total{agent="browser",referrer="none"}')).toBe('0');
  expect(sample(today, 'scootradar_visitor_max_quarter_hours')).toBe('10');
  expect(sample(today, 'scootradar_visitor_days_total{client="unverified",quarter_hours="9-15"}')).toBe('0');
  const counters = metrics.render(undefined, start + day, true);
  expect(sample(counters, 'scootradar_visitor_days_total{client="unverified",quarter_hours="9-15"}')).toBe('1');
  expect(sample(counters, 'scootradar_visitor_days_total{client="verified",quarter_hours="1"}')).toBe('1');
  // The client that collects nothing keeps no quarter hour.
  expect(sample(counters, 'scootradar_visitor_days_total{client="unverified",quarter_hours="1"}')).toBe('0');
  expect(counters).not.toContain('scootradar_visitor_max_quarter_hours');
});

it('counts collections from zero by outcome, and requests by route and status', () => {
  const metrics = createSnapshotMetrics();
  const voi = { id: 'national:voiscooters.com', source: 'national', provider: 'voi' };
  metrics.recordCollection(voi, false, 0.25);
  metrics.recordCollection(voi, false, 0.5);
  metrics.recordRequest('/api/scooters', 200, 0.01);
  metrics.recordRequest('/api/scooters', 429, 0.002);
  metrics.recordRequest('/api/scooters', 200, 0.03);
  const text = metrics.render(undefined, now);
  const labels = 'feed="national:voiscooters.com",source="national",provider="voi"';
  expect(sample(text, `scootradar_feed_collections_total{${labels},outcome="ok"}`)).toBe('2');
  expect(sample(text, `scootradar_feed_collections_total{${labels},outcome="failed"}`)).toBe('0');
  expect(sample(text, `scootradar_feed_collection_duration_seconds_sum{${labels}}`)).toBe('0.75');
  expect(sample(text, `scootradar_feed_collection_duration_seconds_count{${labels}}`)).toBe('2');
  expect(sample(text, 'scootradar_http_requests_total{route="/api/scooters",status="200"}')).toBe('2');
  expect(sample(text, 'scootradar_http_requests_total{route="/api/scooters",status="429"}')).toBe('1');
  // From the start, for the Geoapify alert to have a series to read.
  expect(sample(text, 'scootradar_geoapify_requests_total{version="local"}')).toBe('0');
  expect(sample(text, 'scootradar_http_request_duration_seconds_count{route="/api/scooters"}')).toBe('3');
  expect(sample(text, 'scootradar_snapshot_updated_timestamp_seconds')).toBeUndefined();
});

it('times the refreshes requests ask for, from the first request to their start, first scooters and end, counters to each container', () => {
  const metrics = createSnapshotMetrics('abc123');
  const lime = { id: 'germany:lime_de_app_augsburg_001', source: 'germany', provider: 'lime' };
  const voi = { id: 'national:voiscooters.com', source: 'national', provider: 'voi' };
  // A Lime group with nothing live to show, asked twice while it waits for its account's slot.
  metrics.recordRefreshAsked(lime, true, true, now);
  metrics.recordRefreshAsked(lime, true, true, now + 2_000);
  metrics.recordRefreshStarted(lime.id, now + 4_000);
  metrics.recordRefreshProgress(lime.id, now + 1_000, 0);
  metrics.recordRefreshProgress(lime.id, now + 6_000);
  metrics.recordRefreshProgress(lime.id, now + 9_000);
  metrics.recordRefreshEnded(lime.id, false, now + 40_000);
  // A feed still shown, joining a collection under way, which fails; and one nobody asked for.
  metrics.recordRefreshAsked(voi, false, false, now);
  metrics.recordRefreshEnded(voi.id, true, now + 1_000);
  metrics.recordRefreshStarted('national:other', now);
  metrics.recordRefreshEnded('national:other', false, now + 1_000);
  const text = metrics.render(snapshot([]), now + 41_000, true);
  const cold = 'provider="lime",map="app",kind="cold"';
  expect(sample(text, `scootradar_refreshes_total{${cold},outcome="ok"}`)).toBe('1');
  expect(sample(text, 'scootradar_refreshes_total{provider="voi",map="feed",kind="warm",outcome="failed"}')).toBe('1');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="start",le="3"}`)).toBe('0');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="start",le="5"}`)).toBe('1');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="first",le="5"}`)).toBe('0');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="first",le="7.5"}`)).toBe('1');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="done",le="30"}`)).toBe('0');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="done",le="45"}`)).toBe('1');
  expect(sample(text, `scootradar_refresh_seconds_bucket{${cold},phase="done",le="+Inf"}`)).toBe('1');
  expect(sample(text, `scootradar_refresh_seconds_sum{${cold},phase="done"}`)).toBe('40');
  expect(sample(text, `scootradar_refresh_seconds_count{${cold},phase="done"}`)).toBe('1');
  expect(text).not.toContain('provider="voi",map="feed",kind="warm",phase');
});

it('counts a refresh nobody asks for any more as abandoned without timing it, and times one asked for again from the new request', () => {
  // A Lime group a visitor panned past, whose watch lapsed before its collection started: a first view all
  // the same, which did not start within 15 seconds, but whose start 20 minutes later as an idle sweep is no
  // visitor's wait.
  const metrics = createSnapshotMetrics('abc123');
  const lime = { id: 'germany:lime_de_app_augsburg_001', source: 'germany', provider: 'lime' };
  const cold = 'provider="lime",map="app",kind="cold"';
  metrics.recordRefreshAsked(lime, true, true, now);
  metrics.recordRefreshLapsed(lime.id);
  metrics.recordRefreshStarted(lime.id, now + 20 * 60_000);
  metrics.recordRefreshEnded(lime.id, false, now + 21 * 60_000);
  const lapsed = metrics.render(snapshot([]), now + 22 * 60_000, true);
  expect(sample(lapsed, `scootradar_refreshes_total{${cold},outcome="abandoned"}`)).toBe('1');
  expect(sample(lapsed, `scootradar_refreshes_total{${cold},outcome="ok"}`)).toBeUndefined();
  expect(lapsed).not.toContain(`scootradar_refresh_seconds_count{${cold},phase="start"}`);
  // Asked for again after its watch lapsed, it is timed from that request.
  metrics.recordRefreshAsked(lime, true, true, now + 30 * 60_000);
  metrics.recordRefreshLapsed('germany:lime_de_app_augsburg_002');
  metrics.recordRefreshStarted(lime.id, now + 30 * 60_000 + 2_000);
  metrics.recordRefreshEnded(lime.id, false, now + 30 * 60_000 + 10_000);
  const asked = metrics.render(snapshot([]), now + 31 * 60_000, true);
  expect(sample(asked, `scootradar_refreshes_total{${cold},outcome="ok"}`)).toBe('1');
  expect(sample(asked, `scootradar_refresh_seconds_sum{${cold},phase="start"}`)).toBe('2');
  // A feed that lapses without a request having asked for it, as a late idle feed, is no first view.
  expect(sample(asked, `scootradar_refreshes_total{${cold},outcome="abandoned"}`)).toBe('1');
  // Every cold view asked for has an outcome: ok, failed or abandoned.
  const voi = { id: 'national:voiscooters.com', source: 'national', provider: 'voi' };
  metrics.recordRefreshAsked(voi, false, true, now + 40 * 60_000);
  metrics.recordRefreshEnded(voi.id, true, now + 40 * 60_000 + 3_000);
  metrics.recordRefreshAsked({ ...voi, id: 'national:voi_other' }, false, true, now + 40 * 60_000);
  metrics.recordRefreshLapsed('national:voi_other');
  const all = metrics.render(snapshot([]), now + 41 * 60_000, true);
  const voiCold = 'provider="voi",map="feed",kind="cold"';
  expect(sample(all, `scootradar_refreshes_total{${voiCold},outcome="failed"}`)).toBe('1');
  expect(sample(all, `scootradar_refreshes_total{${voiCold},outcome="abandoned"}`)).toBe('1');
  expect(all).not.toContain(`scootradar_refresh_seconds_count{${voiCold}`);
});

it('counts the scooters with a price, and the plans fetched again for plans scooters named', () => {
  const vehicle: FeedSnapshot['vehicles'][number] = { provider: 'lime', lat: 47.37, lng: 8.54, battery: null, range_m: null,
    vehicle_id: null, deep_link: null, distance_m: null };
  const priced = { ...vehicle, pricing: { currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 49 } };
  const metrics = createSnapshotMetrics('abc123', { planRefreshes: () => ({ listed: 3, unlisted: 1 }) });
  const text = metrics.render(snapshot([feed({ id: 'national:lime_zurich', provider: 'lime', vehicles: [priced, vehicle, priced] })]), now);
  const lime = 'feed="national:lime_zurich",source="national",provider="lime"';
  expect(sample(text, `scootradar_feed_vehicles{${lime}}`)).toBe('3');
  expect(sample(text, `scootradar_feed_priced_vehicles{${lime}}`)).toBe('2');
  expect(sample(text, 'scootradar_pricing_plan_refreshes_total{outcome="listed"}')).toBe('3');
  expect(sample(text, 'scootradar_pricing_plan_refreshes_total{outcome="unlisted"}')).toBe('1');
});

it('counts the stops of Voi\'s NRW feeds its rider map stood in for and their calls, and whether one stands in now', () => {
  const metrics = createSnapshotMetrics('abc123', { voiFallback: () => [
    { feed: 'germany:voi_de_koeln', active: true, stops: 2, calls: 7 }, { feed: 'germany:voi_de_essen', active: false, stops: 0, calls: 0 }] });
  const text = metrics.render(snapshot([]), now);
  expect(sample(text, 'scootradar_voi_fallback_stops_total{feed="germany:voi_de_koeln"}')).toBe('2');
  expect(sample(text, 'scootradar_voi_fallback_calls_total{feed="germany:voi_de_koeln"}')).toBe('7');
  expect(sample(text, 'scootradar_voi_fallback_active{feed="germany:voi_de_koeln"}')).toBe('1');
  expect(sample(text, 'scootradar_voi_fallback_stops_total{feed="germany:voi_de_essen"}')).toBe('0');
  // The scrape of each container keeps the counters alone.
  const counters = metrics.render(snapshot([]), now, true);
  expect(sample(counters, 'scootradar_voi_fallback_calls_total{feed="germany:voi_de_koeln"}')).toBe('7');
  expect(counters).not.toContain('scootradar_voi_fallback_active');
});

it('counts the bikes beside the scooters apart, out of the scooters the feed-empty alert counts', () => {
  const vehicle: FeedSnapshot['vehicles'][number] = { provider: 'lime', lat: 47.37, lng: 8.54, battery: null, range_m: null,
    vehicle_id: null, deep_link: null, distance_m: null };
  const pricing = { currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 49 };
  const bike = { ...vehicle, vehicle_type: 'ebike', pricing };
  const text = createSnapshotMetrics('abc123').render(snapshot([feed({ id: 'national:lime_zurich', provider: 'lime',
    vehicles: [vehicle, bike, { ...bike, vehicle_type: 'bike' }] })]), now);
  const lime = 'feed="national:lime_zurich",source="national",provider="lime"';
  expect(sample(text, `scootradar_feed_vehicles{${lime}}`)).toBe('1');
  expect(sample(text, `scootradar_feed_priced_vehicles{${lime}}`)).toBe('0');
  expect(sample(text, `scootradar_feed_bikes{${lime}}`)).toBe('2');
});

it('counts a feed of bikes alone for its bikes, and gives the feed-empty alert no scooters to find missing', () => {
  const bike: FeedSnapshot['vehicles'][number] = { provider: 'lyft', lat: 37.77, lng: -122.42, battery: 80, range_m: null,
    vehicle_id: null, deep_link: null, distance_m: null, vehicle_type: 'ebike' };
  // Lime's rider map in Barcelona, a region of its e-bikes alone, is one too, group by group, and Voi's zone in Dresden.
  const text = createSnapshotMetrics('abc123').render(snapshot([feed({ id: 'us:lyft_us_san_francisco', source: 'us', provider: 'lyft',
    vehicles: [bike, bike] }), feed({ id: 'spain:lime_es_app_barcelona_000', source: 'spain', provider: 'lime',
    vehicles: [{ ...bike, provider: 'lime' }, { ...bike, provider: 'lime' }] }), feed({ id: 'germany:voi_de_app_384', source: 'germany',
    provider: 'voi', vehicles: [{ ...bike, provider: 'voi' }, { ...bike, provider: 'voi' }] })]), now);
  for (const labels of ['feed="us:lyft_us_san_francisco",source="us",provider="lyft"',
    'feed="spain:lime_es_app_barcelona_000",source="spain",provider="lime"', 'feed="germany:voi_de_app_384",source="germany",provider="voi"']) {
    expect(sample(text, `scootradar_feed_bikes{${labels}}`)).toBe('2');
    expect(sample(text, `scootradar_feed_state{${labels},state="ok"}`)).toBe('1');
    expect(sample(text, `scootradar_feed_vehicles{${labels}}`)).toBeUndefined();
    expect(sample(text, `scootradar_feed_priced_vehicles{${labels}}`)).toBeUndefined();
  }
});

it('counts a feed collected again from its new list, and labels it anew when its provider changes', () => {
  const metrics = createSnapshotMetrics('abc123');
  const vehicle: FeedSnapshot['vehicles'][number] = { provider: 'voi', lat: 47.37, lng: 8.54, battery: null, range_m: null,
    vehicle_id: null, deep_link: null, distance_m: null };
  const voi = 'feed="national:voiscooters.com",source="national",provider="voi"';
  expect(sample(metrics.render(snapshot([feed({ vehicles: [vehicle] })]), now), `scootradar_feed_vehicles{${voi}}`)).toBe('1');
  const again = [vehicle, { ...vehicle, pricing: { currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: 49 } },
    { ...vehicle, vehicle_type: 'ebike' as const }];
  const text = metrics.render(snapshot([feed({ vehicles: again })]), now);
  expect(sample(text, `scootradar_feed_vehicles{${voi}}`)).toBe('2');
  expect(sample(text, `scootradar_feed_priced_vehicles{${voi}}`)).toBe('1');
  expect(sample(text, `scootradar_feed_bikes{${voi}}`)).toBe('1');
  // The same list, once its positions have expired, counts none.
  const expired = metrics.render(snapshot([feed({ vehicles: again, observedAt: now - VEHICLE_MAX_AGE_MS - 1_000 })]), now);
  expect(sample(expired, `scootradar_feed_vehicles{${voi}}`)).toBe('0');
  const renamed = metrics.render(snapshot([feed({ provider: 'tier', vehicles: again })]), now);
  expect(sample(renamed, 'scootradar_feed_vehicles{feed="national:voiscooters.com",source="national",provider="tier"}')).toBe('2');
  expect(renamed).not.toContain('provider="voi"');
});

it('escapes label values', () => {
  const text = createSnapshotMetrics('a"b\\c\nd').render(undefined, now);
  expect(text).toContain('scootradar_build_info{version="a\\"b\\\\c\\nd"} 1');
});

it('stops counting a feed retired from the catalog', () => {
  const metrics = createSnapshotMetrics();
  metrics.recordCollection({ id: 'national:retired', source: 'national', provider: 'voi' }, true, 1);
  metrics.recordCollection({ id: 'national:voiscooters.com', source: 'national', provider: 'voi' }, false, 1);
  const text = metrics.render(snapshot([feed({})]), now);
  expect(text).toContain('feed="national:voiscooters.com"');
  expect(text).not.toContain('national:retired');
});

it('judges feeds by their cadence and shows what the cadence costs', () => {
  const requests = { status: 12, metadata: 3 };
  const metrics = createSnapshotMetrics('abc123', {
    cadence: { fastSince: id => id.startsWith('national:') ? 0 : undefined, idleExpiryMs: 30 * 60_000 },
    cadenceModes: () => ({ always: 20, watched: 2, idle: 150 }),
    upstreamRequests: () => requests,
    limeAccountRequests: () => [{ account: 'primary', status: 4, metadata: 1, lent: 3, throttled: 2 }, { account: 'second', status: 0, metadata: 0, lent: 0, throttled: 0 }],
    limeAddressHeld: () => ({ requests: 7, ms: 12_345 }),
    ridemoviUnknownTypes: () => new Map([['E2', 3]]),
    feedFieldsUnread: () => [{ reader: 'gbfs/vehicle_types', field: 'data.vehicle_types[].eco_label', hosts: 4 }],
    upstreamCache: () => ({ entries: 1_900, capacity: 2_322, evictions: 4 }),
    mapChecks: () => ({ at: now - 60_000, heaps: [{ feed: 'us:veo_us_rochester', provider: 'veo', vehicles: 60, heap: 40 }], openOnNothing: [{ town: 'cl:Santiago', vehicles: 900 }] }),
    zoneEdges: () => [{ feed: 'us:gcoo_us_arlington', edges: 2, doubted: 0 }, { feed: 'germany:dott_de_cologne', edges: 0, doubted: 1 }],
  });
  metrics.recordCollectionStart('idle');
  metrics.recordCollectionStart('wake');
  metrics.recordCollectionStart('idle');
  metrics.recordWait(true);
  const lyon = 'feed="france:dott_fr_lyon",source="france",provider="dott"';
  const text = metrics.render(snapshot([
    // Idle, collected 12 minutes ago with positions 9 minutes old then.
    feed({ id: 'france:dott_fr_lyon', source: 'france', provider: 'dott', observedAt: now - 21 * 60_000,
      attemptedAt: now - 12 * 60_000, collectedAt: now - 12 * 60_000,
      parking: { locations: [], observedAt: now - 12 * 60_000, stale: false } }),
    feed({ observedAt: now - VEHICLE_MAX_AGE_MS - 1_000, collectedAt: now - 60_000 }),
  ]), now);
  expect(sample(text, `scootradar_feed_state{${lyon},state="ok"}`)).toBe('1');
  expect(sample(text, `scootradar_feed_parking_up{${lyon}}`)).toBe('1');
  expect(sample(text, 'scootradar_feed_state{feed="national:voiscooters.com",source="national",provider="voi",state="expired"}')).toBe('1');
  expect(sample(text, 'scootradar_feeds_by_cadence{cadence="idle"}')).toBe('150');
  expect(sample(text, 'scootradar_collections_started_total{reason="idle"}')).toBe('2');
  expect(sample(text, 'scootradar_collections_started_total{reason="wake"}')).toBe('1');
  expect(sample(text, 'scootradar_request_waits_total{outcome="collected"}')).toBe('1');
  expect(sample(text, 'scootradar_request_waits_total{outcome="timeout"}')).toBe('0');
  expect(sample(text, 'scootradar_upstream_requests_total{kind="status"}')).toBe('12');
  expect(sample(text, 'scootradar_lime_account_requests_total{account="primary",kind="status"}')).toBe('4');
  expect(sample(text, 'scootradar_lime_account_requests_total{account="primary",kind="metadata"}')).toBe('1');
  expect(sample(text, 'scootradar_lime_account_requests_total{account="second",kind="status"}')).toBe('0');
  expect(sample(text, 'scootradar_lime_account_lent_requests_total{account="primary"}')).toBe('3');
  expect(sample(text, 'scootradar_lime_account_lent_requests_total{account="second"}')).toBe('0');
  // Lime's 429s by the account that made the call, idle accounts at zero.
  expect(sample(text, 'scootradar_lime_account_throttled_total{account="primary"}')).toBe('2');
  expect(sample(text, 'scootradar_lime_account_throttled_total{account="second"}')).toBe('0');
  // The calls the address's fifty in ten seconds held though their account had a turn, and for how long.
  expect(sample(text, 'scootradar_lime_address_held_total')).toBe('7');
  expect(sample(text, 'scootradar_lime_address_held_seconds_total')).toBe('12.345');
  // RideMovi's vehicles of a type the cache does not know, left off the map.
  expect(sample(text, 'scootradar_ridemovi_unknown_vehicles_total{type="E2"}')).toBe('3');
  expect(sample(text, 'scootradar_feed_field_unread{reader="gbfs/vehicle_types",field="data.vehicle_types[].eco_label"}')).toBe('4');
  // What a rider would see wrong: the feeds and towns with nothing to look at have no series.
  expect(sample(text, 'scootradar_map_checked_timestamp_seconds')).toBe(String((now - 60_000) / 1000));
  expect(sample(text, 'scootradar_feed_heap_vehicles{feed="us:veo_us_rochester",provider="veo"}')).toBe('40');
  expect(sample(text, 'scootradar_town_opens_on_nothing_vehicles{town="cl:Santiago"}')).toBe('900');
  expect(sample(text, 'scootradar_zone_edges{feed="us:gcoo_us_arlington"}')).toBe('2');
  expect(sample(text, 'scootradar_zone_edges{feed="germany:dott_de_cologne"}')).toBeUndefined();
  expect(sample(text, 'scootradar_zone_bans_doubted{feed="germany:dott_de_cologne"}')).toBe('1');
  expect(sample(text, 'scootradar_upstream_cache_entries{kind="used"}')).toBe('1900');
  expect(sample(text, 'scootradar_upstream_cache_entries{kind="capacity"}')).toBe('2322');
  expect(sample(text, 'scootradar_upstream_cache_evictions_total')).toBe('4');
});

it('says which feeds are under a night ban, for the feed-stopped alert to wait', () => {
  const metrics = createSnapshotMetrics('abc123', { curfewed: id => id === 'norway:dott_no_trondheim' });
  const text = metrics.render(snapshot([feed({}), feed({ id: 'norway:dott_no_trondheim', source: 'norway' as FeedSnapshot['source'],
    provider: 'dott', failed: true, observedAt: now - VEHICLE_MAX_AGE_MS - 1_000 })]), now);
  expect(sample(text, 'scootradar_feed_curfewed{feed="norway:dott_no_trondheim",source="norway",provider="dott"}')).toBe('1');
  expect(sample(text, 'scootradar_feed_curfewed{feed="national:voiscooters.com",source="national",provider="voi"}')).toBe('0');
  // Switzerland bans no night.
  expect(createSnapshotMetrics().render(snapshot([feed({})]), now)).toContain(
    'scootradar_feed_curfewed{feed="national:voiscooters.com",source="national",provider="voi"} 0');
});

it('keeps a running refresh through an unrelated request after an hour', () => {
  const metrics = createSnapshotMetrics('test');
  const bird = { id: 'bird', source: 'rome', provider: 'bird' };
  metrics.recordRefreshAsked(bird, true, true, now);
  metrics.recordRefreshStarted(bird.id, now);
  metrics.recordRefreshAsked({ ...bird, id: 'other' }, false, false, now + 65 * 60_000);
  metrics.recordRefreshLapsed(bird.id);
  metrics.recordRefreshEnded(bird.id, false, now + 70 * 60_000);
  expect(metrics.render(undefined, now, true)).toContain('scootradar_refreshes_total{provider="bird",map="app",kind="cold",outcome="ok"} 1');
});
