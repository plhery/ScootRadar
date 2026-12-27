# LUUP rider map

Japan's LUUP feed reads the authenticated map of the unmodified official rider
app, `sc.luup.luup` 1.137.0. The user signed in by phone and SMS on 24 October
2026. The prior [app investigation](jet-whoosh-beam-luup-app-maps.md#luup)
records the verified publisher certificate and the signed-out refusals.

## Data and coverage

`server/luupApp.ts` reads
`GET https://asia-northeast1-luup-prod.cloudfunctions.net/mobileApiDBReader-ports/by-location`
with `lat`, `lng`, `radiusInMeter` and a Firebase ID token in `Authorization`.
The radius is limited to 100,000 metres. No App Check header or request signing
was needed on this reader, including from Netcup's Node cache runtime.

The app returns ports with separate `availableKickboardCount`,
`availableCycleCount` and `availableSeatboardCount`. The standing scooters and
the e-bikes become vehicles; the seated scooters don't. Each count produces that
many markers at its port, with stable ids, `system:station:port:ordinal` for a
scooter and `system:station:port:ebike:ordinal` for an e-bike, unknown charge
and range, and no per-vehicle rental link: since 23 December 2026 Open in opens LUUP's app on
`luup.onelink.me/Myjb/`, which the app claims and which sends a phone without
it to its store. These are station counts, as with PubliBike, rather
than observed individual vehicle identities.

`data/japanese-scooter-feeds.json` reviews 19 cities: Tokyo, Osaka, Kyoto,
Nagoya, Kawasaki, Yokohama, Sendai, Fukuoka, Hiroshima, Kobe, Utsunomiya,
Takamatsu, Hamamatsu, Sapporo, Kitakyushu, Tsu, Naha, Onojo and Okazaki.
Tokyo combines the app's `shibuya` and `tokyo-east` regions; Osaka combines
`osaka` and `yodogawa`. A minute costs less in `tokyo-east`, and a vehicle there
gets that price by its port's `cityId`, wherever the port stands (`area` in
`data/listed-prices.json`). Bounds enclose the app's service-area polygons, with a
small margin. A circumscribed circle covers each complete city in one read.
Tokyo, Kawasaki and Yokohama share one: a circle 42 km in radius around the
three, collected for all of them at once and shared out by city id. Read
apart, their circles overlapped and each read took over 20 seconds, of
largely the same ports (29 October 2026).
The reader returns an oversized geohash neighborhood: an 800 m Shibuya read
reached 2,476 m, so results are filtered by reviewed LUUP city ids and bounds,
and deduplicated by port id. Responses are bounded to 64 MiB; malformed data
fails the collection instead of replacing a good snapshot with an empty map.

Ports marked unavailable are excluded. Opening and closing hours are evaluated
in Japan time. Where holiday hours differ, only their intersection with normal
weekday hours is shown, because no holiday calendar is available. Ambiguous
overnight schedules are hidden conservatively. Private campuses, resorts and
other special-purpose regions are not included. Saitama's sampled ports had
no standing scooters and are not included in this reviewed catalog.

The scheduler collects an idle city once a day, between 08:00 and 21:00 Japan time
(`APP_MAP_IDLE_INTERVAL_MS`), and a watched city every minute. At most 60 requests start on LUUP's host in any 60 seconds,
renewals included. HTTP 429 respects `Retry-After`; failed authentication backs off for
a minute, and a rejected ID token gets one renewal and retry.
A port read may take 90 seconds, a renewal 30. Tokyo's read, the whole city
in one circle, takes 25 to 30 seconds from Netcup, and Kawasaki's and
Yokohama's over 20. With a 30-second limit, 21 of Tokyo's 28 reads in the
three hours to 04:30 Japan time on 30 October 2026 were cut off, and its
scooters left the map for 37 minutes (SCOOTRADAR-CACHE-5Y). LUUP rents all
night; it was not a pause.

The zone reader returned 200 zones, whose completeness has not been established.
LUUP's zones are therefore not published by this collector.

## Ports as parking spots

