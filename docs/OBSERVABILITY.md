# Observability

The scooter feed cache on Netcup (see [DEPLOY.md](../DEPLOY.md)) reports in four
places. None of them holds a map URL, coordinates or a visitor's address.

- **Prometheus** scrapes its `/metrics` every 30 seconds. **Grafana** draws them on the
  "ScootRadar — Scooter feeds" dashboard and alerts on them; only the site being down
  for its users reaches Telegram.
- **Sentry** (project `scootradar-cache`) gets unexpected errors, plus one event
  each time a feed stops being served for 5 minutes.
- **Loki** keeps its log lines for 30 days under `app="scootradar-cache"`.

The Worker is not in Prometheus or Sentry: its `scooter_origin_failure` lines are in
the Cloudflare dashboard's Workers Logs for `swiss-scooters`. Only its count of requests
to Geoapify reaches Prometheus, through the cache (see below).

The website's pages report the errors of their own scripts to Umami, and will to Sentry
once the website has a project there (see Browser errors).

## Metrics

`GET /metrics` answers 404 unless `METRICS_TOKEN` is set, and 401 without it as a
bearer token. Production requires at least 32 characters. Prometheus reaches the
container over the `coolify` network through `scootradar-cache`, a Coolify network
alias, in two jobs; the token is in its `prometheus.yml`.

- Job `scootradar-cache` scrapes `scootradar-cache:3001` as one target and keeps the
  gauges and `up`, which "target down" reads.
- Job `scootradar-cache-containers` finds each container behind the alias through
  Docker's DNS (its `instance` is the container's address, port 3001) and keeps only
  the counters and the durations' `_sum` and `_count`, relabelled
  `job="scootradar-cache"`. Its own `up` keeps the job's name. It asks for
  `/metrics?only=counters` (`params: {only: [counters]}`), which renders the counters
  alone: no per-feed gauges, which took most of a render, and no reading of the event
  loop's delay, whose histogram each full render resets. Since 28 October 2026 at
  09:31 UTC.

Prometheus sets each target's moment in the 30 seconds from a hash of its labels and
address, with no setting to choose it, and the containers job's address changes with each
deploy: on 5 December 2026 the two jobs read about a second apart, 12.5 and 13.5 seconds
past each half minute. Rather than space them, the cache sends `/metrics` in parts, a family
of the feeds' gauges or a few families of counters at a time, with the event loop free
between them (`chunks` in server/metrics.ts): the two renders, the collections that end and
the requests meanwhile take turns rather than wait for a whole render and its 9.8 MB.

During a deploy the alias answers from the old and the new container in turn. A gauge
survives that, but a counter read through it falls each time the new container answers
after the old one, and `increase()` and `rate()` took each drop for a restart and counted it
again. Since 20 October 2026 at 16:52 UTC each container's counters are series of
their own, so a query adds them up with `sum`.

`increase()` leaves out the value a series starts with. A counter that is there from the
container's start, at 0, loses nothing; one whose labels first appear with the event they
count, as a town's or a feed's, loses that first event in every container, so after every
deploy. How much depends on the labels and the deploys, 19 containers from 12 to 18 December
2026 and 24 from 15 to 21 December:

| Counter | `increase()` over the week, against the samples themselves |
| --- | --- |
| `scootradar_town_requests_total` | 12.2% low (22,002 for 25,048), then 16.9% (20,335 for 24,459); 21.4% on 21 December alone, with 8 containers |
| `scootradar_feed_collections_total`, Lime's app maps | 23.6% low from 15 to 21 December: a few collections a feed, so little for a busy one |
| `scootradar_refreshes_total` and `scootradar_refresh_seconds`, cold | 2.8% and 2.6% low from 15 to 21 December |
| The clients', Lime accounts', held calls' and wakes' counters | nothing lost |

Add the first values back, those of the series that were not there when the window began,
with `x` the counter and its labels:

`sum by (town)(increase(x[7d]) + (min_over_time(x[7d]) unless x offset 7d) or increase(x[7d]))`

The town counter then reads 1.7% and 1.2% low on the same two weeks: what remains comes
from containers that took an earlier one's address, whose series they carry on.

