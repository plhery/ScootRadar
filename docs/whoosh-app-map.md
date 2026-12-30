# Whoosh rider map

Integrated on 24 October 2026 with a user-authorized rider account. A Kazakhstan
phone login works; a UK phone login returned the app's generic error. Latin
American signup offers Google/Apple instead of phone login, but the Kazakhstan
session can read those markets too. The account needs no payment card to read
the map.

The catalog adds 24 reviewed regions: Brazil (9), Chile (7), Colombia (1),
Mexico (2), Kazakhstan (2), and Belarus (3). Russian regions are excluded.
Concepción and Ilhabela were listed but season-closed with no ride polygons;
they were not added. Mexico City was added, then removed the same day: its
region reports its season over because SEMOVI's pilot ended on 31 August 2026
(see [coverage gaps](coverage-gaps.md)). The operator's region centers
sometimes lie outside its ride polygons, so those map anchors use the nearest
ride polygon instead.

## API and completeness

The verified Android app is `com.punicapp.whoosh` 4.1.0 / 420790; provenance is
recorded in [the original investigation](jet-whoosh-beam-luup-app-maps.md#app-provenance).
The Node-only adapter is [server/whooshApp.ts](../server/whooshApp.ts).

- `GET https://api.whoosh.bike/regions/active?lat=&lng=` lists regions. The
  `X-region-id` header also changes which group is returned: a Kazakhstan
  header gave Russia/Kazakhstan/Belarus; a Santiago header gave Latin America.
- `GET /regions/location/{id}/info` supplies identity, status, time zone and
  `seasonIsOver`. A closed season is a successful empty fleet, not a feed error,
  and no map search is sent. It pauses the feed, as a catalog's seasonal window
  does ([seasonalPauses.ts](../src/lib/seasonalPauses.ts)): `scootradar_feed_paused`
  is 1, so "feed empty" and "feed stopped" ignore it and Sentry is not told it
  stopped, and the answers name it in `meta.seasonOver`, so the dock, on the
  website and in the iOS app, says the town is off season where no other
  operator runs (Astana and Zapopan, not Almaty, which has JET). The region
  info is read again each hour, and the pause ends as soon as it says the
  season is open. Almaty, Astana and Zapopan closed on 24 October 2026, and so
  was the region listed as Temuco (`ZPC`), where Go Jet runs. Go Jet won
  Temuco's tender and has run the city's scooters and e-bikes since 1
  September 2026, for two years
  ([Municipalidad de Temuco, 17 August 2026](https://www.temuco.cl/nueva-empresa-de-electromovilidad-desembarca-en-temuco-con-bicicletas-y-scooters-de-ultima-generacion-y-a-mitad-de-precio/)),
  so Whoosh's season there may not open again.
- `GET /regions/location/{id}/areas` supplies ride polygons. The app's
  `MapAreaUiAssembler` uses enabled `LIMITED` polygons as holes in the global
  out-of-ride-area mask. These are the collection areas. Forbidden polygons
  alone do not define coverage: a region open for its season that lists no
  ride polygon, only forbidden ones, is swept over its reviewed coverage
  instead, and `whoosh_region_without_ride_area` (region, coverage) is logged
  once, and again each time it loses its polygons. The list also holds the
  nearest region's polygons (the info's `nearestRegions`): Temuco's and
  Villarrica's are the same three, and Joinville's, while its season was over on 24 October 2026,
  only Curitiba's. The collector skips a polygon wholly outside the region's
  coverage, which is the other region's to collect, and logs
  `whoosh_areas_outside_coverage` once, and again when that count changes. One
  that crosses the coverage's edge by up to 1 km is swept over the coverage
  alone, without the strip beyond it; one that crosses it further, or a wrong
  or global area, fails the sweep, and so does a region with no polygon inside
  its coverage (since 18 December 2026; below). Such a polygon's envelope is
  logged as `whoosh_area_crosses_coverage` (region, coverage, areas, metres)
  once, and again when it changes, to review the coverage by: from 13 November
  2026 at 09:42 UTC Campo Grande's sweeps failed so, and no line said how far
  its area had grown. How far it reaches, in metres, is the gauge
  `scootradar_whoosh_ride_area_overshoot_meters{feed}` at each sweep, 0 within
  it, which Grafana's "ScootRadar Whoosh ride area past its bounds" watches.

  The catalog first took each region's bounds from that list, so Joinville
  had Curitiba's and Temuco and Villarrica the box around all three towns.
  Since 24 October 2026 Joinville's are its municipality's
  ([OpenStreetMap relation 296650](https://www.openstreetmap.org/relation/296650)),
  around Whoosh's region coordinate (-26.3016, -48.8480). `ZPC`, Pucón's
  airport code, is Temuco's region: Whoosh names it "Temuco" and places it in
  Temuco's polygon, where Whoosh has run since 2023
  ([Reporte Minero](https://www.reporteminero.cl/noticia/noticias/2023/11/e-scooters-temuco)).
  Villarrica's region (`SCVI`) holds the Pucón and Villarrica polygons, and
  all its 172 scooters on the evening of 24 October 2026 were in Pucón; it is now
  two service areas, Pucón and Villarrica. Minsk and Borisov shared one box
  around both towns, and Santiago, Rancagua and Viña del Mar one around all
  three. Each is now the box around its own polygons, the ones its scooters
  were in that evening: three in Santiago, one each in Rancagua, Minsk and
  Borisov, and Viña del Mar's region also holds Limache's polygon, so it has
  two service areas, Viña del Mar and Limache.
- `POST /client/devices/searches` returns `devices`, with the request below.
  Despite the field names, the app sends southwest as `upperLeft` and northeast
  as `bottomRight`, rounded to six decimals.

```json
{"clientSearchDevicesParams":{"visibleArea":{"upperLeft":{"lat":-33.43,"lng":-70.62},"bottomRight":{"lat":-33.41,"lng":-70.59}},"regionIds":["<reviewed region UUID>"],"type":["scooter"]}}
```

The search returned zero for larger viewports even though contained small
views had scooters. A 0.05-degree view returned exactly 300. The collector
therefore covers each ride polygon's envelope with views at most 0.04 degrees
on either axis and subdivides any response of 300 or more, down to views
under 0.0001 degrees (about 11 m) on a side. Disjoint polygons
do not cause a sweep of the gap between them. Duplicate scooters at shared
edges are merged. A failed view, persistent cap, unreviewed ride-area expansion,
or budget of more than 512 requests fails the whole collection; partial results
never replace the previous snapshot. HTTP-200 application errors also fail.

Until 3 November 2026 the collector stopped after six cuts, at views of about
70 m. That morning São Paulo's map had 392 scooters within some 36 by 29 m on
Avenida Brigadeiro Faria Lima, in Pinheiros (no more than 3 at one point), and
from 08:17 UTC every sweep of the city failed on that view, while its other
2,600 scooters were spread as usual: 3,006 in all, found by a sweep that cut
through the cluster. The API still kept each search to its view, and returned
none outside the ride area (SCOOTRADAR-CACHE-65).

Each region's bounds are the reviewed coverage: its ride polygons' envelope and
0.001 degrees (about 110 m) on each side. On 4 November 2026, between 12:56 and
14:55 UTC, Whoosh moved Recife's ride polygon's southern edge 555 m south, by
the airport, where it straddles the town line with Jaboatão dos Guararapes
(three of its 173 points); every sweep then failed on the unreviewed expansion,
the feed expired at 15:06 UTC and Sentry was told at 15:36 (SCOOTRADAR-CACHE-65
again). The region was still active, its season not over, and its other 23
regions collected as usual. Its south bound went from -8.14695 to -8.15296; a
scooter past the town line counts under Jaboatão, as JET's do.

From 13 November 2026 at 09:42 UTC every sweep of Campo Grande failed the same
way, and the feed expired. Once the cache logged it
(`whoosh_area_crosses_coverage`, 14 November), its ride area's envelope had
reached 5 km further west, to -54.67069, about 9.5 km from the centre and well
inside the municipality; its other three sides had not moved. Its west bound
went from -54.62322 to -54.67169, and a sweep plans 8 views instead of 6.

From 17 November 2026 at about 13:11 UTC every sweep of Florianópolis failed
the same way (SCOOTRADAR-CACHE-65, which regressed). Whoosh had grown the
island's southern ride area by some 9 km, from about -27.635 to -27.71801, to
Campeche and Morro das Pedras, and added a seventh ride polygon in the
island's northeast, Ingleses and Santinho, out to -48.37578: wholly east of
the coverage, it was skipped, and logged as one polygon outside it, which no
line before 17 November had said. Both lie in the municipality. Its south
bound went from -27.63594 to -27.71901 and its east bound from -48.41937 to
-48.37478.

From 19 November 2026 Campo Grande's list held only its two forbidden zones and
no ride polygon, while the region stayed active and open for its season, and
every sweep failed on that (`Whoosh region has no ride areas`); the feed
expired at 22:20 UTC. At 00:50 UTC on 20 November a sweep of its coverage and
0.05 degrees around it found 577 scooters, all inside the coverage, with a
median battery of 71%. The collector now sweeps such a region over its reviewed coverage, as
above, in Campo Grande's case the 8 views its ride polygon took.

Between 20:06 UTC on 22 November 2026 and 19:36 UTC the next day, Whoosh moved
Viña del Mar's ride area 134 m further west, to -71.57083, 40 m past its
reviewed coverage; its other sides had not moved. The region's once-a-day sweep
failed on it from 19:36 UTC on 23 November, and the feed expired at 22:06 UTC
(SCOOTRADAR-CACHE-65 again). Its west bound, and its Viña del Mar area's, went
from -71.5704 to -71.57184.

Between 18:16 UTC on 30 November 2026 and 17:46 UTC the next day, Whoosh redrew
its Monterrey region's (`whoosh_mx_spr`) single ride area: its north edge moved
2 km north, to 25.70503, 1.9 km past the reviewed coverage, its west edge 7.2 km
east, to -100.35231, east of San Pedro Garza García's centre, and its south edge
300 m north; its east edge had not moved. The sweep failed on it, and the feed
expired at 20:16 UTC on 1 December (SCOOTRADAR-CACHE-65 again). Its north bound
went from 25.68824 to 25.70604; the west bound stays, so a ride area that comes
back west is still reviewed.

Between 18:01 UTC on 15 December 2026 and 15:21 UTC the next day, Whoosh moved
its São Paulo region's (`whoosh_br_gru`) ride area east to -46.55148, 59 m past
its reviewed coverage; its other sides stayed inside. The sweep failed on it
from 15:21 UTC on 16 December, and the feed expired at 20:01 UTC. Its east bound
went from -46.55206 to -46.55048, the area's edge and the 0.001 degrees its
other sides have.

Santiago's (`whoosh_cl_scl`) ride area went west to -70.77971 on 29 December
2026, 601 m past its reviewed coverage, seen at 21:11 UTC; its other sides stayed
inside. Its west bound went from -70.77325 to -70.78071 the same way on 30 December,
before the area reached the kilometre at which its sweep fails.

Since 18 December 2026 a ride area that crosses the reviewed coverage by up to
1 km no longer fails the sweep. Of the six redraws above, three were that
small and each took its region off the map for a day or more: Recife's 445 m
past its bound (4 November), Viña del Mar's 40 m (23 November) and São Paulo's
59 m (16 December). Such a region is swept over its reviewed coverage alone:
no request leaves it, as before, and its scooters in it are served, while
those in the strip beyond are missing until the bound is moved. The cache
gives how far the area reaches, in metres, as
`scootradar_whoosh_ride_area_overshoot_meters{feed}`, and Grafana's warning
"ScootRadar Whoosh ride area past its bounds" fires on any overshoot, with or
without a failed sweep, and holds across a restart of the cache (it reads the
last value within 36 hours, as a region nobody opens is swept once a day) until
a sweep finds the area within the bounds: read the envelope from
`whoosh_area_crosses_coverage` and move the bound as above. Further than 1 km, as Monterrey's 1.9 km, Campo
Grande's 5 km and Florianópolis's 9 km, the expansion is unreviewed and the
sweep still fails, and so does a wrong or global area; the feed then stops, as
before.

Positions are `state.position.point.{lat,lng}`. Battery is `battery.power`;
`battery.distanceToCharge.amount` defaults to kilometres in the app's
amount-unit mapper. The search, though asked for `type: ["scooter"]`, lists
bikes too, by model. Since bikes came in beta ([bikes-beta.md](bikes-beta.md))
they are kept beside the scooters: `NB_A200` and `NB_B100`, Ninebot's, which
builds vehicles with a motor only, as `vehicle_type` `"ebike"`, and `BIKE` as
`"ebike"` when it reports a charge, `"bike"` with neither battery nor range
otherwise, as the map says nothing of its motor. A bike whose position fails
the checks, or lies outside its view, is left out, where a scooter's fails the
sweep; a view still splits on every device it lists, so a sweep asks the views
it asked before. Whoosh's map gives no price. The collector retains
unknown battery/range values as null. No rider profile or phone number enters
the vehicle snapshot, and no booking or ride endpoint is called.

All requests share a one-second queue, including renewals and cold starts.
Metadata is cached for an hour; 429 respects Retry-After with a bounded cooldown.
A token rejected with 401 gets one renewal/retry before authentication backs off.
Cold sweeps and watched regions can take longer than the normal minute interval.
A region nobody looks at is swept once a day, between 08:00 and 21:00 there
(`APP_MAP_IDLE_INTERVAL_MS`), as every app map.

## Forbidden areas

Since 25 December 2026 the map draws the enabled `FORBIDDEN` polygons of the
same `/areas` list as no-riding zones, with no request more: the list is read
once an hour for the sweeps. Before, they were read and dropped.

What the word means was checked first, as the reply gives a type and no rule:

- Whoosh says a scooter stops in what its app draws as a forbidden zone: in
  Russia "marked red in the app", where scooters "stop responding to the
  throttle" ([Sobaka.ru, 12 March 2022](https://www.sobaka.ru/city/city/146489)),
  and for all its countries "before it stops once entering the No Traffic Zone"
  ([Whoosh, 6 November 2022](https://whoosh.bike/news/scooter_audio_signals_get_renewed)).
  Porto Alegre's city hall says the same of its launch there
  ([27 October 2023](https://prefeitura.poa.br/gp/noticias/porto-alegre-recebe-450-patinetes-eletricos-compartilhados)),
  and São Paulo's press of the launch there
  ([Mobile Time, 13 December 2024](https://www.mobiletime.com.br/noticias/13/12/2024/whoosh-patinetes/)).
  No source found describes a red zone where only parking is off.
- The operator's own names for the polygons of this type say it too: "No
  Ridding zone Trindade 2" (Florianópolis), "NRZ Montt" and "NoRidign Padre"
  (Temuco), "renca zona roja" and "Prohibido SJ LL" (Santiago), "Prohibido
  Ingreso al condominio" (La Serena). Most others are named for a cemetery, a
  square, a park, a mall or a median: eleven looked up on OpenStreetMap, in seven
  towns, have their middle within 100 m of the place's own (Barigui, Curitiba's
  largest park, 470 m). Curitiba's "Mercado Municipal" lies 1.4 km from it.
- In the first sweep after 01:40 UTC that day, 74 of the 16 open regions' 19,618
  scooters stood in one of the 189 drawn, 30 of them in Monterrey, whose 79 are
  mostly squares, parks and medians, and 21 in Santiago.

One is left out: Santiago's "no parking la granja", 877 hectares, a whole
commune. Its name says parking and its type says riding, and none of the
3,879 scooters stood in it, so nothing tells which holds; any polygon whose name
says "no parking" is treated the same. A polygon outside the region's own bounds
is the nearest region's (Viña del Mar lists Santiago's), and is left to it. São
Paulo lists none. A region closed for its season has none, as its list isn't
read then. Ending a ride is another matter: Whoosh ends one only at a "P" of its
app, which this map doesn't read.

## Night rules

On 25 October 2026 no town of a Whoosh region outside Europe had a night ban
on renting that we could find, in a municipal rule or a published permit, so
none is in `data/rental-curfews.json`. The map leaves out scooters that can't
be hired, and every region's sweeps from midnight to 5:00 local on the night of
24 to 25 October found at least 82% of the day's scooters (Minsk 4,466,
Santiago 4,564). Rechecked on 28 October 2026: Whoosh's terms for Brazil
([21 March 2025](https://whoosh.bike/terms_br/pt)) and Chile
([29 December 2025](https://whoosh.bike/terms_cl/es)) set no hours, and Rio de
Janeiro's Decree 57.657 (D.O.RIO, 10 March 2026) sets none but has each
operator state its own days and hours in the plan it files, which isn't
published. Limache's runs "24/7" (see the [Chilean guide](chilean-scooter-feeds.md#night-bans-october-2026)).
San Pedro Garza García's service runs 24 hours
([Players of Life, April 2026](https://playersoflife.com/monterrey/san-pedro-acelera-hacia-el-mundial-2026-asi-funciona-su-innovador-sistema-con-scooters-electricos/)).
Minsk rents scooters from mid-March to mid-November, as agreed with the city
([Myfin, 12 January 2024](https://myfin.by/article/zhizn/v-minske-ustanovili-sroki-prokata-elektrosamokatov-spojler-zimy-tam-net)),
so expect its region to close then. Its Upper Town was closed to sharing
scooters from Friday 20:00 to Monday 08:00 from June 2023, a zone rule not
confirmed for 2026. Chilean comunas' permits aren't published, so one of them
may still set hours.

## Private session

The cache reads mode-0600 `/data/whoosh-session.json`, owned by its Node UID
(1000). `WHOOSH_SESSION_PATH` overrides the path for local checks. Its format is:

```json
{"version":1,"clientId":"<Cognito app client>","deviceId":"<app UUID>","apiKey":"<app API key>","refreshToken":"<rider refresh token>"}
```

Keep all values in that private volume, never Git, public catalogs, browser
code, build variables, logs or fixtures. Access and ID tokens live in memory.
`POST https://cognito.whoosh.bike/` with Cognito `InitiateAuth`,
`AuthFlow: REFRESH_TOKEN_AUTH`, the client ID and refresh token renews the pair.
A rotated refresh token is saved atomically. Replacing the private seed repairs
an expired login without a cache restart after its authentication cooldown.

## Verification

Fresh automated complete sweeps on 24 October 2026 returned:

| Region | Scooters | Vehicle requests | Elapsed |
| --- | ---: | ---: | ---: |
| Santiago | 4,648 | 94 | 96 s |
| São Paulo | 2,914 | 56 | 58 s |
| Almaty, season closed | 0 | 0 | 1 s |

Every returned scooter in both live sweeps had battery and range. The seeded
production cache container also renewed the session and read 73 scooters in a
bounded Santiago view, without restarting the collector. Other catalog entries
were validated against authenticated region identity and ride-area metadata;
their live availability varies, and several were season-closed.

Unit tests cover cap subdivision, deduplication, failed-sweep atomicity,
identity/geometry validation, season closure, application errors, shared
renewal, 401 recovery and 429 cooldown. New countries are included in generated
web/iOS catalogs, credits, provider links and address search. Postal field order
and postcode patterns were checked against Google's primary libaddressinput
metadata ([Brazil](https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/BR),
[Chile](https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/CL),
[Colombia](https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/CO),
[Mexico](https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/MX),
[Kazakhstan](https://www.gstatic.com/chrome/autofill/libaddressinput/chromium-i18n/ssl-address/data/KZ)).
