# ScootRadar analytics

Dashboards, one website each in Umami:

- [ScootRadar](https://umami.plhery.com/websites/6e60b4ab-b4ee-4785-9699-a7f32127b358):
  the website and the web app installed on a home screen.
- [ScootRadar iOS](https://umami.plhery.com/websites/72c49567-e00d-4a92-bfaf-d1ae7b083fd8):
  the iPhone and iPad app.
- [ScootRadar Android](https://umami.plhery.com/websites/2bba24f8-8180-4616-ae0e-4bc528957c85):
  the Android app (created 28 October 2026, before its first release), tag `android`.

All three clients POST to `https://u.plhery.com/api/send`, each with its public website ID:
`6e60b4ab-b4ee-4785-9699-a7f32127b358` from the web (the vars `ANALYTICS_URL` and
`ANALYTICS_WEBSITE_ID` in `wrangler.jsonc`, read by `src/lib/analytics.ts`; a copy without them counts nothing),
`72c49567-e00d-4a92-bfaf-d1ae7b083fd8` from the iOS app (`ScooterAnalytics.swift`),
`2bba24f8-8180-4616-ae0e-4bc528957c85` from the Android app (`ScooterAnalytics.kt`). No
API/admin secret is shipped. The Umami admin dashboard remains protected
independently of its existing public collector. In ScootRadar, filter by **Tag**
(`web`, `pwa`) to tell a browser from the installed web app; everything in ScootRadar
iOS has the tag `ios`. Named events also carry `platform` in event data. Web page
views contain only `/map`, `/privacy`, `/accessibility` and the pages of the site, each under its own
address: the landing page of a language (`/` for English, `/de`, `/fr`, `/it`…), each
guide (`/guides/e-scooters-bristol`, `/de/ratgeber/…`) and each language's list of
guides (`/guides`, `/de/ratgeber`…). The app's screen views are `/` (the map),
`/filters` and `/settings`. Until the landing page took the root, the web map was
counted under `/`: web views of `/` before that are the map.
From the first guides on 12 October 2026 until 19 October 2026, the guides and their
lists were counted as `/map`: web views of `/map` in that week include them.
From 24 October 2026, a visit to `/` from outside the site by a browser that asks
for another of the site's languages before English is sent on to that language's
landing page and counted there: views of `/` fall and the others rise from that day.

Until 24 October 2026 the app reported to ScootRadar too, with the tag `ios`; that day
its 552 events since 8 September moved to ScootRadar iOS (Umami's database lists them
in `backup_scootradar_ios_split_20261024`). Nothing of the app is counted from Umami
3.4.0, installed on 21 October, until riders have the version after 1.0: that Umami's
bot filter (isbot 5.2) takes any user agent with "radar" in it for a bot, and up to 1.0
the app's ended in `ScootRadar/<version>`, so Umami answers `{"beep":"boop"}` and keeps
nothing. Version 1.0, on the App Store since 22 October, also still sends ScootRadar's
website ID. The version after it sends ScootRadar iOS's, with an iPhone web view's user
agent that doesn't name the app.

## Event catalog

The Android app sends the iPhone app's events with the same data, its map controller following the
iPhone's map model, and `zones_error`, which the iPhone doesn't: where a row says iOS, Android sends the same.

| Flow | Events | Data |
| --- | --- | --- |
| Site | `map_open` (web) | a link to the map followed from a page of the site (the landing page, a guide, a list of guides), counted under that page's address; `result`: `city` (a city's map; since 26 December 2026 also the button at the top of a city's guide, which opened the map of the reader's time zone and counted as `map`) or `map` (the map) |
| Lifecycle | `app_open`, `app_install` (PWA), `app_foreground` (iOS, Android), `link_open` (iOS, Android) | platform; for `link_open`, a scootradar.com link to the map opened in the app, `result`: `city` (a city's centre, chosen like a city in the search), `place` (another point) or `map` (no place) |
| Search | `search_open`, `search_close`, `search_results`, `search_error`, `search_select`, `search_clear`, `search_forget` | result count only (`count` web, `value` iOS); for `search_select`, `result` `recent` when it is the place chosen last time |
| Filters | `filters_open`, `provider_filter`, `providers_all`, `filters_reset`, `range_filter`, `vehicles_filter`, `vehicles_start`, `parking_filter` | provider, enabled/result, quick/filter source (web), result for `parking_filter` (`enabled` or `disabled`, where the Parking spots switch was set, the same on the three platforms; Reset's return to on sends `filters_reset` alone; GitHub issue #16: on the website from 3 December 2026, its first hours, until about 02:00 UTC, with `enabled` `true` or `false` instead, and in the iPhone and Android apps from the versions after 1.5.5), result for `vehicles_start` (`scooter`, `bike` or `both`, what the Vehicles control was when the map opened, saved or a link's, once a page load, so that the share of maps opened on bikes can be counted; on the website from 5 December 2026, and in the iPhone and Android apps from the release after 1.5.6, once an app start, after `app_open`, where a link opened at a cold launch that changes Vehicles is not reflected in the iPhone's), result for `vehicles_filter` (`scooter`, `bike` or `both`, what the Vehicles control was set to, never Reset's return to Scooters; on the website since bikes came in beta, docs/bikes-beta.md, and in the iPhone and Android apps from the versions after 1.5.4), value (for `range_filter`, the range minimum in metres where the slider rested a second, 0 for Any; the website counted it where the slider was let go, and at each press of an arrow key, until November 2026, and since 14 November 2026 counts nothing where the slider rests where it started, after a drag away and back, nor does the Android app since the same day, nor the iPhone app from the version after 1.5.0) |
| Preferences | `settings_open`, `panel_close`, `map_style`, `zones_toggle`, `language_change`, `units_change` | style (web: the appearance `auto`/`light`/`dark` or the map `calm`/`detailed`; iOS: the appearance `auto`/`light`/`dark` or the map `standard`/`quiet`/`satellite`, in `result`), whether the zones preview was turned on (`enabled`; iOS: `result` `enabled` or `disabled`), language (a code, or `auto` for Automatic, which follows the browser or the iPhone; iOS: in `result`), units (`result`: `auto`, which follows the browser's region or the phone's, `metric` or `imperial`; in the iPhone and Android apps from 1.5.17) |
| Location | `locate`, `location_result` | success/denied/unavailable |
| Map/details | `vehicle_select`, `vehicle_dismiss`, `cluster_select`, `parking_select`, `map_zoom` (web), `compass_reset` (web) | provider; zoom direction |
| Conversion intent | `directions_open`, `rental_open` | provider, vehicle/parking target; for directions on the web, `result`: `route` (drawn on the map) or `maps` (Google Maps); iOS sends it for Directions and for Open in Maps alike, without `result`; for a rental, `result` `app` when the button opens the operator's app rather than the scooter (Lime, Bird and PubliBike, whose feeds link no scooter, and Voi, Dott and Bolt from their rider maps; from 23 December 2026 on the website, and in the iPhone and Android apps from the release after 1.5.16, also LUUP, Go Jet, Beam, Beryl, Kickgoing, Xingxing, DART and Naolib, whose cards had Directions alone), never whether the app is installed or opened, and `site` when it opens the site of a brand without an app, and says so (LastenVelo Freiburg, esel.ac and WhiteBikes: on the website from 23 December 2026, in the iPhone and Android apps from the release after 1.5.15) |
| Walking routes | `route_result`, `route_arrived` | web: `success`/`no_route`/`busy`/`failed`/`too_far`; iOS: `success`/`error`/`too_far`, with provider and vehicle/parking target |
| Reliability | `refresh`, `refresh_result` (web), `data_error`, `data_expired` (web), `zones_error` (web, Android) | generic outcome only (`success`/`error`; `timeout`/`request_failed`; for `zones_error`, and for the website's `data_error` since 24 December 2026, `status_` and the HTTP status, or `request_failed`; for `data_error` also `offline`, `maintenance` and `page_files`, and `check`, why the browser had no map pass) |
| Live catalog (iOS, Android, from 1.5.12) | `catalog_update`; `kind: live` on `vehicle_select`, `station_select` and `rental_open` | `catalog_update`: `result` `saved` (a new copy of scootradar.com/catalog/v1.json kept for the next launch, the brands it adds as `value`) or `invalid` (a file the app's checks refused); `kind: live`: the brand is one the app learned from that file rather than was built with (docs/live-catalog.md) |
| Price tools (iOS, Android) | `ride_duration`, `ride_pass_change` | duration, provider; never pass expiry or financial details |
| Android test (web) | `invite_view`, `invite_open`, `invite_group`, `invite_optin`, `invite_install`, `invite_dismiss`, `invite_never` | `place`: where the invitation to test the Android app on Google Play was: `map` (the chip under the map's search bar), `guide` (the card under a guide's headline), `landing` (the landing page's Android app button) or `settings` (the map's Settings › About › Android app, which sends `invite_open` only) |
| Android app on F-Droid (web) | `fdroid_view`, `fdroid_open` | `place`: where the link to the app's page in F-Droid's catalog was: `footer` (the foot of every page but the map) or `settings` (the map's Settings › About, under Google Play's row) |
| Providers no longer shown | `unsupported_view`, `unsupported_open` | `provider`: an operator that still runs in the view but ScootRadar no longer shows there (data/unsupported-providers.json, Ryde's 64 towns read through the Mac's bridge until Ryde blocked it on 14 December 2026), listed greyed in the dock and in Filters. `unsupported_view`: its greyed chip shown, once a visit (on the website, a page load; in the apps, an app start) for each provider; `unsupported_open`: a tap on the chip, or on the website on its row in Filters too, which opens why. On the website from 14 December 2026, in the iPhone and Android apps from their next releases |
| Brands not on ScootRadar yet | `not_yet_view`, `not_yet_open` | `provider`: a brand known to rent scooters in the view whose scooters ScootRadar doesn't show there yet (data/not-yet-providers.json, each town with a first-party source), by its id: a provider key where ScootRadar shows it elsewhere, otherwise the brand's own. Listed greyed as "Not on ScootRadar yet" in the dock and in Filters. `not_yet_view`: its greyed chip shown, once a visit for each brand; `not_yet_open`: a tap on the chip, or on the website on its row in Filters too, which says its scooters are in its own app. A measure of which brand riders look for most. On the website from 14 December 2026, in the iPhone and Android apps from their next releases |
| Providers gone or on a break | `departed_view`, `departed_open`, `on_break_view`, `on_break_open` | `provider`: an operator listed greyed in the dock and in Filters with an emoji in place of a count, from the answer's `meta.departed` and `meta.onBreak`. `departed_*`: it left the view's town within about a month (data/departed-providers.json, as Bird Zürich on 7 December 2026), with a waving hand (👋), and a tap says the day it left. `on_break_*`: it put its scooters away for the season (a seasonal pause of the catalogs, or a feed its operator closed for the season), with a snowman (☃️), the whole break when the day they come back is known and its first month otherwise, and a tap says the month they come back, or that it is not known. `*_view`: its chip shown, once a visit for each provider; `*_open`: a tap on the chip, or on the website on its row in Filters too. On the website from 15 December 2026, in the iPhone and Android apps from their next releases |
| Bikes alone | `bikes_only_view` | `count` (`value` in the apps): how many of the town's apps the map leaves out with Bikes alone chosen, those that rent no bikes there (docs/bikes-beta.md, "Bikes alone"), 0 where every app does. Once each time Bikes alone is chosen, or the map opens with it, over a town (closer than zoom 10) where some app runs; `vehicles_filter` counts how often it is chosen and `vehicles_start` how many maps open on it, each with `result` `bike`. On the website from 22 December 2026, in the iPhone and Android apps from their next releases |
| Rating (iOS, Android) | `review_ask`, `review_link_open` | `review_link_open`: a tap on **Rate ScootRadar** in Settings › About, which opens the App Store's page for a review, or on Android Google Play's page (Google Play's build only, not F-Droid's), from the release after 1.5.7; it carries nothing. For `review_ask`, `result`: the moment the app asked for a rating with Apple's prompt, or on Android Google Play's card: `calm_map` (a fresh feed on a map left untouched 5 seconds with nothing over it, from the third day of use), or `rental_return` (back from the operator's app 5 minutes to 2 hours after **Open in**) from iOS up to 1.4.0 and Android up to 1.3.0, which asked at no other moment. None was sent up to 9 November 2026. It counts asks, not prompts shown: iOS decides whether the prompt appears, at most three times a year, and Google Play whether its card does, only so often and only in a copy of the app it installed |

Useful funnels: `app_open` → `vehicle_select` → `rental_open`, and for the guides,
a guide's page views → its `map_open` events (filter by its URL). The site's links
to the App Store send no event: App Store Connect counts them by campaign
([docs/app-store/README.md](app-store/README.md)). A rental click is
intent, not a confirmed ride. No provider callback exists to verify a booking.
Continuous map coordinates, motion/heading readings, typed searches, chosen
places and vehicle IDs are excluded.

What the events mean on the web:

- `locate` is a request to be located: Near me or the locate button, "Use my
  location" in the search, the `L` key, or "Turn on location to see walking
  time" on a card. When the page locates by itself on load, because the browser
  already has the permission, only `location_result` follows. Once a position is
  known, the page follows it; only a permission taken back is then reported, as
  `denied`, not a signal lost for a while.
- `search_select` covers a result, the place chosen last time (with `result`
  `recent`) and a "Cities with scooters" chip; `search_clear` is the × that
  removes the chosen place from the bar, `search_forget` the × that has the
  search forget the place chosen last time.
  `search_error` is a search that failed, not one the server put off for being
  one too many in a minute: that one is repeated and reports its own outcome.
- `refresh` is a tap on "Try again" where a failure is shown, and
  `refresh_result` its outcome. A tap while a request is already running is
  waited out and sends nothing. Refreshing is otherwise automatic and sends
  nothing. `data_error` is sent once when loading starts to fail, `data_expired`
  when the positions on screen are removed as out of date. Since 24 December
  2026 the website counts a failure once it has lasted two seconds, and says
  what it was: the HTTP status of the answer (`status_429`, the minute's limit;
  `status_428`, a browser without a map pass), `maintenance` where our
  server was down, `offline`, `timeout`, or `request_failed` where no answer
  came. With `status_428`, `check` says since 25 December 2026 why there was no
  pass (`src/lib/mapPassClient.ts`): `turnstile_` and Turnstile's error code,
  `script` (its script did not load), `timeout`, `unsupported`, `pass_` and the
  status of our server's refusal, `pass_unanswered`, or `unheld` (a pass was
  given and did not count). `page_files`, since 26 December 2026, is scripts or
  styles of the map's page that got lost on the way and that the page asked for
  again and got: counted once the map is there, so not where they never come.
  Until 24 December it said `request_failed` for all but a `timeout`, as the
  apps do, and counted the pages that were left or loaded again for a new release
  before their scooters came: nearly a third of the 299 visits counted from 5 to
  24 December.
- `zones_error` is the operators' zones of an area failing to load, once each
  time an area is asked for, with the HTTP status of the answer (`status_429`,
  the minute's limit the zones share with the scooters; `status_503`, the cache
  failing) or `request_failed` where none came. The area is then asked again a
  minute apart, up to three times, and counted once (the first failure's
  outcome). A request given up as the view moves on sends nothing. The Android
  app sends it the same way from the release after 1.5.2 (17), once for each area
  it asks for, its asks again with the scooters included; a 5xx the Worker sends
  for a server that is down is `status_` and its status too. The iOS app doesn't.
- `provider_filter` comes with `source: quick` from the chips and the desktop
  legend, and with `source: filters` and `enabled` from the Filters sheet. From
  the Filters sheet it also carries `kind`, `scooter` or `bike`, the type whose
  tick it was, since a provider's scooters and bikes are ticked apart (Desk
  [552], docs/bikes-beta.md; the website from 5 December 2026, the iPhone and
  Android apps from the release after 1.5.6), so that a tick of the Bikes group
  with Both chosen can be told from one of the Scooters group. A chip's tap
  carries no `kind`.
  `filters_reset` is Reset in that sheet or "Show all" on the card that says
  the filters hide every scooter.
- `panel_close` closes Filters or Settings.
- `directions_open` with `result: route` is Directions drawing the way on the
  map; `route_result` follows with what came of the first request for it (a
  way found again as the walker goes is not counted). `result: maps` is the
  Google Maps link that stands in for it where the walk is over 10 km or no way
  was found. `route_arrived` is sent once a walk reaches the scooter or bay.
  Neither carries a position, a distance or the route.
- The desktop keys send the event of the control they stand for: `/` sends
  `search_open`, `+` and `−` send `map_zoom`, Esc sends `search_close` or, on a
  scooter card, `vehicle_dismiss`. A tap on the map that closes a scooter card
  sends `vehicle_dismiss` as well.
- The `invite_*` events follow the invitation to the Android app
  (`src/lib/playTest.ts`, sent from 3 November 2026): `invite_view` is the
  chip, a guide's card or the landing page's button shown, once a page for each
  place; `invite_install` is its link to Google Play followed (from the chip,
  the card, the button or Settings › About); `invite_dismiss` is ×, which hides
  it for a week, and `invite_never` "Never show". They count links followed, not
  installs: Play Console counts those, by the link's campaign (`web-map`,
  `web-guide`, `web-landing`, `web-map-settings`). Until 25 November 2026 the app
  was in a closed test: `invite_open` opened its three steps, `invite_group`,
  `invite_optin` and `invite_install` were each step's link followed (join the
  testers' group, become a tester on Google Play, install), and `invite_dismiss`
  and `invite_never` were also its sheet's "Not now" and "Don't ask again".
  The chip and the card are shown on Android only. The landing page's button,
  on Android only until 9 November 2026, is from then on shown on every page but
  an iPhone's (5d537745), computers included, so `invite_view` with
  `place: landing` jumps that day. It is neither shown nor counted where the
  browser says it runs an Android older than 12, on which the app does not
  install.
- `fdroid_view` is the link to the app's page in F-Droid's catalog come into
  view, once a page for each place: the foot of every page is there on every
  device, computers and iPhones included, and Settings' row on Android only, as
  Google Play's. `fdroid_open` is the link followed, not an install: F-Droid
  counts none.
- Not sent at all: opening the location help, closing a parking bay's card, the
  ride length chosen for the price estimate, a "Closest cities" chip, hover tips.

## Delivery and privacy

Events are best effort with a bounded queue of 30, a five-second request timeout,
no retry/offline persistence, and in-memory Umami session-cache reuse. Page views and
named events carry the rider's random ID (see Returning riders). Blocking
analytics never prevents map use or outbound navigation. The first page view of
a page load says where the visit came from (`visitSource` in `src/lib/analytics.ts`):
the referring website's origin alone, or, for a link without one whose `utm_source`
names an AI assistant (ChatGPT's links carry `utm_source=chatgpt.com`), that
assistant's site; and the link's `utm_source`, `utm_medium` and `utm_campaign`, each
a short code. Referrer paths and queries, other query strings, fragments and
arbitrary page titles are excluded. Visits before 22 October 2026 have no source. The collector
receives normal IP/user-agent network metadata; Umami derives coarse geography
and short-lived session/device statistics without storing raw IP addresses.
See PRIVACY.md and the public privacy page for the user-facing notice.

Web collection runs only on `scootradar.com`, honors DNT/GPC and
`localStorage['umami.disabled']`, and has an opt-out on `/privacy`.
iOS has an opt-out under Settings › About › Privacy. Simulators, previews and XCTest are disabled;
launch a simulator with `-analytics-smoke-test` only for an intentional production
collection check. Android sends from the `release` build type only (not the benchmark builds made from it to
measure the app on an emulator): a debug build sends when started with `--ez analytics-smoke-test true`, and
never under its tests. Physical-device installations collect after rebuilding/installing
this revision. Existing installed binaries cannot gain tracking through a web deploy.

## Returning riders

To tell how many riders come back (Desk [574]), each client sends a random ID as
Umami's distinct ID (`id` in the payload of `/api/send`) with its page or screen views
and named events, never with error reports. The website makes it with the first send
while analytics is on (`riderId` in `src/lib/analytics.ts`) and keeps it in
`localStorage['scootradar-rider-id']` as `{id, created}`, a UUID v4 and the time it was
made. It is replaced 13 months after it was made, whatever the use meanwhile, and
deleted when analytics is off: the switch on `/privacy`, `umami.disabled`, Do Not Track
or Global Privacy Control. The iOS and Android apps keep a random install ID the same
way from the versions after 1.5.7, outside their backups. The ID holds nothing about the
rider and is joined to nothing else.

Umami 3.5 stores the ID in `session.distinct_id` when it makes a session, and mixes it
into the session's hash, so a session is still per website, month, address and user
agent: visitor counts do not change, but the sessions open when the website started
sending it (5 December 2026) were counted twice that day. A rider is the distinct ID;
active in a period means at least one event (`website_event.created_at`) in it, by ISO
weeks and calendar months in UTC. The return rate of a period is the share of the
previous period's riders active again in it. Sessions without an ID (the apps up to
1.5.7, browsers before the deploy) are left out of these numbers, so the first weekly
rate over two whole weeks is the one for the week of 14 December 2026, and the first
monthly one January 2027's.

Grafana's dashboard "ScootRadar — Returning riders" (uid `scootradar-riders`, folder
ScootRadar, source `observability/grafana/scootradar-riders.json`, applied with
`scripts/sync-grafana.mjs`) shows each platform's return rate for the last whole week
and month and for the current ones so far, and the weekly and monthly rates and riders
over time. It reads Umami's database with SQL through the data source "Postgres
(Umami)" (`grafana_reader`, SELECT only), so it needs no exporter, and shows counts
only, never an ID.

## Visits that are mostly scripts

Automated browsers run the website's analytics as riders' do, and tap too. One rule for all of
the owner's sites marks their sessions, hourly, in `ops_metrics.mostly_scripts` of Umami's
database, by the browser, screen, language and first page they send. Every query of
the dashboards starts with a `website_event` of its own that leaves these sessions out, and a
new panel copies that line. They are only counted apart: nothing refuses them.

## Feature use

A change that adds something riders see or use also counts how often it is shown and how
often it is used, on a Grafana panel (Desk 604). Grafana's dashboard "ScootRadar — Feature
use" (uid `scootradar-features`, folder ScootRadar, source
`observability/grafana/scootradar-features.json`, applied with `scripts/sync-grafana.mjs`)
holds the panels that read the apps' events from Umami's database, through the same
read-only data source as the returning riders', and shows counts only.

- **Rate ScootRadar** (Settings › About, the iPhone's and Google Play's build from the
  versions after 1.5.7). Shown: the sessions that opened Settings (`/settings`), the nearest
  count there is, since About is a section of Settings and sends no view of its own. Used:
  `review_link_open`, as taps, as sessions and as a share of the Settings sessions, per app,
  with the taps per week. Beside them, the times an app asked for the store's rating card
  (`review_ask`), which is not the row.
- **Rental taps by new brand** (Desk [621]: felyx, Cooltra, Check, dublinbikes, vel'OH!,
  Lovélo, Verona Bike and Oslo Bysykkel, in the apps from 1.5.8 and on the map since their
  feeds were switched on, on 8 December 2026; docs/bikes-catalog-plan.md, "Then: the seven
  brands of 1.5.8"), and Metro Bike Share (Desk [713], Los Angeles) and the seven docked
  shares of Desk [716] (Tugo, Lundahoj, Bublr Bikes, Careem BIKE, HSL city bikes, Malmö by
  bike and Le Vélo par TBM), in the apps from 1.5.10 and on the map since their feeds were
  switched on, on 15 December 2026 (docs/bikes-catalog-plan.md, "Then: the eight docked
  shares of 1.5.10"), and MOIN's scooters in Rostock, Schwerin, Stralsund, Greifswald and
  Neubrandenburg, on the website since its feeds were switched on, on 16 December 2026, and in
  the apps from the release after 1.5.11 (docs/german-italian-scooter-feeds.md, "MOIN,
  December 2026"), and the bike brands of docs/bikes-brands-batch.md, StadtRAD Hamburg first,
  on the website and in the apps from 1.5.12 at once, from 23 December 2026
  (docs/bikes-catalog-plan.md, "Then: StadtRAD Hamburg and the first wave of brands"), and
  Neuron's scooters in nine Australian towns, on the website and in the apps from 1.5.12 at once,
  from the end of December 2026 (docs/beam-app-map.md, "Neuron"), and Long Beach Bike Share
  likewise from 30 December 2026 (docs/bikes-catalog-plan.md, "Then: Long Beach and
  Westminster"). The panel was "Rental taps by bike brand" until MOIN, its first scooter brand, on
  16 December 2026. Shown: the brand's scooter, bike and station cards opened
  (`vehicle_select`, `station_select`). Used: `rental_open` with the brand, a tap on Open in, per client
  (web, iPhone, Android), the sessions that tapped and the taps per card opened. The last
  row is every brand, scooters too, for scale: 672 taps and 5,934 cards in the 30 days to
  7 December 2026.

- **Providers no longer shown** (data/unsupported-providers.json: Ryde in the 64 towns
  read through the Mac's bridge, from 14 December 2026, when Ryde blocked it). Shown:
  `unsupported_view`, once a visit for each provider when the dock first shows its greyed
  chip, as sessions. Used: `unsupported_open`, a tap on the chip (on the website, on its
  row in Filters too), which says why, as taps, as sessions and as a share of the sessions shown, per client
  (web, iPhone, Android); the apps' rows are 0 until their next releases.

- **Brands not on ScootRadar yet** (data/not-yet-providers.json: brands known, from a
  first-party source, to rent scooters in a town where ScootRadar shows none of theirs), one
  row a brand, the most tapped first. Shown: `not_yet_view`, once a visit for each brand when
  the dock first shows its greyed chip, as sessions. Used: `not_yet_open`, a tap on the chip
  (on the website, on its row in Filters too), as taps per client (web, iPhone, Android), as
  sessions and as a share of the sessions shown: which missing brand riders want most.

- **Providers gone or on a break** (👋: data/departed-providers.json, an operator that left a
  town within about a month, as Bird Zürich on 7 December 2026; ☃️: a seasonal pause of the
  catalogs or a feed closed for the season), one row a provider and kind, the most tapped
  first. Shown: `departed_view` and `on_break_view`, once a visit for each provider when the
  dock first shows its chip, as sessions. Used: `departed_open` and `on_break_open`, a tap on
  the chip (on the website, on its row in Filters too), which says when it left or when its
  scooters come back, as taps per client (web, iPhone, Android), as sessions and as a share of
  the sessions shown; the apps' rows are 0 until their next releases.

  From 22 December 2026 on the website, and in the apps from their next releases, the `*_view`
  of these three rows counts a chip only over a town or a street, not over the city totals
  (zoom 10 and further out, where the map draws a count per city): a view of half a country
  showed the chips of all its towns to someone who had yet to pick one. The figures shown
  before that day are higher for the same visits, and the shares tapped lower.

- **Brands from the live catalog** (docs/live-catalog.md: the brands the iPhone and Android
  apps learn from scootradar.com/catalog/v1.json rather than were built with, from release
  1.5.12), one row a brand, the most tapped first. Shown: `vehicle_select` and `station_select`
  with `kind: live`, a card of such a brand opened. Used: `rental_open` with `kind: live`, a tap
  on Open in, per app, and the sessions that tapped. A brand an app was built with never carries
  `kind: live` (MOIN is built into 1.5.12), so the rows start with the first brand added after
  that release. The last rows: every such brand, then `catalog_update` (`result: saved`, a new
  copy of the file kept for the next launch, with the brands learned as `value`; `result: invalid`,
  a file the app's checks refused, which should stay 0) per app.

- **Android app on F-Droid** ([panel](https://grafana.plhery.com/d/scootradar-features?viewPanel=panel-18),
  the website from 31 December 2026, the day after F-Droid published the app: its page in F-Droid's
  own catalog, linked in the foot of every page but the map and, on Android, in Settings › About
  under Google Play's row). Shown: `fdroid_view`, the link come into view, once a page for each
  place. Used: `fdroid_open`, the link followed, as taps, as sessions and as a share of the
  sessions shown, by place. The last row is Google Play's invitation (`invite_view`,
  `invite_install`), for scale.

- **Cargo bikes** (docs/bikes-beta.md, "Cargo bikes": a cargo bike's card says Cargo e-bike or
  Cargo bike, and a station's card how many cargo bikes are among its bikes; asked by a rider for
  nextbike's), on the website from 17 December 2026 and in the apps from the release after 1.5.12,
  one row a client (web, iPhone, Android) and one for all. Shown: `vehicle_select` with `cargo`, a
  cargo bike's card opened, and `station_select` with `cargo`, the card of a station holding one, and
  the sessions that opened either. Used: `rental_open` with `cargo`, a tap on Open in from such a
  card, the sessions that tapped and the taps per card opened. `cargo` is sent only when true, as a
  boolean (Umami keeps it as the string "true").
  https://grafana.plhery.com/d/scootradar-features?viewPanel=panel-9
- **Voi in North Rhine-Westphalia** (docs/voi-app-map.md, "North Rhine-Westphalia"; Desk [777]),
  in the cache from 21 December 2026, so on the website and in both apps at once, read from
  Prometheus rather than Umami. Riders see Voi's scooters in the twelve towns while NRW.Mobidrom's
  feeds are stale; the panel counts, by feed, the stops the rider map stood in for
  (`scootradar_voi_fallback_stops_total`), the rider-map calls made in them
  (`scootradar_voi_fallback_calls_total`), the calls per stop, and whether one stands in now
  (`scootradar_voi_fallback_active`). Its scooters are counted as served by the map's own
  counters, as any feed's.
  https://grafana.plhery.com/d/scootradar-features?viewPanel=panel-10
- **Bikes alone** (docs/bikes-beta.md, "Bikes alone"; Desk [796]): with only Bikes chosen the map leaves out the
  apps that rent no bikes in the town, and their parking bays, on the website from 22 December 2026 and in the apps
  from their next releases, one row a client (web, iPhone, Android) and one for all. Used: `vehicles_filter` with
  `result` `bike`, Bikes chosen, and `vehicles_start` with it, a map opened on Bikes chosen before. Shown:
  `bikes_only_view`, a town shown with Bikes alone, and the apps those views left out (`count`, `value` in the
  apps), in all and per view. In the 30 days before, Bikes alone was chosen 129 times.
  https://grafana.plhery.com/d/scootradar-features?viewPanel=panel-11

## Retention

ScootRadar has no consent banner (Desk [586], 6 December 2026); instead Umami keeps
its rows for at most 25 months, as the privacy notice says. On netcup,
`scootradar-umami-purge.timer` runs on the 2nd of each month at 10:20 UTC and deletes,
for ScootRadar's three websites only (web, Android, iOS), the events, event data,
session data, error reports and other visit rows older than 25 months, then the
sessions nothing newer points to; the other sites in that Umami are never touched.
Each run's counts go to `/var/log/scootradar-umami-purge.log` and the journal. Running
`/usr/local/sbin/scootradar-umami-purge` without `--apply` is a read-only dry run.
Sources and undo: the netcup-server skill's `scripts/scootradar-umami-purge/`. The
oldest rows are from 8 September 2026, so the first deletes come in October 2028.

## Error reports

Since 14 November 2026 the website also sends Umami a report of each error of its own
scripts (`src/lib/errorReports.ts`), as Umami 3.5's error reports (`type: "error"`), to
the same collector, with the same session cache and under the same conditions as its
events: on `scootradar.com`, in a production build, while analytics is on. They are in
the ScootRadar website's Errors tab,
<https://umami.plhery.com/websites/6e60b4ab-b4ee-4785-9699-a7f32127b358/errors>, where
Umami groups them by name and the top ten frames of their stack.

- Sent: an uncaught error thrown in the site's scripts (`/_next/`), and an unhandled
  rejection with an `Error` whose stack runs through them. Not sent: "Script error."
  (another site's script), an error with a frame of a browser extension
  (`chrome-extension:`, `moz-extension:`, `safari-web-extension:`, `webkit-masked-url:`…),
  a rejection with anything but an `Error`, and the noise `IGNORED_ERRORS` lists
  (`src/lib/errorScrub.ts`): a network failure, a request aborted or timed out, a script
  that did not arrive, a ResizeObserver loop. At most five a page load, one per message.
- A report holds the error's name, message and stack (cut at 16,000 characters), the
  page by the path its page views are counted under (`/map`, a guide's address, `/`),
  `release`, the deployed commit (`WORKERS_CI_COMMIT_SHA` at the build, in the pages'
  `<meta name="scootradar-release">`; empty in a build outside Workers Builds),
  `environment: "production"`, the browser's language and the tag `platform` (`web`,
  `pwa`).
- Before it goes, `scrubText` takes out of the message and stack the query and fragment
  of each address, and the ids of its path (a segment of six characters or more with a
  digit, or with three digits in a row, reads `:id`; the site's scripts keep their
  names); email addresses; numbers with three decimals or more (coordinates); quoted
  text with a space in it or over 40 characters (a search), while a quoted name such as
  `'map'` in "Cannot read properties of undefined (reading 'map')" stays; and anything
  shaped like a key or a long number. Each becomes `[Filtered]`.
- Umami 3.5 answers 429 with `Retry-After: 60` past its quota of error reports: the page
  then sends none for that long, its events still going. A body over Umami's 48,000
  bytes is not sent.
- The stacks are of minified scripts; no source maps are built or uploaded (OBSERVABILITY.md,
  "Browser errors", which also has what Sentry will get once the website has a project there).

## Deployment/verification

Run lint, web tests, OpenNext build and iOS tests. Deploy with `npm run deploy`
(the existing Cloudflare auth is required). Check production CSP allows only the
specific collector origin in `connect-src` (and the Sentry ingest origin once
`SENTRY_BROWSER_DSN` is set); script restrictions stay unchanged.
Use Chrome to interact with the deployed map and verify named events in Umami.
Use a simulator smoke launch for native API/transport verification, and check that
its visit shows in ScootRadar iOS: Umami answers a user agent it takes for a bot
with `{"beep":"boop"}` and HTTP 200, so the app sees no error. Smoke visits remain
visible in production analytics; they can be identified by test time/platform.