Labels hold feed ids, sources, providers, countries, routes and status codes only. The
feed series follow the snapshot at each scrape, with the states of the
`snapshot_feed_state` log line; feeds never attempted are left out, and so are skipped
feeds, whose operator lists nothing at all, but for the vehicles, pause and country of
those not from sharedmobility.ch (see [Empty feeds](#empty-feeds)):

- `scootradar_feed_state{feed, source, provider, state}`: 1 for the feed's state, 0 for
  the others, judged by the feed's cadence (see [Collection cadence](#collection-cadence)).
  `ok` is served, or would be as soon as someone looked; `failing` means the last
  collection failed and the previous positions are kept; `expired` means the feed is
  late for its cadence and the map says the provider is not sharing data. A Swiss feed
  collected every minute, or a watched feed, expires when its positions are over 15 minutes old; an idle feed only
  after 30 minutes without a successful collection.
  A watched feed whose file is known to stand still for hours at a time and to come back by itself
  (`standsStill` in its catalog: Pick-e-Bike's in Basel, since 23 December 2026) expires only once that file is 8 hours
  old (3 until the 24th), the time its bikes may stand faded on the map.
- `scootradar_feed_paused`: 1 while every service area of the feed is in its seasonal
  pause (`seasonal` in its catalog, as Montréal each winter), or while its operator says
  its season is over (Whoosh's `seasonIsOver`, as in Almaty since 24 October 2026), else 0. The feed may then
  serve nothing: the map says when its scooters are back rather than that the provider is
  not sharing data, Sentry is not told it stopped, and "feed stopped" and "feed empty"
  ignore it. In the cache it is also 1 while the feed is collected through a worker that
  has not asked for a job for 10 minutes, as the Ryde bridge's 1,332 feeds since the user
  paused it on 5 November 2026, until the worker asks again; the map says nothing of it,
  and Sentry hears once of the worker's silence, and why (see [Sentry](#sentry)).
- `scootradar_feed_left`: 1 for a feed still read in a town its operator has left
  (`data/departed-providers.json`, docs/departed-providers.md); the others have none.
- `scootradar_feed_curfewed`: 1 while a night ban (data/rental-curfews.json) holds at
  every service area of the feed, or at the one its operator closes them all for, as
  Voi closes Sandnes with Stavanger (`CLOSED_BY` in `src/lib/feedCurfews.ts`), else 0.
  Its operator may take the feed down until morning, as Dott does in Trondheim on Friday
  and Saturday nights while Entur keeps serving its last positions: Sentry and "feed stopped" hear of it only if it is still
  expired 30 minutes after the ban.
- `scootradar_feed_vehicles`: available standing scooters held, 0 once expired, or while
  the operator lists none, or for Bird's, Spin's and Bolt's own feeds once their data is
  fifteen minutes old and dropped (which "feed empty", over 3 days, ignores).
- `scootradar_feed_priced_vehicles`: of those, the scooters with a price, their feed's or
  the one listed by hand in data/listed-prices.json, as PubliBike's in Zürich and
  Biel/Bienne. The others have none listed and name no plan (Bird's, or PubliBike's in
  Ticino, where it rents no e-scooter by the ride), a plan the feed's plans don't list,
  or one the app cannot show as an unlock fee and a minute price. Bolt's, Voi's and Dott's
  Swiss scooters take theirs from sharedmobility.ch's feed, or have their listed one until it
  gives positions under 15 minutes old.
- `scootradar_feed_bikes`: the bikes and e-bikes held beside the scooters, in beta since
  29 November 2026 (docs/bikes-beta.md), 0 once expired. Neither of the two above counts
  them, so "feed empty" and the panels still count scooters. A feed of bikes alone
  (`bikesOnly` in the catalogs, as Lyft's Bay Wheels since 30 November 2026) has this
  one and no `scootradar_feed_vehicles` or `scootradar_feed_priced_vehicles`, so "feed
  empty" never finds it without scooters; "feed stopped" and Sentry still hear of it.
- `scootradar_feed_info{country}`: 1, with the feed's country in English
  (`Switzerland` for the national, Hopp and PubliBike sources), for alerts to name.
- `scootradar_feed_observation_timestamp_seconds`: the source's own timestamp of the
  positions held, none for a feed with no positions yet. `time() -` it is their age; an
  idle feed's may pass 15 minutes.
- `scootradar_feed_attempt_timestamp_seconds`, and `scootradar_feed_parking_up` for
  regional feeds: parking as fresh as the cadence promises (5 minutes for a feed
  collected every minute, 30 for an idle one). Not for the app maps, which collect no
  parking; `/ready`'s `failedParkingFeeds` leaves them out likewise. A feed in its seasonal
  pause that fails or lists nothing has none read: Dott's parking files of Trondheim and
  Stjørdal, gone with their scooters in November 2026, failed 12 times each in two hours
  of 23 December.
- `scootradar_feeds_by_cadence{cadence="always|watched|idle"}`: feeds on each cadence now.
- `scootradar_collections_started_total{reason}`: `always`, `watched`, `wake` (a request
  found the data over a minute old), `late` (an idle feed on a paced host, woken five minutes
  before it would expire), `wide` (an app map collected again for a view of groups of
  scooters, ten minutes after its last collection), `idle` and `retry` (an idle feed that failed).
- `scootradar_request_waits_total{outcome="collected|timeout"}`: requests that waited for
  the collection of feeds whose positions were over 15 minutes old.
- `scootradar_refreshes_total{provider,map,kind,outcome="ok|failed|abandoned"}` and
  `scootradar_refresh_seconds{provider,map,kind,phase}` (a histogram): the
  collections a request asked for because the feed's data was over a minute old,
  and how long the visitor waited for them, from the first request asking. `map`
  is `app` (a rider app's map) or `feed` (a public feed); `kind` is `cold` when
  the feed had no position recent enough to show (15 minutes; a slow feed shows
  its last positions faded meanwhile), so the map waits for its scooters, or
  `warm` when it still showed them. `phase` is `start` (its collection started:
  the wait for a slot on its host or account; 0 when one under way answers it),
  `first` (its first scooters were published: a sweep's nearest the view, all of
  them otherwise) and `done` (it ended). The map asks again every 3 seconds
  while a feed refreshes, so it shows them up to 3 s later. Failed ones are in
  the counter only. One whose watch lapsed before its collection started (a
  group a visitor panned past) is in the counter only too, as `abandoned`, since
  13 November 2026: it had not started a whole watch (2 to 10 minutes) after the
  last request asking, so not within 15 s of the first, and its collection then
  goes on as an idle sweep, a wait nobody has. From 10 to 13 November it was in
  neither; until 10 November its whole wait was timed. Since 8 November 2026. P50
  and P90 of a week's cold waits by provider, of those that succeeded:
  `histogram_quantile(0.9, sum by (le, provider, map, phase) (increase(scootradar_refresh_seconds_bucket{kind="cold"}[7d])))`.
  The share of every first view (cold) whose collection started within 15 s and
  succeeded, the failed and abandoned ones counted as missed, which is 0.9 or more
  when their P90 is within 15 s:
  `(sum by (provider) (increase(scootradar_refresh_seconds_bucket{kind="cold",phase="start",le="15.0"}[7d])) or (0 * sum by (provider) (increase(scootradar_refreshes_total{kind="cold"}[7d])))) / (sum by (provider) (increase(scootradar_refreshes_total{kind="cold"}[7d])) > 0)`;
  `outcome!="abandoned"` in the divisor leaves out the groups nobody stayed on. Prometheus (3.x) keeps a bound
  as `15.0` where the cache writes `15`, so `le="15"` matches nothing.
  A long `start` says the host's or account's slots are taken (more accounts or
  addresses would help); a `done` long past `first` a slow sweep; a long
  `first` with a short `start`, a client's pace (its requests queue in it, as
  Lime's per account). Ryde's views, which the Mac bridge reads
  (`server/rydeWatchedViews.ts`), are not in it. The dashboard's "Visitors and
  scraping" row draws the cold views' P90 `start` by provider over each hour, against
  the 15-second target; beside it, the share above over each hour (`[1h]`, every
  outcome in the divisor), against 0.9; and under them those that failed or were
  abandoned. The share moves by the views that waited, where the P90 jumps on a few
  and leaves out the failed: one visitor's 52 Lime areas from 17:29 to 18:29 UTC on
  13 November took Lime's P90 to 80.5 s and its share to 0.75, and 9 failed of 10
  from 18:29 to 19:29 UTC on 12 November left the P90 at 0.9 s and the share at 0.1.
  All three are counters, so they come
  from each container's address (job `scootradar-cache-containers`, relabelled), never
  `instance="scootradar-cache:3001"`, which has the gauges alone: sum them by `le`
  across instances, as above.
- `scootradar_upstream_requests_total{kind="status|metadata"}`: requests sent to
  operators; status covers positions and parking, metadata what is kept an hour or more.
- `scootradar_lime_account_requests_total{account,kind="status|metadata"}`:
  requests per independently paced Lime production account, including each
  account's renewals. The account label is its non-secret manifest id.
- `scootradar_lime_account_lent_requests_total{account}`: of an account's status
  requests, those it made for another account's group someone was looking at,
  when its own account had no turn as soon (`server/limeApp.ts`, LimeAccountPool).
  Each call that goes out counts: a view retried after a refused token is two, and
  one refused before its turn, as the lender cooled down meanwhile, none. Until
  14 November 2026 it counted each lend once, as it was decided.
- `scootradar_lime_account_throttled_total{account}`: of an account's requests, those
  Lime answered with HTTP 429, renewals included, counted on the account that made the
  call, lent or not. Lime counts the calls of the cache's one address in ten-second
  windows, whichever accounts make them, and the refused account cools down for its
  Retry-After, a minute at least, so its groups' collections fail meanwhile (their log
  line names it, see [Logs](#logs)). Since 13 November 2026; 195 refusals in the two
  days before all accounts together were held to fifty calls in ten seconds (12 November).
  Since 23 December 2026 each account keeps to 240 calls in any hour, past which Lime refuses
  more and more of them (docs/lime-app-map.md, "An account's hour"): 472 refusals in the week
  before, 202 on the 22nd alone.
  Per hour: `sum by (account) (increase(scootradar_lime_account_throttled_total[1h]))`.
- `scootradar_lime_account_bike_requests_total{account}`: of an account's status requests,
  those that asked for e-bikes beside scooters, for a group someone viewed with Bikes or
  Both within a minute and a half (`LimeBikeViews` in `server/limeApp.ts`); the others asked for
  scooters alone. Since the evening of 30 November 2026 (docs/bikes-beta.md, "Lime's bikes
  on demand").
- `scootradar_lime_group_views_total{shown,held,market}`: the Lime rider-map groups requests
  for scooters looked at, one a group and request, by how old the positions shown were:
  `1m`, `2m`, `5m` and `15m` live, `3h` and `3d` faded where they were last seen, `none`
  when the map had nothing of it. `held="yes"` when its next collection waited for its
  account's hour (240 calls, docs/lime-app-map.md, "An account's hour"), `market="swiss"`
  for Zürich's, Basel's and Uster's standby groups while their national feed serves
  nothing. A group in its seasonal pause, and a standby one stood down, do not count. Since
  23 December 2026. What riders missed over a day:
  `sum by (market, shown) (increase(scootradar_lime_group_views_total[1d]))`.
- `scootradar_lime_parent_reads_total` and `scootradar_lime_parent_only_vehicles_total`: the
  Lime map views read again after the views they were split into, and the vehicles those
  reads alone listed. Were they 0 for long, the reads could go. Since 23 December 2026.
- `scootradar_lime_address_held_total` and `scootradar_lime_address_held_seconds_total`:
  the Lime calls held for the fifty in any ten seconds all accounts share from the
  cache's one address (`PaceGate` in `server/sweeps.ts`), though their own account had
  a turn, and how long they waited for it in all, from that turn until they started.
  Since 21 November 2026 five of the fifty are kept for the first views of groups opened
  with nothing shown, so any other call is held once 45 have started.
  They tell how often that budget is reached, which until 14 November 2026 only the
  calls' times could. A call its own account's twelve a minute holds is not counted.
  The mean wait of a held call over a day:
  `sum(increase(scootradar_lime_address_held_seconds_total[1d])) / sum(increase(scootradar_lime_address_held_total[1d]))`.
  Counters, so read them from the containers' job, as above. The dashboard's "Visitors
  and scraping" row draws the calls held per hour beside Lime's 429s, and a held call's
  mean wait. In the first four minutes after the deploy on 14 November 2026, in which a
  view of Austin woke its Lime groups, the accounts sent 184 calls, 122 of them lent; the
  budget held 7, 5.2 seconds in all, and Lime refused none.
- `scootradar_lime_wake_clients_total{refreshes="1|2-3|4-7|8-15|16+"}` and
  `scootradar_lime_wakes_total{refreshes}`: visitors whose requests set off refreshes of
  Lime rider-map feeds, by how many they set off in a quarter hour (UTC), and those
  refreshes. Each counts when its quarter hour closes. A visitor is told apart by a
  hash of their address salted afresh by each process, held only until the quarter
  hour closes; no address is kept. Since 28 October 2026, to tell whether a few
  visitors take most of the accounts' requests (a cap on each visitor would spare
  them) or everyone does (a fourth account would): e.g. the share of refreshes from
  visitors with more than 7 is
  `sum(increase(scootradar_lime_wakes_total{refreshes=~"8-15|16\\+"}[7d])) / sum(increase(scootradar_lime_wakes_total[7d]))`.
  Only refreshes a request starts count, not those the cache makes every minute of a
  feed a request keeps watched, nor a request whose feed is already queued, so a map
  left open counts for little once the accounts are at their pace. Six Berlin groups
  were collected about 110 times an hour together from 07:00 UTC on 4 November 2026
  until about 20:45 UTC on 5 November, through the night too, where they had had at
  most 57 an hour on 2 November: the accounts'
  status requests went from 24,093 on 2 November to 42,492 on 4 November, at their
  2,160 an hour most hours, while the refreshes counted here stayed about 1,600 a day.
  A map left open shows instead as a few groups collected through the night, e.g.
  `topk(5, sum by (feed)(increase(scootradar_feed_collections_total{provider="lime",feed=~".*_app_.*"}[3h])))`.
- `scootradar_visitors_total{requests="1-15|16-60|61-300|301+"}` and
  `scootradar_visitor_areas_total{areas="1|2-3|4-7|8-15|16-31|32-63|64+"}`: the
  visitors of each closed UTC quarter hour, by the requests for scooters they made in
  it and by the areas their requests at a zoom past the city totals asked for (an area
  is a cell of half a degree, the cell of the box's middle: about 55 by 35 km in
  Zürich). A visitor is told apart by a hash of their address, or of its /64 for
  IPv6, salted afresh by each process and kept only that quarter hour
  (`server/visitorLedger.ts`); past 10,000 in a quarter hour the others are not
  counted. A map is looked at in one area or a few; 32 or more is a sweep (see
  [Scraping](#scraping)). Since 6 November 2026.
- `scootradar_town_requests_total{town,agent="browser|app|unknown"}`: the requests for
  scooters that kept their view collected, at a zoom past the city totals, by the town
  whose box holds the view's centre (`townAt` in `src/lib/catalogCoverage.ts`: where
  boxes overlap, the town whose centre is nearest within 3 km, or else the smallest
  box; a town of bikes alone too) and the agent the Worker named. Until 26 December
  2026 it was the smallest box alone, so the middle of Düsseldorf counted as Neuss,
  of Detroit as Windsor and of Mannheim as Ludwigshafen, some 40 towns in all: add
  the two for a week before. An open map asks about once a minute, so a town's count is near the minutes
  its map was looked at; a held request, the city totals and a view outside every
  town are not counted. It is counted from the request alone, linked to no visitor.
  It answers which towns are looked at and whether a town's audience follows its
  coverage, e.g. the towns of one go-live week, with the first request each container
  counted, which `increase()` alone leaves out (see [Metrics](#metrics)):
  `sum by (town)(increase(scootradar_town_requests_total{town=~"nz:.*"}[7d]) + (min_over_time(scootradar_town_requests_total{town=~"nz:.*"}[7d]) unless scootradar_town_requests_total{town=~"nz:.*"} offset 7d) or increase(scootradar_town_requests_total{town=~"nz:.*"}[7d]))`.
  Without it a small town loses most: 270 of the 607 towns looked at from 15 to
  21 December 2026 read 0, and Berlin 2% less. The weekly review's queries are in
  `~/lane-notes/scootradar/metrics.md`. Since 5 December 2026.
- `scootradar_town_no_zones_total{town}`: the answers to a map of the town that had no
  zone there or within 3 km (`near` in the answer) though every feed's zones were read, and
  no city that sets its own: the map says "Zones not known here". A map Cloudflare answers
  from its copy of the last five minutes is not counted.
- `scootradar_feed_heap_vehicles{feed,provider}`, `scootradar_town_opens_on_nothing_vehicles{town}`,
  `scootradar_zone_edges{feed}` and `scootradar_zone_bans_doubted{feed}`: see
  [What a rider would see wrong](#what-a-rider-would-see-wrong). The first two are of the
  last look through the snapshot, at `scootradar_map_checked_timestamp_seconds`.
- `scootradar_unwatched_requests_total`: requests for scooters answered from what the
  cache holds without collecting their view: their visitor had already asked for 32
  other areas that quarter hour.
- `scootradar_scooter_zoom_lowered_total`: requests for scooters whose box is wider or
  taller than 16,384 pixels at their zoom, which no screen shows, answered at the
  highest zoom it fits (`scooterAnswerZoom`). The map's own requests never are.
- `scootradar_own_checks_total{kind="requests|uncollected|zoom_lowered|sweeps"}`: the
  requests for scooters of our own scripts and browser checks, which carry the audit token
  (see [Scraping](#scraping)): all of them, those answered without collecting their view,
  those for a box no screen shows, and the quarter hours in which one of our addresses
  asked for 32 areas or more. Since 24 December 2026 they are in none of the other counts
  of visitors and of requests by client, referrer or town, which are the riders' (and any
  scraper's): until then our checks counted as requests for the towns they read.
- `scootradar_audit_token_places_total{place="elsewhere|daily"}`: the requests to the
  website, for whatever page or data, that carried our audit token from none of the
  places the Worker secret `SCOOTER_AUDIT_PLACES` names (see [Scraping](#scraping)): the
  daily live contract's one request (`daily`), or any other. The Worker tells the cache of
  each by `POST /api/own-checks?place=…`, with the token it reads scooters with, once more
  if the first try fails, and then logs `audit_place_report_failure`; no address is told
  or logged. `scootradar_audit_token_elsewhere_timestamp_seconds` (gauge) is when the last
  `elsewhere` came, 0 since a start without one: it tells of one that came before
  Prometheus first read a new container's counters. Since 24 December 2026.
- `scootradar_visitor_max_requests` and `scootradar_visitor_max_areas` (gauges): the
  most requests, and the most areas (up to 64), one visitor made in the last closed
  quarter hour, as the container Prometheus reads counted them.
- `scootradar_scooter_requests_by_client_total{client="verified|map|app|other"}`: the
  requests for scooters by the client the Worker made them out to be (see
  [Scraping](#scraping)). Since 18 November 2026.
- `scootradar_visitor_days_total{client="unverified|verified", quarter_hours="1|2-3|4-8|9-15|16-31|32+"}`:
  the visitors of each closed UTC day by the quarter hours in which their requests kept
  feeds collected, those without a map pass (`unverified`) and with one apart, by the
  same salted hashes, kept the day. A restart starts the day's counts afresh, so a
  deploy splits a visitor's day in two. `scootradar_past_allowance_requests_total`:
  the requests without a pass past their visitor's 8 quarter hours of the day, browsers'
  and apps', and `scootradar_visitor_max_quarter_hours` (gauge): the most quarter hours
  one visitor without a pass has kept feeds collected today. Since 18 November 2026.
- `scootradar_held_requests_total{reason="allowance|busy|unbroken|daily|hourly|referrer"}`: the
  requests answered from what the cache holds until the day ends: a browser without a
  pass past its 8 quarter hours, a visitor that asks all day, or a network past its
  1,500 requests of the day (`daily`); until the hour ends, a network past its 300
  of the hour (`hourly`); and any request of a browser without a pass that carries
  another referrer than our own, or none (`referrer`, since 29 November 2026). `daily`
  and `hourly` stay 0 while `VISITOR_COUNT_SECRET` is unset (see [Scraping](#scraping)).
  Since 19 November 2026.
- `scootradar_pass_required_total`: the requests of browsers without a map pass, where
  Turnstile could give them one, past their network's 20 answers of the UTC day,
  answered 428 with no scooters (see [Scraping](#scraping)). Since 20 November 2026.
- `scootradar_scooter_requests_by_referrer_total{agent="browser|app", referrer="own|other|none"}`:
  the requests for scooters by the agent the Worker named and the kind of referrer they
  carried: `own` a page of `https://scootradar.com`, `other` any other, `none` none.
  Every request is counted, held or not; since 29 November 2026 a browser's without a
  pass and without `own` is held (see [Scraping](#scraping)). Since 19 November 2026.
- `scootradar_ridemovi_unknown_vehicles_total{type}`: RideMovi vehicles of a type the
  cache does not know, left off the map, by type (a type of more than 16 letters or
  digits, or past the first 20, counts as `other`). Sentry gets "RideMovi lists a
  vehicle of an unknown type" at most once an hour for each; look the type up and add
  it ([RideMovi](ridemovi-app-map.md)). Until 30 November 2026 such a vehicle failed
  its town's whole sweep. Since 30 November 2026.
- `scootradar_feed_field_unread{reader,field}`: how many hosts fill a field that no reader
  of ours has decided on ("Fields nobody reads" below).
- `scootradar_source_shape_errors_total{reader}`: answers of a docked share's own station
  list, where it has no GBFS feed we read or is read ahead of it, or of a list of bikes
  that is no GBFS feed, whose shape its reader does not know: its list gone, or a field
  renamed so that no station or bike reads
  (`src/lib/sourceShape.ts`). Readers, each at 0 from the start:
  `urbansharing-dock-groups` (Malmö by bike, Urban Sharing's rider API) and
  `bordeaux-vcub` (Le Vélo par TBM, Bordeaux Métropole's dataset `ci_vcub_p`), both held
  until both apps carry their brands (Desk [716]; docs/bikes-catalog-plan.md), so at 0
  until then; since 16 December 2026 `ns-ovfiets` (OV-fiets, NS's Places API, read ahead
  of openOV's GBFS copy while the cache has `NS_API_KEY`), where an empty list is NS
  having no data and is not counted; `stadtrad-stations` (StadtRAD Hamburg, the city's
  SensorThings API); and, since 28 December 2026, `crow-vehicles` (Lime's, Dott's, Voi's
  and Bolt's bikes in the Netherlands, CROW's list of shared vehicles, one answer for the
  four). Since 13 December 2026.
- `scootradar_whoosh_ride_area_overshoot_meters{feed}`: how far a Whoosh region's ride
  area reached past its reviewed coverage (its catalog bounds) at its last sweep, in
  metres, 0 within it; a gauge, in the scrape by name only, each feed from its first
  sweep after a start, which for a region nobody opens can be a day later (its idle
  sweep is daily). Up to 1 km the region is still swept over its coverage alone,
  without the strip beyond; further fails the sweep, and the feed stops. Over 0, move
  the bound to the area's edge plus 0.001 degrees ([Whoosh](whoosh-app-map.md)). Since
  18 December 2026.
- `scootradar_pricing_plan_refreshes_total{outcome="listed|unlisted"}`: a feed's
  pricing plans fetched again because a scooter named a plan they did not list, as
  Lime's do when its rate changes; `unlisted` if one is still missing afterwards or the
  fetch failed. A feed's plans are fetched again at most every two minutes (or their
  `ttl`, if longer); a plan still missing is looked for after 2, 4, 8… minutes, up to
  the hourly refresh of all metadata.
- `scootradar_geoapify_requests_total{version}`: requests the Worker's address searches
  sent to Geoapify. Once its answer is out, a search that asked Geoapify posts the number
  to the cache's `POST /api/geocode-usage?geoapify=N`, with the token the Worker reads
  scooters with; a failure is logged as `geoapify_count_failure` in Workers Logs and
  not retried. By build, as the old and new containers both answer during a deploy.
- `scootradar_http_requests_total{route="/api/photon"}`: address searches the cache asked
  komoot's Photon for the Worker, when Geoapify failed or found nothing. `200` is an answer,
  places or none, `429` too many searches for Photon, and `502` no answer within three seconds,
  after which the Worker asks Photon itself. What was typed is in no metric, log or error report.
- `scootradar_feed_collections_total{outcome="ok|failed"}` and
  `scootradar_feed_collection_duration_seconds_sum/_count`, per feed.
- `scootradar_http_requests_total{route, status}` and
  `scootradar_http_request_duration_seconds_sum/_count{route}`. A route is a known path
  without its query, or `other`.
- `scootradar_snapshot_updated_timestamp_seconds` (a collection finished),
  `scootradar_discovery_success_timestamp_seconds`,
  `scootradar_overview_generated_timestamp_seconds` and `scootradar_build_info{version}`.
  The discovery time is saved with the feed states, `feed-states.json` beside the
  snapshot, and a restart restores it, however long it was down: "feed discovery
  stale" counts from the cache's start only before any discovery is saved, as on a new
  volume. While sharedmobility.ch was down on 31 October 2026 it counted from each
  restart, and the day's deploys put it out three times before it held.
- `process_*` and `nodejs_*`: memory, CPU, start time and event loop delay. Each hold of
  the loop of a second or more is in Loki as `event_loop_held`, with the collections that
  ended around it, and a garbage collection of half a second or more as `gc_pause`
  (`server/stallLog.ts`). Since 3 December 2026 each hold also gives the CPU time the main
  thread (`mainCpuMs`) and the whole process (`processCpuMs`) used over it: about the hold's
  length on the main thread for work of its own, much less for a thread that was stopped, as
  by the container's CPU quota. The holds rose from 28 on 1 December to 65 on the 2nd, and most
  came at no gauges' scrape, save, collection or answer that would explain them. The container had one CPU until 14 November 2026 and has two
  since (DEPLOY.md). With one, the main thread shared it with V8's and libuv's threads:
  when they ran together, the kernel stopped all of them for the rest of each 100 ms,
  and the loop was held with no long work of its own. `/sys/fs/cgroup/cpu.stat` in the
  container counts it (`nr_throttled`, `throttled_usec`). On 12 November 2026, 79% of
  the day's holds began within five seconds of the minute's save of the snapshot
  (logged as `snapshot_health`), whose own work holds the loop 3 ms at most without a
  CPU limit, and in the container `throttled_usec` rose by 3 to 4.8 seconds within a
  second or two of a full Prometheus scrape. The holds of 2 seconds or more grew over
  the container's life with its heap, from 22 on the 11th to 114 on the 12th. In the
  last day on one CPU, 18:00 UTC 13 November to 18:00 the 14th, there were 842 holds of
  a second or more, 21 of them of 2 seconds or more, the longest 2.4 seconds; from its
  start at 08:20 UTC on the 14th to 17:58, the container was throttled in 25,409 of its
  305,645 periods (8.3%).
  The full scrape at :13.5 and :43.5 of each minute renders a sample of every feed. From
  29 November 2026 it counted each feed's scooters, priced scooters and bikes in three
  passes over 1.24 million vehicles, 191,000 of them bikes by 1 December, and the main
  thread spent about half a second on each render and a third more collecting its garbage.
  From 30 November 04:30 UTC to the same time on 1 December, 19 of the 22 holds outside a
  start began with a scrape. Since then (`server/metrics.ts`), each list of vehicles is
  counted once, and each feed's labels are written once.
  The holds tripled on 3 December 2026, from 65 to 211, 6 of them of 2 seconds or more, and
  were about 20 an hour on the 4th, nearly all with the main thread's CPU time under 70% of
  the hold. They were the garbage collector's, beside a heap of 1.3 GB. A profile of the
  main thread from 11:20 to 11:25 UTC on the 4th found it collecting garbage for 7.5 of the
  11.8 seconds it went 300 ms or more without idling (the profiler's own start left out),
  and the CPU time of each of the process's threads, read every second, had Node's four V8
  worker threads use 1.2 to 1.7 seconds of it in a second at each major collection, every
  minute or two, while the main thread used 0.4 to 0.65 and the container was throttled 7 to
  11 times: the four took both CPUs, and the kernel stopped the main thread mid-collection
  until the next 100 ms. Hello Cycling's collection, every 20 minutes at minute 2, 22 and
  42, 50,000 bikes at 14,000 stations, set one off as it ended, as at 11:22:21 and at
  hh:02:23 the day before. Since then the cache runs with one V8 worker (`--v8-pool-size=1`,
  server/Dockerfile), which leaves the main thread its CPU: in a container of two CPUs on
  netcup, a synthetic heap of 1 GB churned as the cache's was throttled in 165 and 177 of
  700 periods in 70 seconds with four workers, and in 8 and 23 with one, with 26 and 24
  holds of 300 ms or more against 10 and 19, the longest 0.7 to 0.9 seconds either way. Each
  docked bike shares its station's links, made safe once for the station rather than once a
  bike (`sharedRentalUris` in src/lib/scooterFeeds.ts), which took Hello Cycling's
  collection from about 60 to 36 ms on a Mac.
  In the 12 hours after, the holds were 3.3 an hour, none of 2 seconds; from 01:00 to 09:00
  UTC on 5 December they were 16 to 32 an hour again, 11 of 2 seconds or more, with the main
  thread busy through each (its CPU time 1.03 to 1.17 times the hold), and 80 of the 188
  began in the 5 seconds from second 10 or 40 of the minute, when the two scrapes read the
  metrics. The feed scheduler's pump, run as each collection ends, sorted all 8,074 feeds
  each time, its comparisons judging both feeds of each pair: a profile of 4 minutes from
  11:07 UTC that day found it 15.1 of the 36.6 seconds the main thread worked, the garbage
  collector 3.5 and the scrapes 1.1. By night, with up to twice the day's collections (6,757
  from 01:00 to 02:00), the pumps of the collections that ended while a scrape held the loop
  ran one after another. Since then (`server/feedScheduler.ts`) a pump puts in order only the
  feeds due, each judged once, and finds the next due time in one pass: with 8,074 feeds on a
  Mac, a pump took 1.6 ms rather than 14 on average, the longest 4 ms rather than 87.
  A profile after it, 4 minutes from 11:41 UTC, found the main thread working 21.3 seconds:
  the garbage collector 5.0, the pump 1.3, the metrics' render 0.8 (some 100 ms each full
  scrape, its 9.8 MB then sent at once), and the search for late feeds (`wakeLate`), which
  went through every feed at each pump and nearly always found none, 0.58. Since then the
  search waits until the first feed can be late, and the metrics are sent in parts (Metrics).
  The garbage collector then did most of the remaining stretches of 300 ms or more. An
  allocation profile of 2 minutes from 12:36 UTC found the cache allocating about 1 GB a
  minute: a fifth for the detail of `/health`, judging every feed for Docker's health check
  every 2 seconds (an operator, from inside the container), which throws it away; an eighth
  for the night bans, each service area of each feed looked for in every ban's areas at
  each scrape; an eighth for the list of sources made for each feed asked whether its
  source is a country's; and 7% for the pump's two arrays of every feed. Since then the
  detail is judged once in 10 seconds (DEPLOY.md), the bans holding each service area are
  found once (`src/lib/feedCurfews.ts`), the sources are a set, and the pump goes through
  the feeds once: 612 MB a minute in the 2 minutes from 13:02 UTC, rather than 1,007. A
  twelfth of that was the bounds of the parking zones, each zone's points copied into one
  list at each collection of parking (`polygonBounds` in src/lib/parking.ts), since read in
  place.
  The holds grew again over the container started at 12:12 UTC on 9 December 2026: 77 that
  afternoon, 195 on the 10th, 287 on the 11th and 315 on the 12th, 9, 37 and 41 of them of 2
  seconds or more, the main thread busy through each and the process using about twice its CPU
  time. The heap was 1.2 to 1.35 GB after each full collection, of the 1632 MiB Node gave it, and
  V8 puts the next full collection halfway to that limit at most. Its collections, traced from
  15:41 to 15:55 UTC on 13 December (`--trace-gc-nvp`, set through the inspector), came every 70
  seconds, each marking the heap for 2.1 to 2.5 seconds, the main thread doing 1.8 to 2.2 seconds
  of it beside the one worker; 4 of the 11 ran to reduce memory, the young generation cut to 1 MB,
  and one was finished at once when an allocation failed, a pause of 1.5 seconds. All four holds
  of those 14 minutes came within a marking, though the eleven took 3% of the time. A sampling
  heap profile from 15:16 to 15:38 found 218 MB of the 445 MB it left alive to be the operators'
  status documents, kept parsed for 15 minutes to be served stale on an error (`fetchFresh` in
  src/lib/upstreamJsonCache.ts). Since then the heap may grow to 2304 MiB (server/Dockerfile,
  DEPLOY.md), and a status document is kept as its text, one object the collector does not trace,
  parsed again if it is asked for again. In the 48.1 hours from 17:11 UTC on 13 December to 17:15
  UTC on the 15th, over seven containers, the loop was held 89 times, 3 of them at a start, 2 for
  2 seconds or more and the longest for 2.4 seconds: 1.9 holds an hour, against 1,146, 165 and
  5.35 seconds in the 99.5 hours from 12:12 UTC on 9 December, 11.5 an hour. The holds did not
  grow over a container's life as before: the one started at 09:14 UTC on the 14th held it 22
  times in 10.6 hours. The afternoon of the 15th had more, 47 from 09:00 UTC: Hello Cycling's
  collection ended in three of the four longest, and docomo's in two.
  On 26 and 27 December 2026 a copy of the cache, with the live one's vehicles and stand-ins for
  the operators, was run with one change at a time, an hour or so each. Nearly every hold of half
  a second in it was a full collection, and what started them was not the heap: V8 begins one
  whenever the buffers outside it have grown by 64 MB since the last (`HandleExternalMemoryInterrupt`
  in V8's heap.cc, "external memory pressure" in `--trace-gc-verbose`): operators' replies,
  `/metrics`, above all the save, some 340 MB of text through buffers each minute. In a run traced for
  it, with the documents packed (below), every collection after the start said so, with 390 to 650 MB of
  room left in the heap; the code before this change made 88 an hour. The turn that made the buffers
  then did the marking: every 64 KB that running code allocates adds up to 5 ms of it, until V8 is
  ahead of its schedule of half a second for the whole, so a turn that allocates 6 MB or more lasts
  until the marking is over. Which feed's collection ended in a hold tells little, therefore.
  With `--external-memory-accounted-in-global-limit` (server/Dockerfile) the buffers count in the
  heap's own limit: 32 collections an hour, the loop held 250 ms or more for 10.5 seconds an hour
  rather than 30, for 500 ms or more 6 times rather than 28. Of the other things tried, only one came
  near: without that flag, the heap growing by half and none collected only to hand memory back made
  55 an hour and 13.9 seconds held, in one run of 33 minutes. Growth by half alone made 42 and changed
  nothing, 27 seconds; half the memory alive was collected twice as often and held the loop as long;
  `/metrics` kept as text, or read once a minute, changed nothing; a third processor took an eighth
  off, and a third off with half the memory alive. The heap grows by half before the next collection,
  not by all of it: with double, one marking held the loop 1.9 seconds with 0.4 of processor time,
  most likely waiting for pages of the copy that the server had moved to its swap between two
  collections.
  The operators' larger documents, zones, stations, price lists and the statuses kept for an
  error, are held packed since the same change (`server/documentPacker.ts`), outside the heap
  that is marked: 667 MiB alive in the copy rather than 1,092, for the memory's sake. A list of
  docks is unpacked at each of its feed's collections, 5.8 seconds of the main thread an hour in one
  run of the copy. On 27 December 167 of the 175 feeds with 60 docks or more were read every 20
  minutes, so their lists stay packed; one asked for again within 5 minutes, where a rider looks,
  stays parsed until the next one comes.
  Each start holds the loop once, 1.0 to 1.7 seconds, from the volume's claim until the
  server listens, so no request waits behind it; `event_loop_held` says so two seconds
  later, as it always waits that long. `startup_steps` splits it: at 22:08 UTC on 1
  December 2026, 763 ms listing the feeds (the national ones of the saved snapshot and the
  catalogs', with their app collectors), 341 ms setting their definitions and the first
  city totals, 27 ms starting the scheduler. The same work after each hourly discovery
  holds it for less than a second, as no other hold shows it: most of the start's is
  first-run work, and none is worth moving off the main thread.

Counters start at zero with the process; the dashboard's "Deploys" annotation marks
restarts.

## Collection cadence

Few people use the map, so the cache collects a feed every minute only where someone
looks:

- **Always**: the sources in `SCOOTER_ALWAYS_FAST` (Switzerland by default) every minute. `CH`
  means its open data, `national`, `hopp` and `publibike`, and not `switzerland`, Lime's maps of
  Kloten and Sion and its standby for Zürich, Basel and Uster.
- **Standby**: those three towns' Lime groups ask Lime for nothing while the town's national feed
  serves, and show as `skipped` in `/feeds`. Once it has shown no scooter for 15 minutes they are
  read as Lime's other groups, except every hour rather than every three days, until it is
  back (`withLimeStandby` in `server/swissAppMaps.ts`).
- **Watched**: a map request covering a feed keeps it on the minute for 10 minutes. If
  its last collection is over a minute old, the request starts one at once.
- **Idle**: every other feed every 20 minutes, each at its own time in the interval
  (from a hash of its id), so about eight a minute start. A failed collection is
  retried after 1, 2, 4, 8, then every 10 minutes, half the interval. An operator's app
  map is collected once a day when idle, since 18 November 2026 (`APP_MAP_IDLE_INTERVAL_MS`
  and `withDailySweeps` in `server/appMapCadence.ts`), between 08:00 and 21:00 in its
  town, and at 08:00 after a collection by night: the maps read in a request or a few
  (Dott's, Bolt's, Voi's, Swing's, Deer's, Jet's, Beam's, Xingxing's, Kickgoing's and
  LUUP's, 612 towns) as those read in slow paced sweeps (BinBin's
  ([guide](binbin-app-map.md#pace-and-failures)), GCOO's, Alpaca's, ATOM's, Whoosh's,
  RideMovi's and DART's, and Skyss's until 26 December 2026, 163). Until then the first were collected every 20
  minutes and the second every two hours, some 46,000 of a day's 82,000 idle
  collections, for city totals a day's read serves: a town someone opens is collected at
  once. Lime's
  are every three days, so that sweeping all its markets takes at most half of the
  requests a single account may send, even with several configured production
  accounts, in each town's daytime, and at 08:00 after a sweep by night
  ([guide](lime-app-map.md#cache-behaviour)). Ryde's groups are too, and every day in a
  city a visitor opened within the week ([guide](ryde-bridge.md)). Any idle feed collected in a night ban is
  collected again within a quarter of an hour of its end (`feedCurfewEnds`). Each
  expires 10 minutes after its own interval and waits up to half of it between
  retries; an app map collected once a day, Bird's areas among them, two hours after it, as their sweeps queue on
  one client and a deploy stops those under way (`APP_MAP_IDLE_GRACE_MS`, `BIRD_IDLE_GRACE_MS`, [guide](bird-app-map.md)).
  A feed swept by day in its town (an app map, a Lime group, a Bird area) that fails is
  retried by night only until it expires, then at 08:00 (`nextDue` in
  `server/feedScheduler.ts`), after a restart too (`restoredFrom`); a request still has it
  collected at once at any hour.
  An operator's app that stops answering is so reported two and a half hours after the
  first of its towns' turns: within three hours by day for an operator of many towns,
  the next morning for a break by night, and up to 26 hours later for an operator of one
  town, where an app map read in a few requests was reported within half an hour. Bird's, Spin's and Bolt's own feeds
  are collected every 13 minutes, as their licences let their data be kept 15
  (`RETENTION_CAPS_MS` in `server/cadence.ts`); the cache drops it then, but they
  expire after 30 minutes without a successful collection, as the others.

Feeds are sorted by how long a collection takes, timed on each (`collectionMs` on the
feed's record, smoothed over the last few; until it is timed, an app map's counts as
slow). One that takes over 3 seconds (`SLOW_COLLECTION_MS`), as an app map's sweep of
a town, is slow: a request never waits for it. A quick one is waited for when its
positions are over 15 minutes old: the request answers as soon as the first such feed
is in, with those that come within 300 ms of it (`JOIN_WAIT_MS`), and after 3 seconds
at most (`COLD_WAIT_MS`).

When a collection it started is still under way, the answer carries
`meta.refreshing: true` with `refreshAfterSeconds: 3`, is not cached, and says when
to ask again in `meta.followUpMs`: 0 while a quick feed is still on its way, whose
next request the cache holds until the next such feed is in, so each operator's
scooters show as soon as it answers; 3000 while only slow feeds are, but 1000 for the
first 3 seconds of a Lime group's sweep, until it has published some
(`FIRST_POSITIONS_WITHIN_MS`): it starts where the map looks, and its first scooters are
in within a second of the request four times in five. The web app
asks again then, as often as it is told, at least 200 ms apart; the iOS app from
the build after 26 October 2026. Older apps ask once more 3 seconds later, or every 3
seconds while scooters stand faded, and otherwise after their usual 10 seconds.
A slow feed whose positions still show is not counted as on its way: the next request
at the usual minute finds its sweep ended, or a Bird area's (Spin's among them) under
way, which shows beside the last sweep in the parts it has swept
([bird-app-map.md](bird-app-map.md)); another feed's sweep, of minutes, shows nothing
until it ends. Counted, a
watched one, collected again every minute, kept a map open on Zürich from 23:37 UTC
on 31 October 2026 asking every 3 seconds for 14 hours, about 1,250 requests an hour
where a viewer usually sends one a minute, until it stopped at 14:15 UTC.

A slow feed's sweep can take minutes, so while one runs for a request:

- it starts where the request looked, and follows the view when the next request
  looks elsewhere; its client gives a town someone looks at the next turn before
  idle sweeps of other towns (`Pacer` in `server/sweeps.ts`), and the scheduler
  gives it two slots of its own on its host;
- each part it finishes is published at once (at most every 2 seconds), and the
  answer shows the scooters found so far;
- the answer carries `lastSeen`, the feed's previous positions where the sweep has
  not looked yet, and `meta.lastSeenAt`; the apps draw them faded, count them nowhere,
  and keep asking every 3 seconds while they stand. They stand up to 3 hours old, or
  until the feed is due again while nobody looks for one collected less often: a day
  and two hours for an app map collected once a day, Bird's and Spin's areas among them, three days and four hours for Lime's groups (`lastSeenMaxAgeMs` in
  `server/scooter-cache.ts`). Ryde's groups, due again after a day or three, say 3 hours
  in their definitions: a read of the view clears only its circle. The dock gives the day of the week of a time on
  another day. A feed quick to collect has none: it is waited for instead. One of those has
  some all the same: a feed marked `standsStill`, whose file keeps the same time and the same bikes for hours
  (Pick-e-Bike's in Basel, ten times for 0.5 to 7 hours from 23 December 2026 02:52 to the 24th 09:30 UTC). Its bikes show
  for the 15 minutes of every feed, then stand faded with the time of the file, "Pick-e-Bike: faded ones last seen at
  09:27", for up to 8 hours (`STANDS_STILL_MAX_AGE_MS`; 3 until the 24th), and the answer neither fails nor says that more
  are on their way. They are in no count meanwhile: not in the town totals of the zoomed-out map either, which count other
  feeds' positions whatever their age.

A request collects again only the six Lime groups nearest the middle of its view,
and keeps them watched for 90 seconds rather than `SCOOTER_WATCH_SECONDS`: every Lime
town shares its account's 240 calls an hour, and is read again less often as they are spent
([lime-app-map.md](lime-app-map.md), "An account's hour"). The other groups in view stay idle; their old
positions stand faded the same way, outside the answer's state
([lime-app-map.md](lime-app-map.md)).

Since 12 November 2026 a view too wide to show single scooters, groups of them from
zoom 15 out, no longer has the operators' rider maps collected every minute. While a
rider map's positions show, such a view has it collected again ten minutes after its
last collection started (`APP_MAP_WIDE_INTERVAL_MS` in `server/appMapCadence.ts`,
`wideIntervalMs` in `server/feedScheduler.ts`): the map shows positions for 15 minutes
and asks every minute, so the groups never empty. That collection counts as `wide` in
`scootradar_collections_started_total`, takes its turn after the towns someone looks
at closely, and is not said to be refreshing; the feed stays `idle` in
`scootradar_feeds_by_cadence` and is judged as an idle one. Once its positions are too
old to show, the view has it collected at once, as a street's does (`wake`). From zoom
16 in, and for the operators' public feeds at any zoom, nothing changes: every minute
while someone looks. A Bird area keeps its own five minutes at every zoom. Before, the
six Lime groups nearest the middle of Berlin, where the map opens at zoom 13 in
Germany's time zone, took 65% of Lime's collection time (10 November 2026).

`lastSeen.providers` says of each app among the faded scooters when its were seen and
whether its new positions are on their way (`updating`: a collection for this request
is under way, a Ryde read of the view included). The map names those apps in the dock,
"Ryde updating · faded ones seen at 02:46", or "Ryde: faded ones last seen at 02:46"
when nothing is collecting them, gives their faded number in grey on their chips
rather than 0, and lets only the updating ones breathe. A press on a faded scooter says
whose it is and when it was seen, and that it may have moved; it has nothing to rent.
While any stand faded the map never says the area is empty or that the filters hide
everything.

A stale answer of scooters carries `meta.staleProviders`: each app whose positions
shown are being collected again or could not be renewed, with when the oldest of them
were seen. An app the answer holds nothing else of but feeds the view leaves uncollected,
too old even to stand faded, is named too, from their last read: a held visitor's
Karlstad, its Ryde group scanned 5 hours before, says "Ryde data delayed · showing 09:00"
rather than "Live" (week review of 24 November 2026, C2). From 5 minutes the dock names
the one late app, "Ryde data delayed · showing
16:44", says "Data delayed" with the oldest time when two or more are, and nothing of
an app filtered out. City totals and the proxy's kept answer go by the answer's time.

The cadence comes from the cache's environment, every value with a default:

| Variable | Default | |
| --- | --- | --- |
| `SCOOTER_ALWAYS_FAST` | `CH` | country codes (`CH`, `FR`, `DE`…) or source keys, comma-separated, or `all` |
| `SCOOTER_ACTIVE_INTERVAL_SECONDS` | 60 | always-fast and watched feeds |
| `SCOOTER_IDLE_INTERVAL_SECONDS` | 1200 | idle feeds; their expiry is this plus 10 minutes |
| `SCOOTER_WATCH_SECONDS` | 600 | how long a request keeps a feed watched |

## Dashboard and alerts

[observability/grafana/scootradar-cache.json](../observability/grafana/scootradar-cache.json)
is the dashboard; the alert rules are in
[observability/grafana-alerts/scootradar-alerts.json](../observability/grafana-alerts/scootradar-alerts.json).
Both go in Grafana's ScootRadar folder. After changing either, run:

```bash
npm run grafana:sync            # dry run: lists what would change
npm run grafana:sync -- --apply # makes Grafana match the files
```

The script runs `curl` inside the Grafana container over `ssh netcup`, so the admin
credentials never leave it. Rules in the group missing from the file are deleted, and
the dashboard is overwritten: change them here, not in Grafana's UI.

The per-feed rule only covers feeds served more than half of the last seven days,
so a feed that is fresh only now and then does not fire every hour. When it was
written, about 70 of the 146 feeds never served. Each kind is now handled where it
arises:

- Dott's German regions, private since September 2026, left the catalog; a region
  Dott pauses (403 `ERR_REGION_OFFLINE`, as Tignes out of season) is skipped, and the
  weekly [catalog check](../.github/workflows/catalog-check.yml) fails when an entry
  is gone.
- A Swiss system whose positions are over a week old, or never sent, counts as
  inactive, as Bird in Biel and Schaffhausen. Bird Grenchen, inactive since August
  2026, is left out of collection with its town (`LEFT_OUT_SWISS_SYSTEMS`).
- Velospot's copy on sharedmobility.ch, 15 to 75 minutes behind, gave way to the
  PubliBike app's station list (feed `publibike-stations`), which gives its
  station bikes too (feed `switzerland:publibike_ch_bikes`, from 2 December 2026).

The alert rules:

| Rule | Fires when |
| --- | --- |
| ScootRadar cache target down | Prometheus cannot scrape the cache for 3 minutes |
| ScootRadar serves no scooters | every feed has expired for 5 minutes |
| ScootRadar down for 15 minutes | either of the two above has held for 15 minutes: users see no scooters. The one rule sent to Telegram (see below) |
| ScootRadar collector stalled | no collection has finished for 5 minutes (Swiss feeds alone finish one every few seconds) |
| ScootRadar feed stopped | a feed served more than half of the last 7 days has been expired for 10 minutes (15 for Voi Switzerland, as Sentry), by its cadence's rule; one alert per feed, but one for Voi's twelve feeds through NRW.Mobidrom, `germany:voi_de_nrw`, whose value is how many of them are expired: the platform stalls them together, three times in the week of 14 December 2026, when they fired up to 12 alerts at once (silence it on that feed label). Not in its seasonal pause, whose days count as served, so a feed that does not come back after its season is reported; nor under a night ban at all its service areas, until 30 minutes after it, as Sentry (the ban holds the feed out for 20 minutes after it ends, then the rule waits its 10). |
| ScootRadar feed standing still | a feed outside its seasonal pause has had no new data for a day though it is asked: it answers with the same old data, or not at all; one alert per feed until it moves again, a warning in Grafana only (see [What a rider would see wrong](#what-a-rider-would-see-wrong)) |
| ScootRadar towns newly empty | towns of an operator in a country have listed no available scooter for 3 days, or no more than a stray or two, and did in the 3 days before, outside their seasonal pause and not in a town it is known to have left (see [Empty feeds](#empty-feeds)); one alert per operator and country, with the number of towns in its label `towns`, for about 3 days; a warning in Grafana only. "Feed empty" until 24 December 2026 |
| ScootRadar fleet dropped | of the feeds that answered an hour ago and still do, a provider lists at least 40% fewer scooters than an hour before, from 500 or more, for 25 minutes; one alert per provider, a warning in Grafana only. Several at once is a failure of the mobile networks, not ours (see [Fleets that fall together](#fleets-that-fall-together)) |
| ScootRadar company gone from a country | all of an operator's towns in a country, by its public feeds or by its app's rider map, each apart, together list at most 2% of the scooters they did at this hour in the last three days, from 300 or more in three towns or more, for an hour, while the feeds answer; one alert per operator, country and way of reading, for up to three days, a warning in Grafana only (see [A company gone from a country](#a-company-gone-from-a-country)) |
| ScootRadar town halved | a feed, or a town read in groups, that listed 200 scooters or more at this hour yesterday lists at most half of them, for 2 hours, while its feed answers; one alert per town, grouped by provider, a warning in Grafana only (see [Towns that lose half their scooters](#towns-that-lose-half-their-scooters)) |
| ScootRadar storehouse on the map | half of a feed's free vehicles, and 30 or more, have stood within 180 m of each other for a day, and did not a week before; one alert per feed, grouped by provider, until the seventh day, a warning in Grafana only (see [What a rider would see wrong](#what-a-rider-would-see-wrong)) |
| ScootRadar feed discovery stale | no successful discovery for 2 hours |
| ScootRadar source changed shape | a reader of a docked share's own station list that is not a GBFS feed (Malmö by bike's, Le Vélo par TBM's, StadtRAD Hamburg's, NS's list of OV-fiets' locations), or of CROW's list of the Netherlands' shared vehicles, did not know the shape of its answer twice or more in an hour, for 10 minutes (`scootradar_source_shape_errors_total`); one alert per reader, a warning in Grafana only. The source changed without a word: read it by hand, mend the reader and its saved sample, deploy the cache |
| ScootRadar field nobody reads | a kind of reply has had, in the last 6 hours, a filled field that neither its reader nor `data/feed-fields.json` knows (`scootradar_feed_field_unread`), for an hour; one alert per kind of reply, with the number of fields in its label `fields`, a warning in Grafana only (see [Fields nobody reads](#fields-nobody-reads)) |
| ScootRadar Whoosh ride area past its bounds | a Whoosh region's ride area reaches past its reviewed bounds, for 10 minutes (the last `scootradar_whoosh_ride_area_overshoot_meters` within 36 hours over 0, so that a restart, which clears the gauge until the region's next daily sweep, does not end it); one alert per feed, a warning in Grafana only. It ends at the first sweep within the bounds, up to a day after the fix. Up to 1 km the feed still serves, without the strip beyond; further, the sweep fails and "feed stopped" follows. Read the envelope from `whoosh_area_crosses_coverage`, move the bound in the feed's catalog, deploy the cache ([Whoosh](whoosh-app-map.md)) |
| ScootRadar cache restarting | one build has restarted more than three times in an hour (a deploy is not counted) |
| ScootRadar cache memory high | over 2.7 GB, or a V8 heap over 2.1 GB, for 15 minutes (the container's limit is 3072 MiB, of which the cache gives the heap 2304 MiB, and the heap runs out first) |
| ScootRadar Geoapify near its daily limit | address searches sent Geoapify over 2,400 requests in 24 hours (its free plan allows 3,000 a day); a rolling day, so it fires no later than the calendar day does |
| ScootRadar possible scraper | in the last hour a visitor asked for 32 areas or more in a quarter hour, over 50 requests went uncollected past a visitor's areas, over 20 asked for a box no screen shows, over 200 came from `other` clients (which the Worker refuses: these passed it), or over 200 were of browsers asked for a map pass first (428); or a visitor without a map pass has kept feeds collected 32 quarter hours today (see [Scraping](#scraping)); not our own checks, which carry the audit token; a warning, which clears an hour after (the last at the end of the UTC day) |
| ScootRadar own checks above normal | in the last hour the requests that carry our own audit token went past twice our scripts' busiest hour, that of the check of all towns on 23 December 2026 (333 requests, 61 uncollected, 12 for a box no screen shows): over 666, 122 or 24, or 4 quarter hours or more with a sweep of 32 areas; what a stranger with a leaked token would set off, as "possible scraper" leaves the token's requests out (see [Scraping](#scraping)); a warning in Grafana only, which clears an hour after |
| ScootRadar audit token used from elsewhere | in the last hour a request to the website carried our own audit token from an address the Worker secret `SCOOTER_AUDIT_PLACES` does not name, at the first one, or in the last 24 hours the daily live contract's one request, which GitHub sends from another address each day, came more than 3 times (see [Scraping](#scraping)); a warning in Grafana only, without delay, which clears an hour after the last. With that secret missing or empty, every request with the token sets it off, our own too |

While the cache cannot be scraped, as for a moment during a deploy, every rule but
"target down" keeps its last state rather than resolving and firing again. So every
rule must answer 0 when all is well, never nothing: "feed stopped" answers 0 for each
feed it covers rather than filtering with `== 1`. When it filtered, a feed that
recovered before its 10 minutes left the answer empty, and Grafana kept the pending
alert and fired it anyway, as for six Beryl feeds on 12 October 2026.

"Feed stopped" measures how much of the last 7 days a feed was served every two
hours, not every 5 minutes. A feed is served when it has not expired or while it is
paused (`1 - expired × (1 - paused)`): the cache sets exactly one of ok, failing and
expired, and exports `scootradar_feed_paused` for every feed with a state, so each
series is read once. Read every 5 minutes, the 7 days of every feed took Prometheus
about 29 seconds, against Grafana's 30, and the rule timed out 46 times on the night
of 1 November 2026, mostly from 03:18 to 04:32 UTC. Every half hour it took about 8,
gave the same answer, and moved no feed's share across half (at most 3.5 points).
Every two hours, since 2 November 2026, it takes about 4.7, and gave the same answers
as every half hour at eight times from 26 October to 2 November: among them Voi's
twelve NRW feeds firing on the 26th and Swiss Lime's three during the hub's outage.
The two-hour share stayed within 1.2 points of the half-hour one for a feed with a
week of history, and within 14 for one only a few hours old, none of them near half.
A feed younger than two hours has no reading until the next even hour UTC, so it
cannot fire before.

"Cache restarting" counts the restarts of one build, by joining the start time with
`scootradar_build_info`: a deploy starts another build, so its series begins without a
change. Every commit that changes the cache deploys it once CI passes, and for about a
minute the old and the new container both answer on `scootradar-cache:3001`, so
Prometheus reads one, then the other. When the rule counted every change of the start
time, one deploy made three, and the second deploy within an hour fired it: seven times
from 11 to 13 October 2026, with no crash.

Two rules watched the Ryde bridge on the Mac (docs/ryde-bridge.md) from 21 and
27 November 2026: "ScootRadar Ryde bridge stopped", sent to Telegram, and "ScootRadar
Ryde session expired", in Grafana only. Ryde blocked the bridge's account and address on
14 December 2026, its towns are listed as not supported since
(data/unsupported-providers.json), and both rules went with it; git history keeps them
and the replay that set the first.

Since 26 October 2026 Grafana's default notification policy sends them to
`grafana-only`, a contact point with no integration: they fire in Grafana and notify
no one. Only a rule labelled `notify=user` reaches the `telegram-paul` contact point,
grouped by alert name; here that is "ScootRadar down for 15 minutes" (and, from
21 November to 14 December 2026, "ScootRadar Ryde bridge stopped"). The route sets no
repeat interval,
so an alert still firing is sent again every 4 hours, Grafana's default. A rule
takes the label from `"notify": "user"` in the source, and the sync puts it back if it
goes missing live. "Feed stopped" went to Alerting 207 times in the 14 days before, once
per feed; Grafana still shows it. "Down for 15 minutes" adds the two critical rules
that say users see nothing: the cache cannot be scraped (`up`), or every feed has
expired. Each term falls back to 0 when its series are missing, since the feed states
go stale once the cache is down, and a query error keeps its last state, so a
Prometheus outage does not reach Telegram. The Worker's last good answers (see
[DEPLOY.md](../DEPLOY.md)) are at most 15 minutes old and only for a request made
before, so by then no user has scooters: the wait is not lengthened for them.
The dashboard's "Expired, rarely served" table lists the others: silence isn't
success. A feed that dies stops alerting once it has been dead for half a week, and
moves to that table. "Oldest positions held" shows feeds coming close
to the 15-minute limit, as Swiss Voi did with its 8-minute updates published 90
seconds late, until its rider map was read on 28 October 2026; idle feeds pass it between collections, which is expected. The
"Cadence" row shows the feeds on each cadence, the collections started and the
requests sent to operators.

### Empty feeds

A feed can answer on time and list no scooter: "feed stopped" and `/ready` count it
as served. "Towns newly empty" reports a town that has listed no available standing
scooter, by `scootradar_feed_vehicles`, for 3 days, and had some in the 3 days before.
It is one alert per operator and country, and it ends by itself about 3 days later. The
dashboard's table "Towns that list no scooter" (row Towns) names the towns, the new ones
first, and keeps every other town that lists none and isn't paused.

Until 24 December 2026 the rule was called "feed empty": one alert per feed or town, for
as long as it stayed empty, so each town had to be silenced by hand. On that day 57 were
firing, 56 of them silenced, and one was news. The silences are no longer needed: those
that are left match nothing and end by themselves. A town that isn't paused and is to be
read again keeps its date in [coverage gaps](coverage-gaps.md#dates-to-check-again); no
alert repeats it when a silence ends.

What the old rule found, with the silences of the time: Lime's
Winterthur, Zug and Wetzikon systems were the first, empty since at least 11 October
2026; they are left out of collection since 15 October 2026, and Hopp Siglufjörður,
Dott Tignes (now paused out of season) and Dott Bourgoin-Jallieu were settled the same
day. Hopp Dalvík and Bird Leduc, emptied for the winter on 20 and 21 October 2026, were
paused on 22 October, before their alerts were due, and Hopp Ólafsvík, emptied on the
22nd, from the 23rd. Hopp Stykkishólmur, emptied on 25 October, is paused from the 26th,
after its alert fired on the 28th. Bird Penticton is paused from 1 November 2026, when the
city's notice ends its season, and Bird Pickering, whose page ends its season in October. Lime Târgoviște, emptied on 30 October, is paused from that day, after its two groups' alerts fired on 2 November. Dott Pietarsaari and Hopp's Faliraki feed, emptied on 31 October, are paused from that day, after their alerts fired on 3 November. Voi Jyväskylä, emptied on 2 November, is paused from the 3rd until the streets are clear, after its alert fired on 5 November; Dott's Katowice and Chorzów, Częstochowa, Nowy Targ, Radzionków and Zawiercie, emptied the same afternoon, publish no season, so their alerts are silenced until 1 December, as Lubliniec's. Bird Windsor and Oshawa and Vaughan's Lime and Bird, emptied from 1 to 4 November, are paused before their alerts were due, Windsor from 1 November and Oshawa from 2 November until 1 April and Vaughan from 1 November until 1 May; Hoppy Kos, emptied on 3 November with no season published, is silenced until 1 April 2027, as Hoppy Zakynthos, emptied on 27 October. Dott Budapest, Dunaújváros and Pápa, emptied on 4 November as Dott is reported leaving Hungary, and Dott Piraeus, empty from 2 November, are silenced until 1 December, as Dott Hatvan, and are retired then if still empty. Bird Calgary, whose feed froze on one scooter on 22 November and has listed none or that one since, is paused from that day until the streets are clear, after its feed-stopped issue regressed on 24 November. Ryde's rider-map feeds in Jyväskylä, Kuopio, Joensuu, Vaasa and Seinäjoki and in Luleå, Umeå, Sundsvall, Östersund, Borlänge and Varberg listed their last scooters from 11 to 21 November (Luleå, Umeå and Varberg none since at least 10 November), while the bridge read their groups on time; their 298 group alerts all fired at 14:00 UTC on 24 November because the bridge's outage had paused the feeds until about 14:00 on the 21st, and a feed paused in the last 3 days is left out. None publishes a season, so they are silenced until 1 May 2027, as Lime's Ajax, Regina and Montréal's Parc Jean-Drapeau, emptied from 14 to 16 November, and Dott's Finnish towns outside Helsinki, Espoo, Vantaa, Kerava, Porvoo, Nokia and Salo, emptied from 11 to 23 November; Lime Târgu Mureș, emptied on 13 November, is silenced until 1 April 2027, as Târgoviște. Dott's Kraków, Oświęcim and Chrzanów, emptied on 23 and 24 November (Dott's own map, read from Netcup on the 25th, held none in Kraków and 717 in central Warsaw), Skawina, Świdnica, Oleśnica, Międzyzdroje, Rewal, Zwickau and Győr are silenced until 1 December, as Dott's other Polish and Hungarian towns ([coverage gaps](coverage-gaps.md#dates-to-check-again)). Read again on 1 December, the Hungarian towns, Piraeus and Beam Penang were retired; Dott's Polish towns, with Płock and Świnoujście, emptied since, are silenced until 15 March 2027 as a winter pause with no set end, Dott Zwickau and Jeddah until 15 January 2027, and Ryde Hämeenlinna, Pori and Lahti, emptied from 26 to 28 November, until 1 May 2027, as Ryde's other northern towns. The rest that had fired were read the same day: Bird Bloomington and Jacksonville and Spin Tallahassee and East Lansing, college towns emptied in Thanksgiving week, and Beam Pyeongtaek, Bird Caleta de Fuste and JET's Sorocaba, Matinhos and Novo Hamburgo, emptied with no winter to explain it, are silenced until 15 December 2026; Zeus Ludwigsburg, whose city contract ends with 2026, until 2 January 2027; Zeus Neustadt until 15 January; Bolt's Lithuanian, Polish, Estonian and Romanian towns, Spin Minneapolis, St. Paul and Canton, Bird Mankato, Voi Gävle and zelectra Kyiv until 1 April; and Bird's Canadian towns, Hopp's and Qick's Nordic ones, Ryde Sandefjord and Luup Sapporo until 1 May. Voi Trondheim, empty from 25 November, pauses with Trondheim's season from 2 December. Read on 5 December, the 52 that had fired since were silenced the same way: twenty towns Bird and Spin left from 28 November to 2 December, as Bolt buys Spin and Bird leaves dozens of cities, and Dott Düsseldorf, whose concessions passed to Lime, Bolt and Voi on 1 December, until 4 January 2027; Spin's college towns Stillwater, Fayetteville, Moscow and St. George until 15 January; GCOO Los Angeles until 15 December; and 26 winter towns until 1 April or 1 May 2027 ([coverage gaps](coverage-gaps.md#dates-to-check-again)). Read on 15 December, Bird Bloomington and Jacksonville and Spin Auburn, Tallahassee and East Lansing were paused for the winter, and Beam Pyeongtaek, JET's Sorocaba, Matinhos and Novo Hamburgo and GCOO Los Angeles retired; Bird Caleta de Fuste goes with Bird's Spanish towns on 16 December. Ryde Asker, Dott Salo and Bird Vernon, silenced that morning with dated ends, were paused the same day by the user's answer on Desk [738]: Asker from 2 December until the streets are clear, Salo from 11 December until 20 April and Vernon from 19 November until 15 March ([coverage gaps](coverage-gaps.md#dates-to-check-again)). By the user's answer on Desk [778], on 21 December, Lime Mississauga, Voi Kristiansand / Vennesla, Sotra, Moss and Grimstad and JET Fergana and Urgench, emptied from 14 to 20 December, were paused from the first day each listed none until the streets are clear, and Hopp Egilsstaðir from 15 December until 1 May, so the map tells their winter break. On 22 December the 88 feeds and Lime towns that had emptied from 29 October to 19 December for the winter were paused the same way, each from its first day without a scooter ([coverage gaps](coverage-gaps.md#dates-to-check-again), Winter breaks of 2026); those where nothing tells a break from an end stay silenced. Spin Minneapolis, St. Paul, St. George and Salt Lake City, Voi Gävle and Zeus Neustadt, whose operators had left, were retired the same day by the user's answer on Desk [801]. Lime's Zürich, Basel and Uster groups count only while they
stand in for their national feeds: on standby they list nothing by design.

- **Not a quiet night or a snow day.** Beryl empties Bournemouth and Brighton every
  night and Voi its Oslo feed during the night ban; Bird lists nothing in Calgary on a
  snow day.
- **A stray or two count as none.** Until 23 December 2026 a single scooter in 3 days kept a
  feed quiet, so nothing told of Bolt's Tallinn, 3,488 scooters on 8 December and one
  forgotten in the street from the 16th, nor of Narva, Kohtla-Järve, Arad and Voi's Arendal.
  A town that usually lists 20 or more now counts as empty with at most 2 scooters in the 3
  days, or 2 % of its usual count. "Usual" is the highest of seven counts from 4 days to 27
  days and 8 hours before, at hours of the day that differ so that no night ban hides them
  all. A town of fewer than 20 is empty at none.
- **Only when it is new.** The town must have listed more than its strays from 3 to 6 days
  before. So the alert lasts about 3 days, and a town that was already empty says nothing
  more. A town whose pause ended, or whose feed had been down more than half of the time, 3
  to 6 days before is reported too if it comes back with no scooter.
- **Not in a seasonal pause.** A feed paused at any time in the last 3 days is left
  out, so one whose season has ended has 3 days to bring its scooters back. A pause
  with no set end, until the streets are clear (Ryde in Skien and Porsgrunn from 15
  December), ends on 1 May at the latest, so the alerts are back by then. A region
  Whoosh says is closed for the season (Almaty, Astana and Zapopan from 24 October
  2026) is paused the same way until Whoosh says it is open again.
- **Not in a town its operator has left.** A town of `data/departed-providers.json` is left
  out from the day it names (`scootradar_feed_left`), since 28 December 2026: the map already
  says so there. Until then the alert told of Yonkers, which Bird had left the week before,
  and of New York, left on the 1st, whose feed listed one last scooter on the 23rd.
- **Feeds that list nothing at all.** Bird's town with no scooter and no time (read
  as an empty town since its Canadian feeds), Bird's town left with a few scooters
  still listed, none of which could be rented in the last day (`isLeftoverStatus`:
  Bird's time is its newest scooter's report, so St. Louis, Palermo and Santa Monica,
  whose last scooters were reserved, disabled, flat or days silent, expired as feeds
  that stopped until 30 November 2026, Santa Monica again each time a flat one called
  in; SCOOTRADAR-CACHE-6J), a Dott region it has paused (403
  `ERR_REGION_OFFLINE`) and a feed without a scooter type are skipped: they have no
  state, but count as empty, so a town Bird leaves for good is reported. Swiss systems
  sharedmobility.ch keeps listing after their operator stopped (Bird in Biel) are
  skipped as inactive and left out.
- **Not a feed that does not answer.** One expired over half of the last day is
  "feed stopped"'s, then the "Expired, rarely served" table's.
- **Not one part of a Lime town.** Lime's rider map is read in groups of map cells
  (`lime_…_app_<town>_000` and on, src/lib/limeGrid.ts), each once in 72 hours, and a
  group over cells where no scooter stands lists none for good: on 27 October 2026, 23
  of Doha's 32 groups, 4 of Brisbane's, one of Santiago's and one of Naha's, while each
  town held its usual fleet. A town is counted only if every group of its town has
  listed none for 3 days, and since 4 December 2026 once, under its first group's id
  (`…_000`): that morning the rule fired 514 times by group, 375 of them for the groups
  of Ryde's 14 Finnish and Swedish towns, where 123 feeds and towns were empty.
- **One alert per operator and country.** An operator whose towns all empty at once is one
  alert. The number of its towns is the label `towns`, so one more town that empties is a new
  alert with its own start, even while the first still fires.
- **Followed for 3 days.** A town is reported only if Prometheus held scooters of it 3 to 6
  days ago, so a new feed, or one skipped before its vehicles were exported (15 October
  2026), waits.

The rule reads each feed's last 3 days and the 3 before once, and the older counts as single
points, since a range of a month took 17 to 28 of Grafana's 30 seconds. It took 8 to 11 on 24
December 2026, the old rule 7 to 10. The two were compared town by town once a day from 17 to
24 December. The old one started 21 alerts; the new one held all those towns but Bolt's
Estonian areas 16 and 477, empty since the 10th, whose old alert ended and came back three
times. It also held three towns the old one did not. It would have been one alert on the
24th, and three to seven on the four days before.

When it fires, check the operator's app or site and the town's pages, then add a
`seasonal` window to the catalog if the city or the operator publishes one, or remove
the feed and record it in [coverage gaps](coverage-gaps.md), or write there the date to
look again. A Swiss system comes from sharedmobility.ch or `OPERATOR_SWISS_SYSTEMS`,
not a catalog: add its id to `LEFT_OUT_SWISS_SYSTEMS` in `src/lib/feedCoverage.ts`, and
remove it from `OPERATOR_SWISS_SYSTEMS` if it is there, take its operator out of its
town's `providers` in `data/swiss-scooter-areas.json`, and the town itself if no other
operator serves it.

### Fleets that fall together

Scooters report over mobile networks, on SIM cards of a few worldwide providers, and an
operator takes one it no longer hears from off its map. When those providers fail, many
fleets shrink at once while every feed answers on time and reads "ok". On 21 December
2026 an exchange that carries roaming traffic between mobile networks (GRX) failed from
about 12:50 UTC, by [Hologram](https://stspg.io/xxcdbmz647nk),
[Onomondo](https://stspg.io/089hyk2qfyvq), [Particle](https://stspg.io/m6xznqdy1bzx),
[Easee](https://stspg.io/5qs9mt412yb8), [emnify](https://stspg.io/stsxvn1wzpfz) and
[Soracom](https://status.soracom.io/). From 12:52 the map lost 45,000 of 933,000
scooters in an hour: Ryde fell from 11,800 to 614, Luup's Tokyo from 11,900 to 13, and
Veo, Pony, Moin, Yoio, Spin, Bird, Lyft and some towns of Lime, Dott, Hopp and Bolt by a
part of their fleets. They came back scooter by scooter, most by 14:30, Ryde's by 21:30.
Bolt's in Zürich and Basel fell from 954 to 365 and from 170 to 73 over two hours and
came back together at 18:20, as the scooters of one SIM provider would, while Bolt's other towns,
read with the same account from the same address, held. In the same hours Dott lost 44%
of its scooters in Basel and 36% in Zürich, and Voi a quarter of its Swiss ones, from
other servers.

To tell it from a fault of ours: feeds read as one document (Veo's, Spin's, Bird's) fall
as well as swept maps, each town by its own share, other towns of the same operator and
account hold, and the scooters return gradually. A sweep that misses a part fails and
keeps the last one, so a part never stands for the whole. A group of Lime's map that
nobody looks at is read once in 72 hours, so it may show the outage's count for days:
Athens and Bergen did until someone looked, the next morning.

"Fleet dropped" (since 22 December 2026) reports a provider that lists 40% fewer
scooters than an hour before, one alert each, so such a failure shows as several at once.
It compares the same feeds at both times, those that answered at both: a feed that
expires is the feed-stopped alert's, and a retired or new one is no fall. Feeds in their
seasonal pause or their night ban are left out. It waits 25 minutes, longer than the 20
between two collections of an idle feed, so one odd answer does not fire it. Replayed
over the 15 days to 22 December, it fires four times, all on the 21st: Luup, Ryde, Pony
and Moin, while Veo's and Yoio's falls came back above 60% within 20 minutes. In every
other hour of those days no provider of 500 scooters lost more than 11%, and leaving the
paused and banned feeds in changed nothing. It does not see a slower fall, as Bolt's in
Zürich that day, nor one town's among many, and it ends about an hour after the fall,
whether or not the scooters are back: look in the alert's history in Grafana.

### A company gone from a country

On 1 January 2027 Bird's rider map emptied in the whole United States overnight: about
4,000 scooters in Bird's towns on it and 450 in Spin's. "Towns newly empty" waits three
days, "town halved" told of Austin and Charlotte as if each were a case of its own, and
"fleet dropped" adds up an operator over the world and looks back one hour.

"Company gone from a country" (since 2 January 2027) adds up an operator's towns in one
country and compares them with the same hour of the three days before, each feed at its
best, so that nights do not count. It fires when 2% or less is left, for an hour. Three
things keep it quiet: 300 scooters or more in three towns or more, which leaves small
countries, and operators with one or two feeds in a country, as Voi with its one for
Switzerland, to "town halved" and "towns newly empty"; no feed that is expired, in its
pause, under a night ban or left by its operator; and 2%, not 5%, since Voi's night bans
in Norway left 3% of its scooters before the cache knew of Stavanger's. On 2 January 77
operators and countries were large enough, with 93% of the scooters. When the mobile
networks fail (see [Fleets that fall together](#fleets-that-fall-together)) it could tell
of one too: on 21 December Ryde's public feeds in Norway fell to 5%, and were under 10%
for forty minutes.

It counts an operator's public feeds and its app's rider map apart (label `read`): Bird's
public feeds went on naming thousands that night, and a sum of both would have hidden it.

A rider map's town that nobody looks at is read once a day, and a group of Lime's or
Ryde's once in 72 hours, so there it tells only after the last town is read. Bird's were
read empty from 14:25 to 19:05 UTC that day; it would have fired at 20:05. Replayed over
the 21 days to 2 January it fires three times: for Bird that day, for Spin an hour past
midnight, and for Dott in Finland, whose four towns closed for the winter on 11 December.

### Towns that lose half their scooters

"Fleet dropped" sums an operator over all its towns and looks back an hour, and "feed
empty" waits for three days without a scooter, so between them a town could lose most of
its fleet unseen. On 23 December 2026 Lime's Minneapolis went from 396 scooters to none and
St. Paul's from 77, in the winter's first big snowstorm (both cities declared a snow
emergency from 21:00 that day), and Milwaukee's from 1,211 to 717, by our reading of its
map, which was right: read again on the 24th, both Twin Cities held none. No alert fired.

"Town halved" (since 24 December 2026) compares each feed, or each town that Lime's or
Ryde's map is read in groups of, with the same hour of the day before, so that nights do
not count. Replayed by the hour over the 14 days to 24 December, it fires about three times
a day: nearly all for towns taken in for the winter (Helsinki, Espoo, Turku, Tallinn,
Tartu), days before "feed empty" told of them, JET's Tashkent once, from 2,849 to 6, and
many at once on the 21st, when the scooters' mobile networks failed. It ends by itself
within a day.

It leaves out a feed whose towns are under a night ban (`scootradar_feed_curfewed`), which
closes them on some nights only. On 25 December 2026 it still told of Voi's Stavanger and
Sandnes from 01:07 to 04:05 UTC: Stavanger bans the nights before a Saturday, a Sunday or a
holiday, Sandnes none, and Voi closes both, so since then the gauge follows Stavanger's ban
for that feed, and Kristiansand's for Voi's Kristiansand and Vennesla. The 1,014 feeds that
listed 200 scooters or more between 9 and 25 December were looked through for falls to half
that were back within 14 hours: no other feed closed on some nights outside the bans.

It misses a slower fall, and may miss a Lime town's: when nobody looks at one, each of
its groups is read once in 72 hours, so the town falls in steps over three days. Lime's
Milwaukee went from 2,788 on 9 December to 717 on the 24th and never by half in a day;
Minneapolis and St. Paul had lost over half of theirs by the 11th, which it would have told.

### What a rider would see wrong

A feed can answer on time and the map still mislead. On 25 December 2026 a hundred towns,
drawn from the week's map requests, were looked at as a rider sees them: a third were right,
two thirds had a small blemish and three misled, all with every feed "ok". Six counts
now find by themselves what that look found by eye, and two of them, the first ones here,
have an alert. They are on the dashboard, in the row "What a rider would see wrong", and in
a line each by `npm run check:map`, which asks the same questions for now and for the day
before and names what is new. It is part of the daily check.

- **Vehicles in one spot.** Half of a feed's free vehicles or more, and at least 30, within
  180 m: a storehouse, as a rule. The cache looks through its snapshot an hour after its
  start and every six hours (`server/mapChecks.ts`), under a second in slices of 20 ms.
  Vehicles at a station do not count. The first look, on 26 December, named nine of 1,500
  feeds: Veo's Syracuse (487 of 561), Rochester (all 341), Cleveland, New Brunswick and
  Toledo, Bird's Eau Claire, nextbike in Kosovo and Banja Luka, and Zippy's Langebaan. It
  misses a yard that holds less than half, as Veo's in Columbus with a fifth.
  "Storehouse on the map" tells of each new one after a day. Pause the town if its season is
  over: in a pause a feed of Veo's with nine in ten of its vehicles in one spot, and at least
  10, lists nothing, until some stand elsewhere (`inStorehouse`, `server/collectFeed.ts`).
  Another operator's paused feed shows what it lists: if its yard shows too, add the operator
  there. A fleet on its way in or out passes by itself.
- **Feeds standing still.** Asked for more than a day without new data. The map says there
  is none, which is right, but "feed stopped" ends after three and a half days and the feed
  was then forgotten. "Feed standing still" stays until the data moves or somebody silences
  it, with the day to look again in [coverage gaps](coverage-gaps.md#dates-to-check-again).
  Over the three weeks to 26 December it would have named four: Bird Zürich, OV-fiets,
  Whoosh São Paulo and StadtRAD Hamburg.
- **Towns that open on nothing.** 20 vehicles or more in the town and none in a phone's first
  view of it, 1 km by 2 at its centre. Sorted by the week's requests. Move the centre in
  `data/town-centres.json` to where the vehicles are, if that is still the town's middle.
  A town in whose box only a neighbour's vehicles stand is in the list too, and stays.
- **"Zones not known here".** By town, how often the map had to say so: where reading a
  city's rules would serve the most riders. It is no fault, and never an alert.
- **Bans to look at.** A no-riding or no-parking area over 1 km² with 20 or more of the
  others' scooters inside and none of its own operator's. Where the others stand as close
  together inside as around it, it is taken for the operator's own edge and drawn only when
  that operator is shown alone (`server/zoneEdges.ts`); where they are fewer, it may be a ban
  for everyone, as at Newark's airport, and is drawn. The panel lists the second kind, and
  how many of the first each feed has. Counted when a town's zones are read, so a town nobody
  opened since the last start is missing.
- **Towns empty for two weeks**, neither paused nor in `data/departed-providers.json`: the
  older table "Towns that list no scooter" (row Towns), where "Most, last 14 days" is 0.
  "Towns newly empty" tells of a town for three days only, so one that nobody settled then
  would show an operator with 0 scooters for good.

### Fields nobody reads

An operator's reply may hold more than our reader takes from it, and gain a field any day.
The cache therefore looks through the replies it reads anyway (src/lib/feedFields.ts): each
public document again after twelve hours, each app map's reply every ten minutes, a sample
of 200 entries of a long list. It keeps the names of the fields and how often they are
filled, never a value, and asks no operator for anything.

`data/feed-fields.json` says of each kind of reply what its reader uses (`read`) and what is
left out, with the reason (`left`). In a path `[]` is a list, `*` any one name, as a language,
and `.**` at the end all there is below. Public documents go by their GBFS name
(`gbfs/vehicle_types`), whatever the version, those of a share with a format of its own by
their host (`json/api.tfl.gov.uk`), and app maps by operator (`bolt/vehicles`). A field that
is filled and in neither list is counted in `scootradar_feed_field_unread{reader,field}`, of
an unknown object only the object; one that is 0 or false everywhere is not.
A field that is empty in every reply is in neither list, so that it shows by itself the day an
operator fills it. On 24 December 2026 every filled field was decided on: 45 kinds of reply,
417 fields read and 416 left out.

For a field that shows up, look at what it holds in a reply the cache has already asked for,
then choose one of three:

- Read it, if the map or a town's page already shows the like for other operators, and move it
  to `read`.
- Propose it, if riders would see it for the first time, and put it in `left` as "not shown".
- Put it in `left` with the reason: a number of the operator's own, the same thing said twice,
  the state of the reply itself.

The whole table, by host, is in `feed-fields.json` beside the snapshot, written every hour.
A restart begins it again.

## Scraping

Every scooter position the map shows is public: a scraper is someone collecting them
with requests a map would not make, for a copy of the map or for the operators'
data. Since 6 November 2026:

- The Worker limits each visitor, an IPv4 address or an IPv6 /64, to 60 requests for
  scooters a minute at each Cloudflare location, and the cache to 60 a minute.
- A box wider or taller than 16,384 pixels at its zoom, which no screen shows (four 4K
  screens across), is answered at the highest zoom it fits: clusters, or the city
  totals for a country, rather than every scooter in it. One request holds a town's
  positions at most. Without a zoom (unclustered), a box gets every scooter only where
  it fits at zoom 16 (`scooterAnswerZoom` in `src/lib/answerZoom.ts`).
- A visitor keeps the feeds of 32 areas collected in a quarter hour. Their requests
  for any other area are answered from what the cache holds, collecting nothing, until
  the quarter hour ends: a sweep of a country takes no more of the operators' accounts
  than 32 towns, and its positions grow old. Our own audits through `/api/scooters`
  are held to it too: pace a sweep of many towns to 32 a quarter hour.
- Since 8 November 2026 a request keeps collected only the feeds within about 80 km
  of the middle of its view (`DEMAND_REACH_DEGREES` in `src/lib/scooterSnapshots.ts`),
  as far as a 1920 by 1080 screen shows at zoom 11. A box as wide as a country, which
  is answered at zoom 11 as clusters and charged for the one area its middle is in,
  had every feed in it collected every minute: 181 in one, 122 of them rider apps.
- `/feeds` and the detail of `/health` and `/ready` on scooter-data.plhery.com, which
  name the operators' apps the cache reads, need the metrics token ([DEPLOY.md](../DEPLOY.md)).
- Since 7 November 2026 an answer names each scooter by a random id of the cache's own,
  not the operator's (`server/publicVehicleIds.ts`). The operators' rider maps keep a
  scooter's id from ride to ride, so their ids would let anyone rebuild every trip,
  which an operator's GBFS feed prevents by giving a scooter a new id after each ride.
  A scooter keeps its id while it stands within 100 m of where it got it, in the
  answers or missing from them for up to a day (`PUBLIC_ID_KEPT_MS`), and gets a new
  one once it has moved further, as after a ride. One of Bird's, Spin's or Bolt's own
  GBFS feeds, whose licences cap how long their data may be kept, gets a new one after
  5 minutes missing (`PUBLIC_ID_CAPPED_KEPT_MS`). The ids are saved beside the
  snapshot in `public-ids.json`, every five minutes and on shutdown, and a restart
  takes back those still in their time, so a deploy keeps them, but for a scooter
  first named after the old cache's last save and those of the capped feeds, which
  are not saved. Until 1 December 2026 they were saved every minute, 7.9 MB each
  time, when 93 of the 67,682 ids had been in an answer in the last five minutes. Until 10 November 2026 (ece051cc) they lived
  in memory only: a scooter missing for 5 minutes got a new id, and a restart renewed
  them all. The web, iPhone and Android apps follow a scooter to its new id (one of its
  operator within 15 m of where it stood), as they did for Bird's and Pony's own
  feeds, which change them on every read. A rental link comes whole from the
  operator's feed and does not use the id.

Since 18 November 2026 the cache collects only for our maps and apps
(`src/lib/scooterClient.ts`). The Worker tells it who asks, in `X-Scooter-Client`,
which it believes only with its token:

- `verified`: a map holding the map pass (below): a browser its cookie, an app its header;
- `map`: a request naming its view (`X-Scooter-View`), as the website's map, the
  iPhone app and the Android app send;
- `app`: an iPhone or Android app too old to name it, by its user agent
  (`ScootRadar/…`, `okhttp/…`);
- `other`: anything else, as a script. Since 20 November 2026 the Worker refuses it
  (403, "The scooter data is only for the ScootRadar map and apps.") wherever
  `MAP_PASS_SECRET` is set, and the cache never sees it; the zones are still answered.
  Before, it was answered from what the cache held, collecting nothing, which still
  gave it every scooter the maps' views had collected: on 19 and 20 November a script
  on a German home line, under a bare `Mozilla/5.0`, polled Mainz and Wiesbaden every
  10 to 20 minutes, some 3,700 requests a day. On 18 November 2026 a script polling
  North Rhine-Westphalia under its own user agent made some 2,800 requests in seven
  and a half hours, each read setting the region's feeds collecting.

Since 21 November 2026 the Worker also refuses (403) a request for scooters or zones
whose user agent is neither a browser's nor our apps', even one naming a view or
holding a pass: a browser's starts `Mozilla/5.0 (` with its platform and names
`AppleWebKit/` (Safari, Chrome, Edge, Samsung, in-app web views) or `Gecko/` (Firefox)
(`isBrowserUserAgent` in `src/lib/scooterClient.ts`). From 13 to 20 November 2026 every
request for scooters under any other was a script's: the bare `Mozilla/5.0`,
`NRW-availability-pilot`, `PiHomeSystem/1.0`, curl, Node, Python, none, and crawlers'
`Mozilla/5.0 AppleWebKit/…; compatible; …`. A script copying a browser's whole user
agent still gets past it, to the rules below. The rest of the API (`/api/geocode`,
`/api/pass`, …) is not held to it.

Our own scripts (the daily live contract, the performance check, the landing images,
audits) send the Worker secret `SCOOTER_AUDIT_TOKEN` in `X-Scooter-Audit` and count as
`verified`: `scripts/auditHeaders.mjs` reads it from `SCOOTRADAR_AUDIT_TOKEN` or
`~/.config/scootradar/audit-token` ([DEPLOY.md](../DEPLOY.md), "Map passes"). An audit
with `curl` sends `-H "X-Scooter-Audit: $(cat ~/.config/scootradar/audit-token)"`;
without it, production answers 403. A check in a headless browser, under a browser's or a
phone's user agent, sends it with each request to scootradar.com too. Since 24 December
2026 the Worker, once it has checked the token, tells the cache which requests are ours
(`X-Scooter-Ours`), which counts them apart (`scootradar_own_checks_total`): they set off
no "possible scraper", as two of our audits had on the 23rd (18:45 and 21:30 UTC), and are
in no count of riders. They are held to the same limits, their address's, together with
whatever else asks from there: the token opens no more of the map than before that day.
Nothing else makes a request ours: a user agent such as `scootradar-research/1.0`, our
server's address or an `X-Scooter-Ours` a client sends counts for nothing.

Were the token to leak, its use would be in no count of riders, so two rules watch it.
"Own checks above normal" fires past twice what our scripts made in their busiest hour.
"Audit token used from elsewhere" fires at the first request with it, for whatever page or
data, from an address that is none of ours (`src/lib/auditPlaces.ts`): the Worker compares
the visitor's address with the secret `SCOOTER_AUDIT_PLACES` ([DEPLOY.md](../DEPLOY.md),
"Map passes") and tells the cache no more than that it was another. A request without the
token is not looked at, and what a request is answered does not change. One request may
come from anywhere, up to 3 times in 24 hours: the daily live contract's, which GitHub
sends from another address each day, matched whole, path and query (`src/lib/dailyCheck.ts`).
If the rule fires, ask first whether one of our places has a new address, the Mac's line
above all, and put the list again; if not, find the client in Cloudflare's GraphQL and
replace the token. The daily check prints the day's count and gives it as a suspicion.

The website's map proves it is a browser with Cloudflare Turnstile, invisible
(`src/lib/mapPassClient.ts`). An answer for scooters to a request without a pass says
so (`X-Scooter-Pass: none`); 3 seconds later, once its scooters are shown, the map
loads Turnstile's script with the page's nonce, renders the widget out of sight and
posts its token to `/api/pass`, at most once every 10 minutes and never in the way of
its own requests. A check that fails is made again by Turnstile for up to half a minute,
and one is made again 30 seconds after the last where the pass had counted and no longer
does, as once a phone has changed network. The Worker checks the token with Cloudflare (`siteverify`), for
`scootradar.com` and the widget's action `map`, and sets a cookie for 24 hours,
`__Host-scootradar-pass`: when it expires and an HMAC of that and the visitor's
network (`src/lib/mapPass.ts`), no identifier, so it is no use from another network.
Since 25 December 2026 it answers the pass too, which the page keeps in memory and sends
in `X-Scooter-Pass`, as the apps do, for browsers that refuse the cookie.
A refusal is logged as `map_pass_refused` with Turnstile's error codes, a failure to
ask as `map_pass_unverified`. The widget, its keys and their rotation are in
[DEPLOY.md](../DEPLOY.md), "Map passes".

Since 20 November 2026 a browser gets scooters without a pass only for its network's
first 20 requests of the UTC day (`PASS_GRACE_REQUESTS` in `server/visitorLedger.ts`),
enough for a first load while Turnstile runs, a slow phone and a few devices behind one
address. The Worker says Turnstile could give it a pass, in `X-Scooter-Pass-Check:
turnstile`, on a request for scooters without a pass from a browser (not `ScootRadar/…`
nor `okhttp/…`) to `https://scootradar.com` with both secrets set; the cache believes it
only with its token. Past the 20, it answers such a request 428 with no scooters
(`scootradar_pass_required_total`) until it comes with a pass. The web map then asks
Turnstile at once rather than 3 seconds later (`mapPassNow` in `src/lib/mapPassClient.ts`)
and asks again with its pass, under a deadline of its own. If Turnstile gives none (a
blocker, a refused check) or the pass does not count (yet another network), the map says
"ScootRadar couldn't check this browser" (`fail.unverified`) and asks both again after
30 seconds (`MAP_PASS_URGENT_RETRY_MS`); Umami's `data_error` says why there was no pass
(docs/analytics.md, `check`). A script naming a view under a browser's user agent gets
the 20, then nothing without solving Turnstile. The apps are not asked: since 20
November 2026 the user keeps them exempt by their user agents until App Attest and Play
Integrity are on most of their installs, as few look at how an app's requests are sent;
a script calling itself an app is still held by the network limits and the sustained
holds below. The day's counts live in memory, as the allowance's: a deploy gives every
network its 20 again. `requirePass: false` in `server/scooter-cache.ts` turns it off.

Without a pass, a visitor (a map not yet verified, an app, or a client claiming to be
one) may keep feeds collected 8 quarter hours of a UTC day (`UNVERIFIED_QUARTER_HOURS_PER_DAY`
in `server/visitorLedger.ts`). Since 19 November 2026 a browser is held to it: the
Worker also tells the cache whether a request is from one of our apps or a browser,
by its user agent, in `X-Scooter-Agent` (`app` for `ScootRadar/…` and `okhttp/…`,
`browser` for anything else), and past its 8 quarter hours a browser's requests are
answered from what the cache holds until the day ends. The website's map holds a pass
within seconds, so only a browser whose Turnstile check fails, or a script calling
itself a browser, comes to it. Apps are counted, not held (`enforceAllowance` in
`server/scooter-cache.ts` names the agents held), until a week of
`scootradar_visitor_days_total` shows how many of their users would reach it: a phone
network's carrier NAT puts many behind one address, and the F-Droid build has no pass.
The day's counts live in memory, so a deploy gives everyone their 8 again.

Also since 19 November 2026, a visitor that asks all day, pass or not, collects
nothing more that day (`holdSustained`): from the request that makes 12 quarter hours
with 20 requests or more, or from the one that makes the quarter hour after 8 in a
row in its run. A quarter hour joins the run once it holds 5 requests over 10 minutes
of it or more (`UNBROKEN_QUARTER_REQUESTS`, `UNBROKEN_QUARTER_SPAN_MS`), as a map left
open makes asking once a minute, or 20 requests however close together. A map is
looked at for a while and stops refreshing half an hour after the last touch; from 12
to 18 November no rider or app user came to either, while the North Rhine-Westphalia
script came to both and a home server's script polling one town to the second. A
kiosk or wall screen showing the map all day would look the same. Until 20 November a
quarter hour with a single request counted in the run, and on 19 November a home with
a few devices was held after 14 quarter hours in a row; from 13 to 19 November its
longest run with 5 requests or more was 3 (8 on a day the apps were tested there).
Until 24 November 5 requests made a quarter hour count however close together, so a
hotel's, an office's or a carrier's address whose guests each looked at the map for 5
minutes, one in each of 9 quarter hours in a row, was held until midnight UTC,
browsers and apps with a pass too (week review of 24 November 2026, W1). The scripts
keep their runs, by Cloudflare's counts of their requests by the minute: North
Rhine-Westphalia's asked about 7 times a minute (15 quarter hours in a row on 18
November); the bare `Mozilla/5.0` read Mainz and Wiesbaden in bursts of 29 requests
within a minute every 10 minutes, so that every other quarter hour held a single
burst, kept in the run by its 20 requests (79 in a row on 20 November); the home
server made 9 in a row on 14 November, each with 6 to 115 requests over 12 minutes
or more.

Each network, an IPv4 address or an IPv6 /64, browsers and apps, pass or not, may make
1,500 requests for scooters a UTC day and 300 a UTC hour (`NETWORK_REQUESTS_PER_DAY`
and `_PER_HOUR` in `server/visitorLedger.ts`); past either, its requests are answered
from what the cache holds until the day or the hour ends, counted as `daily` and
`hourly` held requests. From 12 to 18 November 2026 the busiest rider made 447 in a
day and 276 in an hour, the busiest app's address 300 and 180, and the North
Rhine-Westphalia script 2,892 in a day. A carrier's NAT, a school or a hotel puts many
riders behind one address: on 1–6 November one browser's address made some 2,600 a
day, which would have been held. The counts are kept under an HMAC of the network and
the UTC day or hour with the cache's secret `VISITOR_COUNT_SECRET`, so no address is
kept and one day's keys are not the next's. They are saved beside the snapshot in
`visitor-counts.json`, every minute and on shutdown, with only the current day's and
hour's, and taken back at a restart: a deploy gives no network its 1,500 again, but for
the requests the old cache counted after its last save. Without the secret (or one
under 32 characters), nothing is counted nor held, and the cache logs
`network_limits_off` at start; with it, `network_counts_restored` and the networks it
took back. A new secret starts every network's day afresh.

Since 19 November 2026 the Worker also tells the cache what kind of referrer a request
for scooters carries, in `X-Scooter-Referrer`, never the referrer itself: `own` for a
page of `https://scootradar.com` (the map's same-origin requests carry the page in full
under the site's `Referrer-Policy: strict-origin-when-cross-origin`), `other` for any
other, `none` for none, as the apps send (`scooterReferrer` in
`src/lib/scooterClient.ts`). The cache believes it only with its token and counts
`scootradar_scooter_requests_by_referrer_total` by agent. From 21 to 27 November 2026
browsers' requests carried `own` 1,421 to 2,162 times a day and `none` 1 to 3 times,
but for a script's 68 and 80 on the 24th and 25th; `other` never came; the apps sent
`none` only. So since 29 November 2026 (the user's go, Desk [431]) a browser's request
without a map pass that carries `other` or `none` is answered from what the cache
holds, counted as a `referrer` held request (`holdWithoutReferrer` in
`server/visitorLedger.ts`). The apps are not held by it, nor is a browser with a pass:
a rider whose referrer a privacy extension or a proxy strips holds one once Turnstile
has passed. A preview's map, on another host, carries `other` and is held. The rule
only catches lazy scripts, as a referrer is as easy to fake as a user agent. The daily
check below flags a day with 50 or more browser requests without `own`.

Who was answered 428 from 1 to 25 December 2026, by Cloudflare's requests and
Turnstile's events: 80 clients, each counted once a day. 14 were riders whose pass came seconds to two minutes
late, or was for the network they had just left; 1 refused the cookie; 6 never passed,
3 of them in the browser inside another app on an iPhone. The others were, by what they asked for, programs:
automated browsers in data centres, agents, one that opened the map at the same minutes
each day, and our own tests. No rider had lost the map to a shared address: a network's 20
are for the browsers without a pass, and one with a pass needs none of them.

If riders fail Turnstile, the daily check below reports it: browsers' asks for a pass
refused (403, `map_pass_refused`) or not checked (503, `map_pass_unverified`), and the
428s past the 20. Such a rider now gets no scooters past them. `requirePass: false` in
`server/scooter-cache.ts` turns that off, `enforceAllowance: []` the hold past 8 quarter
hours, `holdSustained: false` the hold of a visitor that asks all day, and
`holdWithoutReferrer: false` the hold of a browser without our referrer.

The apps get the same pass by proving they are ours (`src/lib/appPass.ts`), when an
answer says they have none, at most once every 10 minutes, out of sight: they ask
`/api/pass/challenge` for a challenge (48 bytes: its time, random bytes and an HMAC of
them and the network; five minutes, that network only), prove it, and post the proof
to `/api/pass`, which answers the pass and its expiry; they send it in the
`X-Scooter-Pass` header, kept on the device until it expires. The iPhone app attests a
key of the Secure Enclave with Apple's App Attest the first time (`src/lib/appAttest.ts`:
the certificate chain to Apple's App Attestation root, the nonce, our App ID, the key's
identifier, either environment: development builds use Apple's development one) and is
handed it signed by the Worker; later it signs each challenge with it, an assertion.
The Worker keeps nothing, so an assertion's counter is checked above 0 but not against
the last one: the challenge's five minutes on one network do that work. The Android
app from Google Play passes Play Integrity's verdict on a classic request whose nonce is
the challenge (`src/lib/playIntegrity.ts`): decrypted and checked in the Worker with
Play Console's keys, it must name our package and the challenge, be under five minutes
old, come from a copy Google Play recognizes (`PLAY_RECOGNIZED`) and a device that
meets `MEETS_DEVICE_INTEGRITY`. Play allows 10,000 requests a day for all users; an
app asks again only on a new network or after a day, and asks for its challenge with
`?platform=android`, which the Worker answers 503 while it has no keys for Play's
verdicts, so that none is spent before. The F-Droid build asks for no pass. A refusal is logged as `app_pass_refused` with the platform and the check that
failed (`challenge`, `chain`, `nonce`, `app`, `key`, `signature`, `device`, …), never
the key's identifier. Until enforcement, an app without a pass is the `map` it was.

Not done on purpose: Bot Fight Mode or a challenge on `/api` itself, which the iPhone
and Android apps cannot pass, and a lower limit: a map waiting for its feeds asks
every 3 seconds, 20 times a minute.

Since 17 November 2026 the web map keeps under the 60 by itself
(`src/lib/requestPace.ts`). It counts this browser's requests for scooters and zones
of the last minute, all its tabs and reloads together (in `localStorage`), and waits
with a refresh of the scooters on screen once they are 30, and with the scooters of a
view that moved, or the first a page asks for, once they are 45. Zones wait once they
are 30, for a view that moved too (`src/lib/useZoneData.ts`). After a 429 it asks
nothing by itself until the `Retry-After` has passed (60 seconds from when the 429
came), neither a refresh, a moved view nor the request for the first scooters a page
sends as it hydrates (`src/lib/useFirstScooters.ts`), or before that by the page's own
script (`src/lib/firstScootersScript.ts`), counted when sent; "Try again" still asks at once. The
refusal's end is a time of the device's clock: since 24 November 2026 a clock set back
after a 429 holds the map 5 minutes at most, the longest refusal, where it held it for as
long as the clock went back. Before, each load counted from
nothing, and a refused map asked again every 10 seconds and at each pan, so the whole
refused minute went on being asked for: on 16 and 17 November 2026 a home connection
in Munich was refused 85 and 74 times in bursts of 80 to 100 requests a minute, a map
loaded 14 times in a row. The iPhone and Android
apps don't count their requests, but builds from 22 December 2026 on wait out a 429 as
the web map does, for scooters and zones together: as long as its `Retry-After`, 5
minutes at most, or where it names none, 20 seconds, then twice as long with each
refusal in a row; "Try again" still asks at once. The builds before ask again every 10
seconds and at each pan. A browser still limited after that date is either two or more
devices behind one address or a client that is not our map.

### Daily check

The controller lane checks the day before (UTC) each day, and what the map shows wrong now
(`npm run check:map`, see [What a rider would see wrong](#what-a-rider-would-see-wrong)):

```bash
npm run check:scrapers                    # yesterday; --date=2026-11-05 for another day, today's so far
npm run check:scrapers -- --json          # the same as JSON
```

It reads the cache's counters above from Prometheus over `ssh netcup` (the visitors'
a minute after the day's end, and each sweep's quarter hour a minute after its own, as
they count a quarter hour once it has closed) and, from Cloudflare's analytics with
wrangler's login (or `CLOUDFLARE_API_TOKEN`), the `/api/scooters` requests of the
busiest outside clients, an IPv6 one by its /64, and
of those limited (429), refused (403) and asked for a pass first (428). It sets apart our own traffic: this machine and netcup, which
our checks go through (their addresses by `scootradar.com/cdn-cgi/trace`), `2a06:98c0:3600::103` (the Worker's own cache
writes, PUT 204), okhttp from `2001:4860:` (Google Play's pre-launch robots), and the
addresses given with `--own=`; no user agent of ours, which anyone can write. It exits 1
on a suspicion, 2 when a source could not be read:

- a visitor who asked for 32 areas or more in a quarter hour, a request not collected
  past them, or a box no screen shows;
- an outside network with 1,500 requests in the day or more (on 1–6 November 2026 the
  busiest browser made about 2,600, most under 900; a map now stops refreshing half an
  hour after the last touch);
- one with 100 requests or more under a user agent neither a browser's
  (`Mozilla/5.0 …`) nor our apps' (`ScootRadar/… CFNetwork`, `okhttp/…`);
- one limited 20 times or more;
- one that asked in 12 quarter hours of the day or more with 20 requests or more in
  each, or in 24 or more with 300 requests or more in the day, whatever its user agent
  (read by quarter hour for the networks with 240 requests or more). A map is looked at
  for a while; a script polling a town never stops. A home server's script polling one
  town on 14 November 2026 asked in 32 quarter hours (399 requests), the North
  Rhine-Westphalia script on the 18th in 31, 28 of them busy (2,880); from 11 to 18
  November no other outside network asked in more than 28, nor in more than 7 busy;
- a network refused 100 times or more (403: the Worker's refusal of a client that is
  none of our maps and apps, or a WAF rule): a script that got no scooters, to watch in
  case it comes back naming a view;
- 200 requests or more of browsers asked for a pass first (428): a script naming a view
  under a browser's user agent, or riders Turnstile cannot check; the report names the
  networks;
- from the cache, any request from an `other` client (the Worker refuses them since 20
  November 2026: one there means `MAP_PASS_SECRET` is unset), a visitor without a map
  pass that kept feeds collected 32 quarter hours or more (8 hours), any request
  held past its network's 1,500 a day or 300 an hour (`daily`, `hourly`): a script, or
  riders behind one address, to be found among Cloudflare's busiest, or 50 or more
  requests of browsers without our referrer (`other` or `none`; 1 to 3 a day in the
  week before they were held): a script, or riders whose referrer something strips,
  held if they have no pass. The report also
  gives the requests by client, the visitors of the day by quarter hours, with a pass
  and without, the requests past the allowance, those held by reason, and the requests
  by agent and kind of referrer;
- browsers' asks for a map pass (`POST /api/pass`) that failed, 5 or more and a tenth
  of them or more: Turnstile refused them (403) or could not be asked (503). The
  report gives the asks by browser, app and other, and status;
- from the account's Workers analytics, any request a Worker did not answer, above all
  `exceededResources`: the Workers Free plan stopped it past its 10 ms of CPU a
  request, and the visitor got error 1102, as 210 page renders on 30 October 2026 at
  14:00 UTC; or a day of 50,000 requests or more to the account's Workers, half the
  plan's 100,000, past which every Worker of the account answers error 1027 until
  midnight UTC (DEPLOY.md, "Workers Free plan"). A client gone before the answer
  (`clientDisconnected`) counts as answered. The report gives the day's requests by
  Worker, sampled, and the site's CPU a request at p50, p90 and p99.

The check would have reported the North Rhine-Westphalia script the morning after,
by its day's requests and its user agent. One under a browser's user agent and 1,500
requests a day went unseen before the quarter-hour rule. And the check reads the day
before: Grafana's "possible scraper" tells the same day of 200 `other` requests or 200
428s in an hour, or of a visitor kept collected 8 hours. A Worker stopped by the Free
plan is seen only the morning after: Prometheus doesn't see Cloudflare's Workers, and
reading their analytics during the day would take a Cloudflare API token on the server.

Cloudflare's Free plan gives the client's address, country, user agent, path and
status, not its network (ASN) or query: `whois <address>` names the network, a
datacenter rather than a home or a phone being the sign of a script. Android CI on
GitHub's runners shows as okhttp from Microsoft (AS8075). Its counts are sampled.
The cache keeps no address: a sweep in its counters has to be matched to Cloudflare's
clients by the hour, e.g. the clients of one hour:

```graphql
{ viewer { zones(filter: {zoneTag: "79c6a39db1a26ea42f9c97eb7d6cef3e"}) {
  httpRequestsAdaptiveGroups(limit: 20, orderBy: [count_DESC], filter: {
    datetime_geq: "2026-11-05T14:00:00Z", datetime_lt: "2026-11-05T15:00:00Z", clientRequestPath: "/api/scooters"
  }) { count dimensions { clientIP clientCountryName userAgent } } } } }
```

sent to `https://api.cloudflare.com/client/v4/graphql` with the same token, about 25
queries every 5 minutes at most. `npx wrangler tail swiss-scooters --format json` shows
the live requests in full (boxes, zooms, network); delete what it captured, which holds
coordinates. Report the verdict (nothing, a suspicion, a scraper) with the network,
country, user agent, count and hours. A scraper is blocked, with the user's say-so (an
address can be a school's or a company's), in one of two ways:

- for a while, by the Worker secret `SCOOTER_BANS` (`src/lib/scooterBans.ts`), which
  refuses a network the whole API (403, as a script the Worker refuses) until a UTC
  date or time and then lets it be by itself; the pages are still served. One ban a
  line, the address, when it ends, then a note:

  ```text
  203.0.113.7 2026-12-21 bare Mozilla/5.0, Mainz and Wiesbaden
  2001:db8:1:2:: 2026-12-21T12:00:00Z
  2001:db8:5:6::/64 2026-12-21T13:00:00+01:00
  ```

  The network is an IPv4 address, or with `/32`, or an IPv6 address, which names its
  /64 (any of its addresses will do), or with `/64`: the Worker tells visitors apart by
  those, so no wider or narrower prefix is read. The end is a UTC date (its start) or
  an ISO 8601 time with `Z` or an offset (`+01:00`). A line that cannot be read bans
  nothing, and the daily check gives its number as a suspicion; it reads the list with
  the Worker's own reader (`src/lib/scooterBanLines.ts`), so what it counts in force is
  what is banned (until 24 November 2026 it counted lines with `/64` or an offset, which
  the Worker skipped). Addresses are personal data, never in this repository: the list
  is kept on our machines in `~/.config/scootradar/scooter-bans` (mode 600), and put
  whole, as a secret cannot be read back: `npx wrangler secret put SCOOTER_BANS <
  ~/.config/scootradar/scooter-bans`, which takes effect within a minute, without a
  deploy. The daily check names the bans that have ended, to be deleted from the list
  and the list put again: the privacy policy says an address is kept only while its
  ban lasts. The Mainz and Wiesbaden script's networks were banned on 21 November 2026
  until 21 December: the four it had used, and a fifth it came back from within the
  hour, its line giving it a new IPv6 /64 each day, which its user agent had already
  got refused;
- until the rule is removed, by a Cloudflare WAF custom rule on its address or network,
  which stops it at Cloudflare's edge. The rules are in the dashboard, scootradar.com → Security →
  Security rules; wrangler's login cannot write them (it has no WAF scope), so a rule
  is made there, by hand or through the browser. The Free plan allows five. The North
  Rhine-Westphalia script was blocked by its address on 18 November 2026 at 20:45 UTC;
  the check above shows if it comes back from another.

## Sentry

The SDK runs only with `SENTRY_DSN`. Its release is the deployed commit
(`SOURCE_COMMIT`), its environment `NODE_ENV`. A request that failed keeps its method
and URL, query included, so its map bounds, zoom and filters reproduce it; its headers
and the user are dropped before sending, since they hold the Worker's token and the
visitor's address. The privacy notice (`PRIVACY.md`, `/privacy`) says so: change it
with this. Stack frames go without their local variables (`includeLocalVariables`), since
24 October 2026: to read them the SDK opened Node's inspector on a random 127.0.0.1 port
inside the container (the `Debugger listening on ws://127.0.0.1:…` line at startup) and
paused the cache at every exception, caught ones included, while a worker read them.
Tracing is off, and no trace headers go to the operators' feeds.

- **Feed stopped being served**: a warning each time a feed becomes `expired` by its
  cadence's rule (an idle feed after 30 minutes without a successful collection, or past
  its own interval and grace for one collected less often on purpose: a day and two
  hours for an app map, Bird's areas among them, three days
  and ten minutes for Lime's groups and Ryde's) and is
  still expired 5 minutes later (15 for Voi Switzerland, whose feed runs 2 or 3 minutes
  short of expiring: on some weekday mornings sharedmobility.ch cuts most of its downloads off
  (see Logs), and it expired 3 times on 17 October 2026 and 9 on the 22nd, back within 8
  minutes each time but once, after 16 minutes on the 22nd; 30 for a feed collected less
  often on purpose for an hour or more, as the app maps: its sweep runs late while views
  someone watches take its client's turns, or after a deploy, and a new feed's first
  collection may fail, as Whoosh's Recife, BinBin's Sakarya and a new Lime group in Rome
  did on 25 October 2026, each back within 10 minutes; 3 hours for a feed from
  NRW.Mobidrom while the platform still answers it, its last collection having succeeded,
  refused the status document for its time or got a 404 or a server error: its stalls
  kept Voi's twelve feeds there expired together for 130, 128 and 136 minutes on 25 and
  26 October 2026 and 54 on 8 November, back on their own each time, and Voi publishes no feed of its own
  for those towns to fall back on, so Grafana's "feed stopped" shows such a stall and
  Sentry hears of it once it outlasts any seen; 3 hours too for OV-fiets while openOV still
  answers it with an empty document (`UpstreamEmptyDocumentError`) or one refused for its time:
  it served its station documents empty, HTTP 200 with Content-Length 0, from about 03:55 UTC on
  3 December 2026, the day the feed went on, with one whole copy at 04:59, and Sentry heard of
  its expiries at 04:24 and 05:14 (SCOOTRADAR-CACHE-6P); five days for StadtRAD Hamburg while the
  city's open data still answers with the last counts: its copy of them stopped five times in the
  six weeks to 24 December 2026, the first four for 9, 38, 115 and 18 hours, each until a working
  day (SCOOTRADAR-CACHE-77), and nobody else gives them without a key; two days for Lime's Zürich, Basel and
  Uster feeds while sharedmobility.ch still answers them: they stop all the time, some 190 times
  each from 8 to 23 December 2026, most for 4 minutes and once for 24 hours, and come back by
  themselves (SCOOTRADAR-CACHE-6D, 77 events in 14 days with a wait of an hour), while Lime's
  groups standing by for them read the towns, at once where somebody looks, and are told on
  their own if they fail; a day for a feed known to stand still (`standsStill`: Pick-e-Bike's in
  Basel) while MobiData BW still answers with the old file, counted from its expiry, 8 hours
  after the file's time: sharedmobility.ch, which MobiData BW copies, has no newer bikes then,
  the map says "No data from Pick-e-Bike right now", and one such stop from 16:27 UTC on
  23 December 2026 was told twice (SCOOTRADAR-CACHE-5S, with three shorter ones that morning
  which the faded bikes now bridge); 30 minutes for a feed whose last collection its host
  refused for asking too often (429), a throttle that lifts by itself: Atom's host for Yoio
  refused Erfurt from 17:03 UTC on 28 November 2026, collected 3 times an hour, and it was back
  after 19 minutes expired, Göttingen's after 5 that morning (SCOOTRADAR-CACHE-6N), while a
  shorter gap is only in the logs and Prometheus; a refused token (401, 403) or no
  answer is told after 5 minutes, as it may be ours), outside its seasonal pause. Under a night ban at all its
  service areas, it waits for the ban to end and tells only if the feed is still expired
  30 minutes after: Dott takes Trondheim's feed down on Friday and Saturday nights, which
  Entur keeps serving as it last was, and brought it back 7.5 minutes after the ban on
  17 October 2026 and 16 minutes after it on the 18th, when a 10-minute wait in Grafana
  had already told Telegram. A restart goes on from each feed's state as the cache last
  saved it, with any report still to come and the time it has waited, from
  `feed-states.json` beside the snapshot (saved with it, every minute and on shutdown): a
  feed already expired when the cache deploys, as Dott's in Trondheim during the ban, is
  still reported when its wait ends, and one already reported is not again. States saved
  10 minutes or more before the restart are not restored (`FEED_STATES_MAX_AGE_MS` in
  `server/snapshotFile.ts`): after a longer outage, feeds that were fine have expired for
  the outage alone, and each not collected again within minutes would be reported. Then,
  or when the file is missing or unreadable, each feed's state at the restart is its
  baseline, and a feed already expired then is not reported. A feed not collected yet, as one a deploy adds, is warming up:
  the state its first collections leave is a change (`previous: "warming"`), so one that
  never loads is reported. A shorter blip, as Voi
  Switzerland's 105 seconds on 16 October 2026, is only in the logs. One
  issue per host the feeds are collected from ("Feeds stopped being served from
  api.voiapp.io"), as an outage there stops its feeds together: on 25 October 2026 Voi's
  app map stopped ten German towns' feeds within twelve minutes, then ten issues. Each feed
  is an event of its host's issue (tags `feed`, `source`, `provider`, `host`: the `feed`
  tag lists the towns hit), at most one an hour for each, so a feed that keeps expiring
  between updates stays quiet. Its `feed` context has the `snapshot_feed_state` figures of
  its expiry and the last collection error, or says that the last collection succeeded and
  its data then aged past the limit; its `host` context lists the host's other feeds
  expired by then. `observationAgeSeconds` is the age of the last observation we
  accepted, not of what the operator sends: for a collection that refused the status
  document for its time ("Status timestamp is missing or out of date", whether missing,
  old or ahead), `statusAgeSeconds` is that document's own age then, negative when it was
  ahead of our clock and null when it gave no time. On 8 November 2026 NRW's Voi feeds
  expired with an observation 2,602 seconds old, which said nothing of NRW's documents. A feed the catalog no longer has, which nothing collects, is of host
  `unknown`, and says so.
- **Unexpected errors**: the restore and persistence of the snapshot and of the feed
  states (a missing file is not one), feed discovery, a request
  answered 500, and a collection that threw outside the feed's own error handling. Each
  is reported at most once an hour, so a failure repeating every few seconds stays one
  event an hour; the logs keep every occurrence. A failed discovery is tried once more
  5 seconds later, then every minute, and reported only once it has failed for 15
  minutes, as one issue whatever the error: sharedmobility.ch's registry answered a
  single 504 as the cache started on 25 October 2026, and its outage from 02:13 UTC on
  31 October 2026 was three issues by error, one raised by each night's restart. Until
  the registry answers, a restarted cache collects the Swiss national feeds its snapshot
  holds, at the addresses the registry gives them: three deploys while sharedmobility.ch
  refused HTTPS on 31 October 2026 had left the 15 Swiss feeds uncollected, the 8 read
  from rider maps included.
- **The Ryde bridge worker stopped asking for jobs**: a warning once for each silence of
  10 minutes (`RYDE_WORKER_SILENT_MS`), which stands for the expiries of the worker's
  feeds; a restart goes on with a silence already reported and does not report it again
  (docs/ryde-bridge.md). The title ends with the cause: the hold the worker last said it
  was in (`POST /internal/ryde/status`), if the cache heard it in the 15 minutes before,
  as "Ryde opened but brought no map" (AppFailing), "Ryde refused it" (RydeRefused),
  "Ryde could not be opened on the Mac" (LaunchFailed), "the datacenter pool's hourly
  budget is spent" (DatacenterBudget), "the Mac's WindowServer is close to its Mach port
  limit" (WindowServerPorts: log out and back in on the Mac, docs/ryde-bridge.md), "Ryde
  or its map helper kept exiting abnormally on the Mac" (AbnormalExits), "Ryde's session on
  the Mac has ended and needs the user's sign-in" (SessionExpired: the sign-in is the
  user's, docs/ryde-bridge.md), or any other
  reason's code; otherwise "no word
  from the Mac": the Mac off, asleep or offline, or the worker not running. Each cause is
  an issue of its own. Until 17 November 2026 all were SCOOTRADAR-CACHE-68, 14 events in
  6 days, and the AppFailing hold that day from 02:33 to 20:48 CET, while macOS refused
  to launch Ryde, read the same as a Mac switched off. The `worker` context has when the
  silence began, the worker's feeds and how many have expired, and the cause's `reason`,
  `until`, `detail` and `statusReceivedAt`. Prometheus has the hold meanwhile as
  `scootradar_ryde_bridge_worker_held{reason}`; until 14 December 2026, when the
  bridge stopped for good, Grafana's "Ryde bridge stopped" fired on Telegram for as long
  as it read nothing.
- **A Swiss rider map failing**: Bolt's, Voi's or Dott's rider map read for a Swiss
  national feed (DATA_SOURCES.md) that has failed for ten minutes, at most once an hour
  for each feed (`swiss-app-map:<feed>`). The national feed alone stands meanwhile, so
  the feed neither fails nor expires; each failure is logged as `swiss_app_map_failed`.
  The other way round, sharedmobility.ch's copy failing, standing still or listing nothing
  while the rider map answers, goes to the log alone, as `swiss_national_feed_failed` once
  and `swiss_national_feed_back` when it answers again (Logs, below).
- **A rider session that needs an operator**: an error as soon as RideMovi refuses its token
  (HTTP 401 or API code 15000: "RideMovi's rider session needs an operator: its token was
  refused (code 15000); log in again"), or the session file turns missing, malformed or
  readable by others (`reportLoginNeeded`). Each cause is an issue of its own (tags `map`,
  `reason`: TokenRefused, SessionUnreadable). The client tells each refused token once, and
  each time the file turns unreadable, logged as `ridemovi_session_rejected` or
  `ridemovi_session_unreadable`, and Sentry gets at most one event an hour for each cause; a
  restart forgets what was told and tells it again. All 19 towns are read with the one session (docs/ridemovi-app-map.md, Login), and each
  town's feed expires only a day and two hours after its last sweep: until 23 November 2026
  that was the first Sentry heard of a dead login, as "Feeds stopped being served from
  api.ridemoviapp.com", with the cause only in the event's `feed` context. Nothing of the
  token is sent.

Routine feed failures are not sent; the metrics and logs cover them.

## Browser errors

Since 14 November 2026 the website's pages report the errors of their own scripts
(`src/lib/errorReports.ts`, started by `src/instrumentation-client.ts` before the page
renders, on scootradar.com in a production build) to Umami: they are in the Errors tab of
the ScootRadar website there,
<https://umami.plhery.com/websites/6e60b4ab-b4ee-4785-9699-a7f32127b358/errors>.
docs/analytics.md ("Error reports") says which errors are sent, what a report holds and
what it loses first. These follow the analytics settings: a browser with analytics off,
Do Not Track or Global Privacy Control sends none.

Sentry waits for a project of the website's own, `scootradar-web`. Until its public DSN
is in `SENTRY_BROWSER_DSN` (`src/lib/errorReportsConfig.ts`), which is empty, the page
never downloads the Sentry SDK, the CSP names no Sentry host and `/privacy` says nothing
of it. To turn it on, create the project (platform Browser JavaScript), turn on "Prevent
Storing of IP Addresses" in its Security & Privacy settings and put its DSN in the
constant: the CSP's `connect-src` gains the DSN's ingest origin and `/privacy` its
paragraph on Sentry with it (`contentSecurityPolicy.test.ts` and the privacy page's
test). PRIVACY.md says these reports go to Umami alone: change it then. From then on:

- `@sentry/browser` (11.6.0, the version of `@sentry/node`) is a chunk of its own
  (`src/lib/errorReporter.ts`), downloaded with the first error a page has to report.
  Reports go straight to Sentry's ingest, with no tunnel, whatever the analytics, Do Not
  Track and Global Privacy Control settings: Sentry sees the visitor's IP
  address with the connection, and the SDK asks it not to keep it
  (`dataCollection.userInfo: false`, `infer_ip: never`), which the project setting makes
  sure of.
- The same filters, the same five reports a page load at most and the same scrubbing as
  Umami's, applied again in `beforeSend` to the SDK's own event, with its linked causes.
  Release the deployed commit, environment `production`, tags `platform` (`web`, `pwa`)
  and `page`, the path analytics counts the page under, which is also the request's URL;
  of the headers only the user agent.
- Breadcrumbs: the site's pages opened (by path, and not a change of the map's address
  alone) and its requests to `/api/` (method, path, status), nothing of clicks, the
  console or other sites. They are recorded from the SDK's start, so a page's first
  report has none and its later ones what happened since the first.
- Stack frames name the minified chunks, by line and column: the build makes no source
  maps of the browser's scripts and none are uploaded. To read a frame, build the same
  commit with `productionBrowserSourceMaps` on, or add an upload of the maps to the build.

## Server-Timing

`/api/scooters` and `/api/zones` say where an answer's time went, in milliseconds, in a `Server-Timing` header
that the browser's Network panel and the Resource Timing API (`serverTiming`) read: the cache's `read` (the
snapshot, and the wait for a view's cold feeds), `filter` (the snapshot cut to the view; scooters only) and
`serialise` (the JSON), then the Worker's `origin`, how long it waited for the cache's headers. An answer the
Worker serves from what it kept, while the cache is down, has none.

`/api/geocode` and `/api/walk` name the Worker's `origin` alone: how long the search waited on Photon and
Geoapify, or the walk on the routing service, its answer read, in a failure too. A search answered from our
cities alone, and a walk refused before the service is asked (too far, or too many), have none.

## Logs

`snapshot_feed_state` (a feed changing state), `snapshot_feed_failed`,
`parking_feed_failed`, `swiss_app_map_failed` and `swiss_national_feed_failed` (with the error, and for a status
document refused for its time its own age, `statusAgeSeconds`, which a failed feed's
`snapshot_feed_state` carries too; `snapshot_feed_failed` for a failed Lime call names the
account that made it, `account` (its manifest id), `lent`, true when it made the call for
another account's group, and `retryAfter`, the Retry-After Lime sent with a 429, if any), and `snapshot_health` (every minute, with the
feeds on each cadence, `warmingFeeds` not collected yet and not counted as failed or
expired, `unobservedFeeds` with no positions yet, and `oldestObservationAgeSeconds` over
the feeds that have some, null when none has) are JSON lines, as is `feed_states_restored`
(at start-up, with the number of `feeds` whose state was restored, 0 when the saved
states are 10 minutes old or more, and the file's `ageSeconds`; see Sentry).
`/ready` likewise lists the feeds not collected yet as `warmingFeeds`, apart from
`failedFeeds`, which leaves out the paused feeds (`scootradar_feed_paused`): those collected
once at least are counted as `pausedFeeds`, as the metric covers them, a skipped one outside
sharedmobility.ch included (Bird's MDS towns out of season). So is `upstream_stale_fallback`, a request to an
operator that failed while an earlier answer could still be served: its host and path,
and the HTTP status, or the error's type, Node's code for a network error (`errorCode`,
as `ECONNRESET` or `UND_ERR_SOCKET`) and whether it failed before the operator answered
or while reading what it sent (`stage`: `request` or `body`), with `statusAgeSeconds` for
a status document refused for its time. When the copy served meanwhile ages past the
limit too, the collection fails with the operator's refusal, so its age is the operator's. A body the operator cuts
off (`UND_ERR_SOCKET` or `ECONNRESET` while reading it) is asked for once more at once,
logged as `upstream_body_retry` with its host, path and `errorCode`; only a second cut
falls back. sharedmobility.ch cuts Voi's Swiss vehicles off on some weekday mornings: about
three requests in four from 06:40 to 10:00 on 22 October 2026, and more than half from
07:00 to 10:00 on the 17th, with the others going through in between. An operator's
HTTP 429, and a 503 that carries a `Retry-After`, is logged as `upstream_rate_limited` with
its host, path, status and the `retryAfter` it sent (`null` without one). A `Retry-After`
the cache can read, in seconds or as a date and at most an hour on, holds the whole host
until then: none of its documents is asked for, each fails with that answer or is served
from an earlier one, and the feed's next try is then. Without one, a failed feed is retried
after 1, 2, 4 and 8 minutes, up to half its interval, but once a minute before it would
expire where the next would come after: Yoio's GBFS host refused Göttingen with 429 from
03:37:44 UTC on 28 November 2026, and the retry after the one at 03:44:45 came at 03:52:45,
five minutes after the feed expired (SCOOTRADAR-CACHE-6N). In Grafana's Loki data source:

```logql
{app="scootradar-cache", event="snapshot_feed_state"} | json | feed="national:voiscooters.com"
```