A LUUP ride ends at a port, which the rider
[picks before setting off and may change on the way](https://luup-user-app-web-prod.web.app/beginners-guide/ja/how-to-use-luup/).
Since 24 December 2026 the map shows, from zoom 16, the ports that are open,
have a free place, take scooters and have none now, with the port's name and the
words of the other operators' spots. With Bikes chosen it shows those that take
bikes and have none now, and with Both those that take either and have neither. Until then this page left "zones and parking
guidance" out in one sentence. Its reason, in October, was about the zones alone:
the port list was read whole from the start.

- A port with a scooter gets no sign on a map that shows scooters, nor one with an
  e-bike on a map that shows bikes. LUUP gives its vehicles their port's own
  coordinates, so the sign, drawn over the point, would hide them. Other
  operators' vehicles stand around their spot, beside its sign. The cache keeps on
  each spot the kinds it holds, and takes where that isn't both (`KeptSpot`), and
  leaves out of an answer the signs that would cover something in it
  (`spotShownTo`, src/lib/parking.ts).
- `locatableDeviceCategories` says which vehicles a port takes: `cycle`,
  `kickboard`, `seatboard`. Only a port that names `kickboard` gets a sign with
  Scooters chosen, and only one that names `cycle` with Bikes. On
  24 December 2026, 161 of Tokyo's 9,057 ports took bikes alone, 66 of Osaka's
  2,628, 46 of Kyoto's 1,491, 40 of Nagoya's 1,105 and 5 of Fukuoka's 485, and
  3 of those 318 had a scooter.
- The labels a port carries in the app are read too, and its note on where it is
  (`detail`). A port for the residents of a building ("居住者のみご利用可能",
  "居住者専用ポート") shows neither its scooters nor a sign. A port
  whose label holds another word of refusal ("のみ", "不可", "休業"…), or gives
  hours that `openAt` and `closeAt` don't, gets no sign: we can't tell whether a
  ride may end there now. Labels on prices ("学生限定！50%OFF") don't count.
- The ports come in the reply that gives the scooters, so there is no request
  more, and they stand as long as those: 15 minutes past the last read. A city
  nobody watches is read once a day, and shows neither until the read a rider
  starts.
- Left out: a port switched off, one outside its hours at the time of the read,
  as for its scooters, and a full one, whose `returnableDeviceCount` is 0. A port
  that says nothing of its free places is shown.
- The free places themselves and the hours are not shown: no other operator's
  spot has them, so they would be something new (`maximumDeviceCount`,
  `returnableDeviceCount`, `openAt`, `closeAt`).
- `pinBadgeUi` colours the app's own pins by discount. Its capacity badge says
  `none` at full ports as at free ones, so it doesn't help.
- `luup_ports` in the cache's log counts a city's ports once a day: how many
  there are, got a sign, are off, are closed at that hour, are full, what they
  take, and the labels and notes that may say who can't use them.

**Kyoto's Kamo River.** The banks of the Kamo and Takano rivers are closed to
rented scooters by the prefecture, not by LUUP, so the map shows no zone
there. Kyoto Prefecture's Kamo River Ordinance (京都府鴨川条例) bars
motorised vehicles from them (article 16), with a fine of up to ¥50,000
(article 32), and the prefecture's
[page on its rules](https://www.pref.kyoto.jp/kamogawa/1200551321365.html)
says: "電動キックボードは原動機付自転車に分類されますので、乗り入れは禁止です"
(e-scooters count as motorised bicycles, so riding them in is banned). The
area, bridges and roads aside, is the Kamo from below Takahashi bridge to
the Hiiragino weir and from below Tsūgaku bridge to its confluence with the
Katsura, and the Takano from below Uma bridge to the Kamo. Public zones may be drawn, credited to their publisher, but the
prefecture publishes no geometry: its page has schematic PDFs only, and the
maps of record are kept for inspection at its River Division and the Kyoto
Civil Engineering Office (read on 29 October 2026). So the map doesn't draw
the area; the prefecture's page names it.

**Nagoya's no-parking zones.** The City removes e-scooters left in its
no-parking zones (自転車等放置禁止区域), standing ones among them, and
charges ¥5,000 to give one back. Sakae is one whole area; others run along
the streets around Nagoya Station and other stations. The City publishes them
only as a picture (Sakae's) and as a PDF map for each ward, with no
coordinates. Its open-data catalogue (CC BY 4.0) holds no parking or scooter
dataset (read on 29 October 2026). So the map doesn't draw them.

The City's [site policy](https://www.city.nagoya.jp/about/1017984.html)
(updated 24 October 2025) says that copying or reusing (二次利用) its data
for anything but private use needs, unless the page says otherwise, the leave
of the City department responsible: only content marked with a Creative
Commons licence is free to reuse, and the zone maps are not. Zones traced
from those maps onto OpenStreetMap streets would be such a reuse, even with
none of the City's drawing in them. So the trace of Sakae's zone made on
29 October 2026 is held, not drawn, until the user decides. The zones are set
by the City's public notices (告示), which Article 13 of the Copyright Act
leaves without copyright, each "as the attached map shows"; that is a reading
of the law, not the City's leave.

## Private configuration

Configure these as **runtime-only Coolify secrets on the Node cache**:

- `LUUP_REFRESH_TOKEN`: the user's Firebase phone-auth refresh token.
- `LUUP_FIREBASE_API_KEY`: LUUP's Firebase client API key.

Neither value belongs in a catalog, Git, a build argument, a public Worker
variable, or a `NEXT_PUBLIC_` variable. No phone number, SMS code, profile or
payment data is required by the collector. Examples contain names only.

ID tokens last about an hour. The collector exchanges the refresh token at
Google's [Secure Token endpoint](https://firebase.google.com/docs/reference/rest/auth#section-refresh-token),
caches the ID token in memory and renews a minute before expiry. Concurrent
city reads share one renewal. If Google rotates the refresh token, it is
saved atomically as mode 0600 in `/data/luup-session.json`, alongside the
persistent snapshot (`LUUP_SESSION_PATH` overrides the path). A digest of the
runtime seed ties this saved rotation to its login, so a replacement secret
supersedes the previous login. Exceptions and logs contain status codes only,
never upstream authentication bodies or request URLs containing the API key.

If the session is revoked, sign in again with the official app, replace
`LUUP_REFRESH_TOKEN` in Coolify and let the normal CI-gated deploy restart the
cache. The Android emulator does not need to remain running.

## Verification on 24 October 2026

The signed-in reader and Google's session renewal returned HTTP 200. Shibuya's
290-port sample changed at ten ports in 56 seconds, from 371 to 372 scooters;
Osaka's initial sample returned 789 ports and 1,034 scooters. A complete
19-city sweep returned 17,430 reviewed ports and 19,737 available scooters
before opening-hour filtering; these are observations, not expected totals.
A separate check in a temporary Node 26.12.1 container on Netcup renewed the
session and collected 12,154 Tokyo scooters without App Check. The compiled
parser accepted all 19 saved city samples, retaining 19,637 scooters after
opening-hour filtering. APKs, raw responses and login credentials stay outside
the repository.

Tests cover renewal and rotation across restarts, concurrent readers, token
rejection and rate limits, secret-safe failures, response limits, full-city
request coverage, geographic and vehicle-type filtering, stable station ids,
closed ports, opening hours and collector wiring.
