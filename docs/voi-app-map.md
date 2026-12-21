# Voi authenticated rider map

Verified 24 October 2026 using the publisher-signed Android app 3.360.0
(build 4000), after the user signed into their rider account and authorized
using its map. The APK's signer matches Voi's
[app-link association](https://open.voi.com/.well-known/assetlinks.json).
This is an unofficial rider API integration. Existing public GBFS feeds remain
the sources wherever they already cover Voi. In Switzerland, since 28 October
2026, the national feed's scooters stand where the rider map puts them in its
eight zones (`server/swissAppMaps.ts`, DATA_SOURCES.md): Zürich 194, Winterthur
128, Basel 206, Bern 222, Biel/Bienne 418, Frauenfeld 201, Schaffhausen 427 and
Illnau-Effretikon 319, 2,376 scooters that day against the national feed's 2,438.

The live audit checked 148 app regions by their exact zone id, then fetched
117 active, scooter-capable regions after removing test/demo regions and
Port of Moerdijk's restricted employee service. There were 113 nonempty
scooter regions in 11 countries. Arnhem contained bikes only; Skaun Orkland,
Haugesund and Turin contained no scooters. Every returned scooter matched
its requested zone. Public Voi fleets were checked for matching vehicle ids
and positions before adding the 72 app regions below.

| Country | App regions added |
| --- | ---: |
| AT | 2 |
| DE | 22 |
| DK | 3 |
| FI | 4 |
| GB | 17 |
| IT | 2 |
| NO | 7 |
| SE | 15 |

These add 50 destinations, taking the catalog from 534 in 28 countries to
584 in 29. Denmark adds Aarhus, Odense and Aalborg. City names are merged
with the existing catalog, including the separate towns in the Mainz/Wiesbaden and
Cheltenham/Gloucester service areas. The 12 NRW.Mobidrom feeds added in
parallel retain official GBFS instead of the overlapping rider regions.
Counts describe this audit, not a promise that every fleet remains available.

## Session and collection

The Node cache reads `/data/voi-session.json`, or `VOI_SESSION_PATH`:

```json
{"version":1,"authenticationToken":"<rider authentication token>","deviceId":"<app-scoped device id>"}
```

Keep this file owned by the cache user with mode `0600`, outside the repository
and web assets. The production file was seeded into the existing persistent
volume over SSH stdin, with no credentials in command arguments. No login
credentials enter the Worker, browser, generated catalog or logs. A new login
can replace this file without restarting the cache.

`POST https://api.voiapp.io/v1/auth/session` accepts
`{"authenticationToken":"…"}` and the Android app/device headers. It returns
an `accessToken` valid for 15 minutes and an `authenticationToken`. The
observed authentication token lasts approximately 540 days. Renewal is shared
across concurrent collections; rotation, if returned, is saved atomically
before the access token is used. A rejected access token gets one renewal and
retry. Repeated authentication failures back off for a minute; HTTP 429 pauses
requests across all Voi regions for the provider's Retry-After interval.

`GET /v2/rides/vehicles?zone_id=<id>&include_suggestion=false` carries
`X-Access-Token`. The response's `data.vehicle_groups[].vehicles` contains
both bikes and scooters, even with the app's scooter category query filter.
The parser keeps `category === "scooter"`, requires the exact zone id and
valid coordinates, and deduplicates by vehicle id. Since 29 November 2026 it
keeps the bikes too, in beta ([bikes-beta.md](bikes-beta.md)), as
`vehicle_type` `ebike`, as Voi rents no pedal bike: a category of `bike` or
`ebike`, with or without a separator. Dresden's zone named its 689 e-bikes
`ebike` on 1 December 2026. A bike of another zone, or one that fails the checks, is left out
rather than failing the zone; any other category stays out. `locked: true`
is normal for a parked scooter and does not mean it is unavailable.

Battery is a percentage. Range, fares, vehicle-specific rental links, parking
and zones remain unknown. Since 29 October 2026 the card's **Open in Voi**
opens Voi's app on the link Voi's public feeds give every scooter,
`https://lqfa.adj.st/closest_vehicle?…`, which the app claims; without the
app, a phone goes on to its store (`data/providers.json`). A completed response is its observation time;
the source supplies no independent position timestamp. The map's usual
expiry and municipal night-ban rules still apply. At most 120 calls start
in any 60 seconds, with the scheduler's two concurrent slots per host; requests
have a 20-second deadline and bounded response bodies. App endpoints are
excluded from GBFS discovery, parking and zone retrieval.

## Dresden, a zone of e-bikes alone

Dresden's zone, 384 of the app's zone list (read on 30 October 2026), held no
e-scooter the night it was added, when the parser kept scooters alone, and
left the map (a88aef25). Since 1 December 2026 it is read again, as
`voi_de_app_384`, after a rider there missed Voi, for its e-bikes alone
(`bikesOnly`, [bikes-beta.md](bikes-beta.md)): in a town of Bolt's and
RideMovi's scooters and Lime's e-bikes, it counts in no scooter list, total or
alert, nor in `scootradar_feed_vehicles`, and is read as Voi's scooter towns
are, once a day in Dresden's daytime while nobody looks and every minute while
someone views it with Bikes or Both. A scooter on its map is left out, and the
cache logs `voi_bikes_only_zone`, with the zone's bikes, the scooters it left
out and the categories its map named, at the zone's first read after each
start and whenever it leaves a scooter out: Voi's scooters there, once they
are out, belong in a feed of scooters, as its other German towns' are (drop
`bikesOnly`). The city lists Voi with up to 833 e-scooters and up to 1,000
e-bikes ([Dresden's sharing page](https://www.dresden.de/de/stadtraum/verkehr/sharing.php)).

Its first read, by the cache at 12:03 UTC on 1 December 2026, held 689
e-bikes, all of category `ebike`, and no scooter: `scootradar_feed_bikes`
689, no `scootradar_feed_vehicles`, its state ok. The website, asked for
bikes in central Dresden, showed 73 of them beside Lime's 160.

## North Rhine-Westphalia, standing in for NRW.Mobidrom

Voi's twelve towns of North Rhine-Westphalia come from NRW.Mobidrom's official feeds, which stopped serving them on 15
December 2026 from about 13:54 to 15:09 UTC and on the 17th from 10:24 to 12:54. Since 21 December
(`server/nrwVoiFallback.ts`, Desk [777]) each town's zone of the rider map stands in while its feed is stale: the feed is
asked first at every collection; once it has given no fresh positions for 10 minutes, the zone is read, at most every 2
minutes, through the same session and pace as the other zones, until the feed gives fresh positions again. A fresh feed
costs no call to Voi. Twelve feeds standing in at once make at most 6 calls a minute. The stops and their calls are
counted by feed (`scootradar_voi_fallback_*`) on Grafana's "ScootRadar — Feature use", and the cache logs
`nrw_voi_fallback_on` and `nrw_voi_fallback_off`. While a zone stands in, the feed counts as served, so its own stop shows
there and in the log rather than as a stopped feed; Bolt's and Lime's NRW feeds, from the same host, still report it.

The zones, read once through the cache's session on 21 December 2026 at about 17:50 UTC, against the feeds' scooters
then: Aachen 176 (454 against 463), Bochum / Herne / Witten 301 (464, 463), Bonn / Siegburg / Sankt Augustin 279 (912,
913), Dortmund 186 (1,030, 1,036), Düsseldorf / Neuss 174 (2,288, 2,274), Duisburg / Oberhausen 383 (1,099, 1,096), Essen
302 (1,100, 1,098), Köln 240 (4,123, 4,102), Mönchengladbach 363 (754, 758), Münster 290 (972, 971), Paderborn 362 (391,
391) and Wuppertal 330 (727, 725). Each zone's scooters stand inside its feed's bounds, but for a few west of Bonn's,
which the bounds leave out as they do the feed's. The zone's scooters carry no price or rental link of their own; the
card's Open in Voi opens Voi's app, as in its other app zones.

## Torino and København, December 2026

Riders asked for Torino 13 times and Moncalieri 10 in the week to 13 December 2026, and København 25 times; the
controller asked for both leads (ctl-2025). That evening, at about 21:00 UTC, the zone list (`/v1/gateway/zone-centers`)
was read once more, through the cache's own session inside its container, with each zone near the two towns read once:
152 zones, the authentication token unchanged, only ids, centres and counts kept.

- **Torino, zone 241** (centre 45.06851, 7.6374, 3.9 km west of the city's): 788 scooters and no bike, from Collegno and
  Grugliasco (7.5566) to the north of Moncalieri (45.0093) and the hills (7.7301). It held none on 24 October, before
  the Città metropolitana's new service, which authorises Dott and Voi alone, started early in November. On the map as
  `voi_it_app_241`, in Torino's town with its centre, its box the zone's spread plus about 1.5 km.
- **København, zone 12** (centre 55.66519, 12.48534): 3,192 e-bikes and no scooter, from 55.6174 to 55.7346 and
  12.4489 to 12.6516; Voi rents e-bikes there since May 2026. On the map as `voi_dk_app_12`, `bikesOnly` as Dresden's,
  with København's centre and its spread plus about 500 m as its box.
- Zones 7 (Malmö) and 281 (Lund), within 40 km of København, are on the map already, as `voi_se_app_7` and
  `voi_se_app_281`: 634 scooters and 244 e-bikes, and 143 scooters, that evening.

The session, parser and collection tests exercise concurrent renewal,
rotation/restart, authentication failure, rate limiting, malformed replies,
wrong zones, mixed vehicle types and bounds. A fresh authenticated collection
also succeeded inside the existing production `node:26-alpine` container;
the emulator is not needed for ongoing refreshes.

Voi's official licensed GBFS access remains a separate option; its previously
published UK contact is nap@voiapp.io. The rider login does not establish
permission under that partner licence. No email was sent.
