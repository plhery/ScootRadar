# RideMovi rider map

Verified on 1 November 2026 using RideMovi's official Android 5.2.0 app
(`com.ridemovi.app`) and a dedicated rider account. The Node cache reads the
same map API at `https://api.ridemoviapp.com`. Dresden was the first town;
since 22 November 2026 the cache reads every town where RideMovi has a scooter
area with scooters in it ([Towns](#towns)). This is an unofficial
authenticated integration.

## Login and private session

An operator-authorized companion APK on the physical Pixel completed an email
code login and transferred its own issued session to the Mac over a private
ADB reverse port. The official app's private storage was not read. Google's
Android reCAPTCHA SDK performed the email-send check on the phone with the
official installed application's package metadata; the companion's own package
name was rejected. No emulator or attestation keybox was needed for this path.

The app requests `POST /user/sendVerifyCodeByEmail` with query parameters
`mobileNo`, `email`, `deviceId`, and JSON containing `reCaptcha` and `siteKey`.
The action is `email_otp_send`. `mobileNo` is country calling code followed by
the local number, **without a plus sign**. Verification posts `{}` to
`/user/loginByEmail` with `email`, `otp`, and the **same** `deviceId`. A code
already consumed in another app cannot be replayed to obtain its session.
The returned `data.token` worked in ordinary HTTP requests from both the Mac
and the Netcup cache container without a device-id header or a connected phone.
The one session reads every town: on 22 November 2026 its token read the map
in Italy and Norway as in Germany.

The cache reads `/data/ridemovi-session.json`, overridden by
`RIDEMOVI_SESSION_PATH`, beside `SCOOTER_SNAPSHOT_PATH`:

```json
{"version":1,"token":"<issued rider token>"}
```

The issued token was an opaque 32-character hexadecimal value, not a JWT.
No expiration or refresh token was supplied, and no automatic renewal flow
has been verified. Its long-term lifetime remains unknown. The collector
only reads maps: it never requests codes or calls ride or payment endpoints.
On HTTP 401 or API code 15000 it stops using that token until an operator
replaces the file following a fresh login, and tells Sentry at once, as
"RideMovi's rider session needs an operator", as it does when the file goes
missing, malformed or readable by others (docs/OBSERVABILITY.md, Sentry): the
towns' feeds would otherwise tell of it only a day later, when they expire.
Other errors fail the collection and retain the previous snapshot under the
cache's usual aging rules.

Keep the file owned by the cache user with mode `0600`; the client rejects
group/world-readable files. Production was seeded through SSH stdin into the
existing persistent volume. Credentials, account identifiers, verification
codes, APKs and diagnostic captures stay outside Git, generated assets, logs
and Worker configuration. Replacing the file recovers without a restart.

## Map and coverage

`GET /bike/nearby?ridingStatus=0&vehicleType=escooter%2Cebike%2Cbike&areaLimit=1`
takes `Authorization: Bearer <token>`, `AppVersion: 5.2.0`, `X-Vivi-Latitude` and
`X-Vivi-Longitude`. `vehicleType` is a comma-separated list: `escooter`, `ebike`
and `bike` ask for scooters, e-bikes and pedal bikes (see [Bikes](#bikes)).
Until 30 November 2026 the cache asked for `escooter` alone. Successful envelopes use code `1000` and
`data.showNearbyBikes: true`. The array is `data.nearbyBikes`. Without
`ridingStatus` the map answers HTTP 403 with code `10001`, and with
`ridingStatus=1` it lists no scooter.

The endpoint returns at most **30 nearest scooters**, none farther than
**2 km**. Changing `areaLimit` from 1 through 100 to 1000 left those scooters
unchanged: that parameter controls the lists of areas and parking places
([below](#areas-and-parking-places)). On 5 November
2026 a scooter 1,990 m from the point asked was listed and at 2,010 m it was
not. A point with no scooter within 2 km gets code `1000`,
`showNearbyBikes: false` and an empty `nearbyBikes`, as a point far outside
the city does.

**A reply short of 30 does not mean there are no more scooters within 2 km.**
RideMovi takes the 30 nearest scooters, then leaves out those a rider cannot
rent. On 22 November 2026, between 16:40 and 16:55 CET, the cache's session
asked five points in each of eight towns, each town's centre and 1.2 km north,
east, south and west of it. 34 of the 40 replies listed 19 to 29 scooters,
and 33 of those left out scooters that other replies showed within 2 km of
its point; the other, Piacenza's northern one, ended 1,935 m away. Lecce's northern reply listed 19, ending 527 m away, and
left out 52; Bergen's eastern one listed 26, ending 342 m away, and left out
84; Dresden's eastern one listed 28, ending 610 m away, and left out 91. No
reply left out a scooter nearer than its own last one. So a reply vouches for
every scooter nearer than its last one, and for the whole 2 km only when it
lists none, or five or fewer (`RIDEMOVI_SHORT`): for a reply that short to be
cut, 25 of the 30 nearest would have to be scooters a rider cannot rent. Both
keep a 1% plus 5 m margin (1,975 m at most).

Each vehicle says whether it is `reserved`. That was false for all until the evening of
26 December 2026, when the cache's count of filled fields first met a true one; it is
rare. The map leaves such a vehicle out, as one that a GBFS feed says is reserved, and
it still counts towards how far the reply reaches.

From 5 to 22 November 2026 any reply of fewer than 30 vouched for the whole
2 km. That day's audit on a 3 km grid over Dresden found every short reply
ending between 1,915 and 1,997 m, which no longer held on 22 November.
Replayed on Dresden's 641 scooters of 22 November, with one scooter in 21 more
left out, a sweep from no earlier positions missed 189 of them under the old
rule. A sweep planned from where the scooters stood, as the cache's are,
missed none, but could miss a scooter left where none stood before. Under the
new rule no replay missed any, in 54 to 90 requests.

Until 5 November the collector read every reply as vouching only up to its
last scooter and failed on an empty one. From about 09:30 UTC that day
Dresden's eastern edge (51.031, 13.843) had no scooter within 2 km, every
sweep failed there, and the feed expired at 11:45 (SCOOTRADAR-CACHE-69).

A hidden reply that still lists scooters, a visible empty one, a malformed
or unsorted reply fails the sweep, and so does a sweep that finds
no scooter at all, so a map hidden everywhere cannot publish an empty town.
A pile, scooters within a few metres of each other with nothing else listed,
vouches for nothing: the sweep asks closer in and then keeps the scooters it
saw there, as Bird's and BinBin's do. More would take 30 scooters, rentable or
not, within those metres. Until 22 November a pile failed the sweep.

Each town's outline is the scooter area RideMovi's app draws, returned
anonymously by
`GET /bike/operationArea/getNearestOperationArea?vehicleType=escooter`
with the same location headers. Its `inArea` is the area the point is in, and
otherwise `nearestArea` is the nearest. A point in some towns gets neither,
as in Milano, Bologna, Oslo or Wien, though Piacenza's area is 60 km from
Milano: the lookup alone does not list every area. `data/ridemovi-areas.json`
keeps each area's outer rings in lat/lon order, rounded to seven decimal
places; the holes some areas cut out (17 in Bergen's) are not kept, so a
scooter standing in one is still shown. The collector reuses `nearestSweep` to
cover the rings, starting from 2.5 km cells, whose middles reach their corners
within a reply's 1,975 m; all returned scooters contribute to coverage checks
before positions outside the outline are discarded.

Dresden's outline is `Dresden_OPS`, area `1286`, city `86`. Its cold audit on
1 November took **68 requests, 81 seconds**, and found **682 scooters inside
the operating polygon**, with no unresolved cells. Across overlapping views,
599 scooters were observed repeatedly at identical positions; none was missing
inside another reply's certified radius. The production collector then
completed a separate cold sweep from the Netcup container: 683 scooters, all
with battery and range, in 68 requests and 81 seconds. These counts describe
the audits, not future fleet availability.

Only the verified types are accepted: the scooters `SN1` (Ninebot) and `SO1`
(Okai), the e-bike `E1` and the pedal bike `25` ([Bikes](#bikes)). On 22
November 2026, asked for scooters alone, every town's replies held only the
first two. Since 30 November 2026 a vehicle of any other type is left off the
map, counted by type in `scootradar_ridemovi_unknown_vehicles_total` and sent to
Sentry at most once an hour for each type ("RideMovi lists a vehicle of an
unknown type"); until then it failed the town's whole sweep. It still counts
towards what its reply vouches for, since RideMovi listed it among the nearest.
Look its type up and add it once known. Every vehicle must have a type, a city, a unique positive id and
valid coordinates, and an ascending distance consistent with its position. Battery is `bikePowerBatteryStatus.soc` in
percent; range is `estimatedTravelDistanceInKM`, converted to metres.
Unavailable or implausible battery/range stays unknown. QR numbers, lock ids,
battery hardware identifiers and account data are not published.

## Areas and parking places

Beside the vehicles, a reply lists what surrounds its point: `nearbyNoRidingAreas`,
`nearbyNoParkingAreas`, `nearbyLowSpeedAreas` and `nearbyParking`. The first three
follow `areaLimit`. With 1000 or more, a reply holds every area whose middle is within
10 km, in no reliable order: 985 around Köln's centre on 24 December 2026, in
1.07 MB. `nearbyParking` holds the 30 nearest places at most, whatever the limit.

Since 24 December 2026 the cache reads them once a day for each town, in the
replies its sweep asks for anyway (`server/ridemoviRules.ts`): a point more than
5 km from the ones before it asks with `areaLimit=2000`, the others with 30, and
the day's other sweeps with 1 as before. It keeps them beside the snapshot, in
`ridemovi-rules.json`, through a deploy, for at most three days. A sweep resumed
after a deploy reads none, and one with a reply whose lists are missing leaves
the last ones, with an event in Sentry (`ridemovi_rules_unread`), as does one with
a list as long as its limit, which may be cut. After a sweep that failed or left
the lists incomplete, the town's sweeps ask for the vehicles alone for six hours.

- **Areas:** each has a `fence`, a polygon of [lng, lat] points with its holes,
  and a `vehicleType`. Those for `ALL` or for scooters are drawn in the
  [ride and parking zones](../DATA_SOURCES.md#ride-and-parking-zones): the
  no-riding ones as no riding, the no-parking ones as no parking. Ten of Lecce's
  are for `ebike` alone and left out, as is one switched off (`disabled`).
  They were compared with the places they lie on, on 24 December 2026: Lecce's
  no-riding areas are its cemetery, hospital, park and castle, its no-parking
  ones the old town and the university; Köln's no-parking areas its Altstadt,
  the Rhine's banks and its parks; Wuppertal's its parks and rail trail;
  Thessaloniki's the whole municipality, where a ride ends at a parking place.
- **Slow areas** are left out: Piacenza lists two and Parma one, each with an empty
  `speed`, and empty `startTime` and `endTime`.
- **Parking places** (id, name, position) are shown as the other operators' are,
  from zoom 16. One in a no-parking area is where a ride must end there. On 24
  December 2026, 70 of the 90 scooters around Thessaloniki's centre stood within
  30 m of one, 48 of 49 in Alghero and 46 of 46 in Imperia. A place a sweep does
  not list goes only if a reply reached there, as each lists 30 at most, or
  if none has listed it for two weeks.
- **Checked against the vehicles** of all ten towns, on 25 December 2026: those more
  than 15 m inside a no-parking area stand at its places. Within 25 m of one are
  73 of 83 in Wuppertal's two large areas, 118 of 146 in Thessaloniki, 62 of 66 in
  Lecce's and 8 of 9 in Piacenza's. Parma's large area has 33 holes instead: of the
  58 within its outline, 30 stand in a hole and 13 within 25 m of one. Köln's and
  Bergen's replies list no place, though a ride may end at some: of the 193 in
  Köln's centre, an area of 34 km², 168 stand within 25 m of a place that Voi or
  Dott lists, and in Bergen 15 stand in small groups with Ryde's in the area north
  of the centre. The map shows those two areas without places, as RideMovi gives them.

On 24 December 2026, around each town's centre:

| Town | No riding | No parking | Parking places |
| --- | ---: | ---: | --- |
| Köln | 0 | 985 | none |
| Wuppertal | 0 | 391 | 30 or more |
| Piacenza | 0 | 26 | 30 or more |
| Parma | 1 | 25 | 30 or more |
| Lecce | 12 | 13 | 30 or more |
| Alghero | 0 | 13 | 30 or more |
| Vicenza | 0 | 5 | 10 |
| Bergen | 0 | 3 | none |
| Thessaloniki | 0 | 2 | 30 or more |
| Imperia | 1 | 0 | 30 or more |

The other nine towns list none.

## Bikes

Since 30 November 2026 the map is asked for RideMovi's e-bikes and pedal bikes
in the same request as its scooters, for the [bikes beta](bikes-beta.md). That
night, from the Mac with the cache's session, at Parma's centre:

| `vehicleType` | Reply |
| --- | --- |
| `escooter,ebike` | 28: 17 `SO1` scooters, 11 `E1` e-bikes, the last 480 m away |
| `escooter,ebike,bike` | 28: 13 `SO1`, 9 `E1`, 6 of type `25`, the last 365 m away |

So the parameter takes a list, and `bike` adds the pedal bikes, type `25`. No
row had a station: RideMovi's bikes are free-floating. An `E1` e-bike gives its
own battery (`bikePowerBatteryStatus.soc`) and an
`estimatedTravelDistanceInKM`, 46 km at 92%; the cache keeps both, as a
scooter's, so the e-bike shows its own range, never one estimated from a
scooter's. A pedal bike's `bikePowerBatteryStatus` is its lock's and its range
0, so it shows neither (`vehicle_type` `"bike"`, "Pedal bike" in the apps). No
row gave a price, scooters' included. The cache keeps the bikes inside the
town's scooter outline, as its scooters; a bike outside it, in a bike area of
RideMovi's own, is not shown.

The 30 places of a reply are shared: a reply vouches only up to its last
vehicle, scooter or bike, so in a town with bikes a sweep takes more requests,
in proportion: at Parma's centre the reply of 28 ended 480 m away with the
e-bikes, and 365 m with the pedal bikes too. A town without bikes is asked as many
times as before. Sweeps are planned from where the scooters and bikes stood,
and each `ridemovi_sweep` line counts its `scooters` and `bikes` apart. The
cache counts each town's bikes in `scootradar_feed_bikes`;
`scootradar_feed_vehicles` stays its scooters.

## Towns

Each town is one feed, `ridemovi_<country>_<town>`, whose outline is the
area RideMovi's lookup returned at the town's centre on 22 November 2026
(Dresden's on 1 November; Thessaloniki's, Volos's and Playa de las
Américas's on 23 November), and whose bounds are that outline's. The last
column is the reply at the centre that day, from about 16:45 CET (on 23
November the Greek towns' at 01:08 CET and Playa de las Américas's at 01:15),
and the type of its scooters: each listed a single type, and none an
e-bike. Dresden's type was not recorded.

| Town | Area | City | Area's name | Outline | Centre's reply |
| --- | ---: | ---: | --- | ---: | --- |
| Dresden | 1286 | 86 | `Dresden_OPS` | 97 km² | 30 |
| Aachen | 1191 | 65 | `20250512_Ops Area_00` | 40 km², 5 parts | 29 SN1 |
| Bochum | 1563 | 99 | `Update 29.10.26` | 74 km² | 30 SN1 |
| Bonn | 1585 | 89 | `Launch area 1` | 82 km² | 30 SN1 |
| Dortmund | 1406 | 90 | `Operation area` | 121 km² | 29 SN1 |
| Essen | 1532 | 71 | `Ops` | 100 km² | 28 SN1 |
| Köln | 1533 | 83 | `Ops_Area_20250915` | 266 km² | 30 SN1 |
| München | 1534 | 98 | `Munich_Ops` | 308 km² | 28 SN1 |
| Wuppertal | 1451 | 91 | `Wuppertal_OPS_00` | 60 km² | 27 SN1 |
| Bergen | 1552 | 92 | `Operation area` | 114 km², 17 holes | 29 SN1 |
| Parma | 1187 | 73 | `PR_4_DEF` | 30 km², 2 parts | 29 SO1 |
| Piacenza | 1539 | 44 | `Piacenza_28_01` | 21 km², 5 holes | 20 SO1 |
| Vicenza | 1181 | 25 | `Magna gatti 4.0` | 12 km², 81 parts | 25 SN1 |
| Lecce | 1499 | 97 | `OA_LE_High_Season` | 54 km² | 24 SO1 |
| Alghero | 1586 | 85 | `Ao Alghero 2.1` | 5 km² | 26 SN1 |
| Imperia | 1414 | 93 | `Operation area` | 9 km² | 27 SO1, at 17:24 |
| Thessaloniki | 1215 | 37 | `OPERATION AREA - THESSALONIKI` | 46 km², 2 parts | 25 SN1 |
| Volos | 1441 | 95 | `Operation area` | 13 km², 2 parts | 28 SN1 |
| Playa de las Américas | 1019 | 54 | `Tenerife - Playa americas` | 15 km², 2 holes | 30 SO1 |

Sizes are of the outer rings, holes included. Vicenza's area is 81 separate
parts; a scooter between them is read but not shown.

Bochum's and Dortmund's outlines share about 0.1 km² where they touch; a
scooter there is in both feeds and counts once, as every scooter does that
two feeds list. A reply near a border lists the nearest scooters of every
town, not only the one asked about: on 22 November one on the edge between
Dortmund's area and Bochum's listed 18 of Dortmund's and 10 of Bochum's, and
one between Essen's and Bochum's 6 and 8. So the collector checks that each
scooter has a city, not which: all of a reply's scooters count towards what it
vouches for, and a town shows those inside its outline.

Brindisi's area (`Brindisi`, area 1270, city 82) held no scooter on 22
November 2026: its centre's reply was empty, and a sweep that finds none
fails, so the town is left out. So is Lanzarote's (`Lanzarote`, area 816,
city 56): 17 km² at Playa Blanca and Puerto del Carmen, and three specks on
Fuerteventura. On 23 November the map listed no scooter at either town nor at
any of the specks.

RideMovi's areas were found by asking the lookup at 958 points 15 to 70 km
apart over Germany, Italy and southern Norway on 22 November. It returned
Brindisi's and the areas of the first sixteen towns, Imperia's first from a
point at sea west of Corsica. From 00:09 to 01:00 CET on 23 November it was
asked again at 3,909 points: about 5 km apart over North Rhine-Westphalia,
10 km over northern Italy and around München, and a degree apart over Europe
from 35° to 70° N and from 10° W to 30° E. That found no other area in
Germany, Italy or Norway, and three elsewhere: Thessaloniki's, Volos's and
Lanzarote's. The grid's southern edge, 35° N, left out the Canaries: Lanzarote's
area was found only as the nearest to a point in the Atlantic west of
Morocco, and Tenerife's, at Playa de las Américas, from RideMovi's list of
towns below. An area that is never the nearest to any of those points, such
as a small one beside a larger one, could still be missing.

The lookup answered HTTP 500, three times each, at 50 of those points, all
between 35° and 47° N and 6° W and 1° E, from the coasts of Morocco and
Algeria through Andalucía and Valencia to Bordeaux, so it shows no area
there. The map request the cache makes
answered 500 too on 23 November at the centres of Valencia, Málaga, Zaragoza,
Granada, Murcia, Alicante, Córdoba, Pamplona, Logroño, Huesca and Bordeaux,
so a town there couldn't be swept. At Madrid, Sevilla, Bilbao, Valladolid,
Barcelona, Palma, Las Palmas, Santa Cruz de Tenerife and Toulouse it listed
no scooter.

RideMovi's [city page](https://www.ridemovi.com/citta/lista) lists 36 towns
in its data on 23 November 2026, without saying which have scooters: the
towns above (Köln and München as Cologne and Munich, Playa de las Américas as
Tenerife), Brindisi and Lanzarote, and fifteen more: Bologna, Faenza,
Firenze, Genova, Imola, Milano, Pordenone, Reggio Emilia, Torino, Treviso,
Udine and Venice in Italy, Dublin, Barcelona and Torrelavega. At each of the
fifteen the lookup returned no scooter area that day, and the map listed no
scooter at its centre, nor on Venice's Lido.

## Requests

The initial production reader completed two sweeps (68 and 59 requests), then
its map requests returned a 118-byte AWS load-balancer HTML 403 without
Retry-After. At the same time the session still returned scooters from the Mac,
and public operating-area metadata still worked from Netcup. This points to an
edge restriction on the server's map requests; the exact quota is unknown.
Those first sweeps sent a request every 1.2 seconds.

Requests are now held to **twelve a minute** for all towns together (five
seconds apart until 8 November 2026), with a 20-second timeout, 2 MiB body
limit, no redirects and Retry-After backoff. In the 14 days to 22 November
Dresden alone was collected about 220 times, with 2 failures. A generic HTTP 403
holds requests for at least 15 minutes, preserves the token and last snapshot,
and does not request a new login. The new cache waits two minutes so a
deployment does not double the pace. Two idle sweeps run at a time.

A sweep may take **600 requests and 90 minutes**. Under the rule of 22
November a reply vouches for less than before: Dresden's sweep, 53 to 66
requests until then, took 52 and 60 that evening, in four to five minutes,
planned from where its scooters stood. The other towns' first sweeps, from no
earlier positions that evening, took 9 requests (Vicenza's 84 scooters,
Alghero's 94) to 286 (Köln's 2,450, in 49 minutes, most of them beside
München's 1,773 in 237); Bergen's 2,319 took 247, in 27 minutes. Most took
one request for every seven to ten scooters, and Lecce's one for every four
(223 in 51). Thessaloniki's, Playa de las Américas's and Volos's first
sweeps, at night on 23 November, found 980 scooters in 106 requests and 18
minutes, 1,006 in 120 and 20, and 171 in 17 and 3.
Until that evening a sweep could take an hour, which Köln's came within 11
minutes of; one that fails keeps none of its scooters. Idle sweeps run
once a day, between 08:00 and 21:00 in the town (`APP_MAP_IDLE_INTERVAL_MS`);
a map visit keeps the feed watched for two minutes. Sweeps reuse previous
positions to plan fewer requests and report completed parts progressively.
The map gives no position time, so a scooter's is that of the last reply
that listed it, and the sweep's the start of it, as Bird's are: when a sweep
ends, the scooters it read in its last 15 minutes show live and those it
read before stand faded. Until 24 November 2026 every scooter took the
sweep's start, and 27 of the 106 sweeps of the 48 hours before took longer
than the 15 minutes a position is shown (Köln's all 12, up to 49 minutes):
their every scooter stood faded once they ended, and a town watched through
one would have read as expired.

On 24 November 2026, the first whole day of the 19 towns, the cache made 52
sweeps and 4,308 requests from 07:46 to 21:21 CET, with no failure, refusal or
timeout. The big towns' daily sweeps, planned from where their scooters stood,
took a fifth to a third fewer requests than their first: Köln's 196 to 205, in
16 minutes with the pace to itself, München's and Bergen's 191, in 16. The
daily sweeps took some 1,400 requests together, the visitors' the rest. From
about 17:38 one visitor asked for 17 areas within a quarter of an hour: two
towns were swept at once, and the 16 still waiting for the host's slots when
their watch lapsed, all swept that day, were then swept for nobody, one after
another until 19:34: 1,045 requests, and 712 of the 720 the pace allowed from
18:00 to 19:00, which the sweeps people asked for shared (München's took 22
minutes, 16 alone; Bonn's lapsed one 38, 7 alone). Since 25 November a town
whose watch lapses before its sweep starts waits for its daily turn, unless
that has come, as on every rider map paced by its client (`FeedScheduler`'s
lapse).

A deploy stops the sweeps under way, and on 22 November 2026 the cache was
deployed about every 40 minutes, while Köln's, München's and Bergen's first
sweeps took 49, 42 and 27. Since 23 November each sweep is saved after every
reply, with where it stood and the scooters it had found, as
`tmp/ridemovi-sweep.<town>.tmp` beside the snapshot (the host's backup skips
it, as it does Bird's), and removed when it ends, done or failed. The new
cache, once its two minutes are over, goes on with a sweep the deploy stopped,
from its start, if saved within ten minutes, rather than starting it again;
the map shows at once what it had found, each scooter as old as the reply
that listed it (as old as the sweep's start in a checkpoint saved before 24
November, without read times). Its
`ridemovi_sweep` line then says `resumed` and how many requests it had made
before. Bird's sweeps are resumed the same way (`SweepCheckpoints`).

## App link

The provider opens the download link published by
[RideMovi's website](https://www.ridemovi.com/),
`https://ridemovi.app.link/ZduGyMtOD6`, with
[App Store id 1503536800](https://apps.apple.com/gb/app/ridemovi-smart-sharing-service/id1503536800).
No scooter-specific unlock link is constructed.
