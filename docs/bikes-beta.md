# Bikes beside scooters (beta)

From 29 November 2026 the map can show shared bikes and e-bikes beside its scooters. It is a beta: the cache
shows the free-floating bikes of the feeds and app maps it already reads, not every operator's, and every app
starts on scooters, as before, until its reader picks Bikes or Both in the filters. The feasibility study and
the designs this follows: https://claude.ai/artifact/4U9UgPaiGZHrNLb2PFU8Nj (private).

## The API

**Request.** `vehicles` is a comma-separated list of the kinds asked for: `scooter`, `bike`, or both.
`vehicles=bike` asks for bikes alone, `vehicles=scooter,bike` for both. A request that names none is given
scooters alone, exactly as before: every app built before bikes asks that way, and the apps send nothing for
Scooters, so that their requests, and the answers the Worker and Cloudflare keep, stay the same. An unknown kind
is refused (400, "Unknown vehicle type").

**Answer** (`data/scooter-api.schema.json`):

- `Vehicle.vehicle_type`: `"ebike"` (a bike with a motor) or `"bike"` (pedalled); absent for a scooter. A plain
  string, not an enum: an app shows a value it does not know as a bike.
- `ScooterCluster.bikes`: of `count`, the bikes; absent for none. The city totals' groups have it too.
- `ScooterCluster.bikeProviders` (since 5 December 2026, Desk [552]): of the group's `providers`, each app's bikes;
  absent where the group holds none. An app's scooters in the group are `providers[app] - (bikeProviders[app] ?? 0)`,
  so that the filters can hide one app's bikes and keep its scooters (PubliBike's, Lime's, Voi's) at every zoom. The
  city totals and the groups the map makes of them (`groupCityTotals`) add them up, and their `bikes` with them.
- `bikeProviders`: of `providers`, each app's bikes; absent where the answer has none. An app's scooters are
  `providers[app] - (bikeProviders[app] ?? 0)`.
- `meta.totalVehicles` counts both kinds, as `providers` does.

**Rules.**

- The range minimum (`minRange`) and the older apps' `minBattery` judge scooters alone: a bike rides with a flat
  battery, and a pedal bike has none. Every bike asked for is given, whatever the minimum.
- `batteryRanges` are the scooters' only: a bike's range is never estimated from its app's scooter battery
  figure. A bike has a `range_m` only where its feed reports one, and a battery only where it reports one.
- A bike is priced only where its own feed prices it (a GBFS plan of its own type, or the one of the feed's plans
  that can only be its kind's, as Beryl's, `unlinkedPlans`; an app map's price for it) or where a listed price is for
  its kind (`vehicle_type` in `data/listed-prices.json`: Beryl's weekend prices in Brighton): never with the scooters'
  listed price or plan.
- Night bans (`data/rental-curfews.json`) are a scooter rule: the apps say nothing of them to a reader asking for
  bikes alone. A seasonal pause is told of what is chosen: where every bike share of the town is closed for the winter
  and no other app rents bikes there, the dock says "Off season in Vilnius: bikes are back in April" with bikes alone,
  and with Both in a town of bikes alone, as Kladno (`seasonAt` in `seasonalPauses.ts`, on the website since 23 December
  2026; the apps from the release after 1.5.16, from the catalog's `bikeSeasons`, docs/live-catalog.md). The greyed ☃️
  chip of a provider on a break (`meta.onBreak`) stays the scooters'. The cache reads, awaits, counts and names as failed
  the bikes a feed rents on through its scooters' pause, as Lime's in Mississauga (`bikesRunInPause`); a feed of bikes
  alone has its own pause. Zones stay as they are in the answer, the operator's, and so do parking bays, but with
  bikes alone asked for only those of the apps that rent bikes in the town, whatever their feeds list at the moment, or
  that list one ("Bikes alone" below).
- With bikes alone asked for, `meta.availableProviders` names the apps that rent bikes in the view ("Bikes alone").
- A bike docked at a station is counted at its station where the feed's stations are drawn (`bikeStations` in the
  catalogs, "Stations" below), and shown as a free bike at its spot everywhere else; one at a station that is not
  renting is left out.
- The cache counts each feed's bikes in `scootradar_feed_bikes`; `scootradar_feed_vehicles`, which the
  feed-empty alert reads, stays its scooters (docs/OBSERVABILITY.md).

**Where the bikes come from.** GBFS feeds that list bikes beside their scooters (Lime's, Dott's, Voi's, Bolt's,
Bird's, Veo's, Lyft's and others' public feeds), and since 30 November 2026 public feeds of bikes alone in towns of
scooters, `bikesOnly` in the catalogs (Voi's in Brussels, Dott's in København, Lyft's Bay Wheels and Capital
Bikeshare, Veo's in Orlando, Pony's in Marseille), which count in no town's scooters, provider list, health or alert
(src/lib/regionalScooterSystems.ts), and since the evening of that day in towns of bikes alone, on the website only:
Dott's and Voi's in Paris, then 16 more from Voi, Dott, Pony and Veo, from Nantes Métropole to Bend
(docs/bikes-catalog-plan.md, "Built: towns of bikes alone"); and the app maps whose answers already hold them: Bolt, Voi
(and since 1 December 2026 its zone in Dresden, read for its e-bikes alone, `bikesOnly`, in a town of Bolt's and RideMovi's
scooters: docs/voi-app-map.md, "Dresden", and from 13 December 2026 its zone in København, 3,192 e-bikes, the same
way: "Torino and København"),
Bird, Beam, JET (free-floating; Go Jet's since 23 December 2026), Whoosh, Swing, GCOO, Alpaca, Kickgoing, Atom and LUUP (the e-bikes at its ports), and Lime's, whose views ask for
its e-bikes beside its scooters in the same call since 30 November 2026, inside its scooter zones, since the evening of that
day only for a group someone views with Bikes or Both, for three minutes after; and since the same day in Dresden, a region
of its e-bikes alone, `bikesOnly` too, always swept for them, in a town of Bolt's and RideMovi's scooters, and in 13
towns of its e-bikes alone, from Aalborg to Kyoto (Dresden, Sophia Antipolis and Paris-Saclay from Lime's public feeds since
28 December 2026), and its e-bike zones beyond the scooter zones of London, the West Midlands, St. Petersburg, Melbourne, Canberra and Bari, and Cassis by Marseille, on the website only (docs/lime-app-map.md, "E-bikes"), and since the same day Dott's, whose request names its e-bikes (type 2) beside
its scooters (docs/dott-app-map.md, "E-bikes"), and RideMovi's, whose request names its e-bikes and pedal bikes
beside its scooters since then too (docs/ridemovi-app-map.md, "Bikes"); and, since 28 December 2026, CROW's open list of
the Netherlands' shared vehicles, for Lime's, Dott's, Voi's and Bolt's e-bikes there (docs/bikes-catalog-plan.md, "Then:
Lime, Dott, Voi and Bolt in the Netherlands"). Not yet: BinBin's, which names
scooters too and has no bikes to add: on 30 November 2026 its map, asked for its other types, listed none within
15 km of İstanbul's centre (docs/binbin-app-map.md); Ryde's bridge; the docked shares of OV-fiets and Blue-bike, held for the user's answer, and BA
Ecobici's, in Argentina, which has no catalog ("Stations", below); Lime's Swiss and docked regions; and the towns of bikes alone in the live apps (1.5.4), whose coverage catalogs (compiled into them) leave them out until 1.5.5 (docs/bikes-catalog-plan.md). Dott's bikes come from its public feeds
(Brussels, Bristol, Bordeaux, Munich, København) and from its app map in the towns that read it.

**Stations.** Since 1 December 2026 (Desk [535], answer A), the bike apps' own stations: Pony's virtual bays in
its nine French towns, Lime's in Lille, Paris West, Lisbon, Tel Aviv, Washington, Atlanta, Frankfurt and Mississauga,
Beryl's docks in its six English towns (and, from 2 December, in ten more of its schemes, Greater Manchester's and
Belfast's among them: docs/bikes-catalog-plan.md, "Beryl's bike schemes"), Naolib's in Nantes, from 2 December Donkey
Republic's, Swabi's, Mobi's, nextbike's and Call a Bike's (docs/bikes-catalog-plan.md, "Switched on: the held bike
feeds"), and Lime's Paris and Nice, added that day as bike areas
whose 7,095 and 1,028 e-bikes are almost all at its parking spots, counted there as Lime's app does. A feed is flagged
`bikeStations` where at least about a quarter of its bikes, and some twenty, were docked on 1 December. The cache reads
the feed's `station_information` and `station_status` with its vehicles (src/lib/bikeStations.ts): a station it
serves, with a status, named (a virtual one too since 24 December 2026, but for Lime's, which names them "updated" or by
a code, and Pony's, by an id; MEVO's by its address, its names being codes), renting
when `is_renting` and, but for a virtual one, `is_installed`, with its places to return (`docks`, 0 when not
returning, none for a virtual one) and its rental links. A docked bike keeps its place among the vehicles with a
`station_id`, the station's id (`<feed>:<station>`), so the apps of before (1.5.4) draw it as a bike; the answer gains
`stations`, in vehicle mode only (zoom 16 and closer) when bikes are asked for, each with the bikes the answer's own
vehicles count there (`bikes`, `ebikes`), so a provider or battery filter counts them as it shows them. A feed whose
stations fail is logged `bike_stations_failed` and shows its bikes as free ones. The map draws them close in (zoom 18,
where a bike has its app's initial), with Bikes or Both and for the apps shown, and a virtual one, an app's parking
spot, only while the Filters' Parking spots is on (Desk [540], 3 December 2026: off, its bikes are drawn as free
ones, where a dock stays), as signs in the app's colour with the
bikes to rent on a short stem: hollow when empty, grey when closed, a dashed edge for a virtual one, ringed in blue
with its name and walk beside while its card is open (src/components/MapComponent.tsx, createStationIcon). A bike
docked at a station drawn is counted on its sign, not drawn itself, but for the one whose card is open; further out,
docked bikes are dots and join their app's groups as free ones do. The station's card (src/components/StationCard.tsx)
gives the bikes to rent, how many of them are electric, the places to return one (or no dock, for a spot), its app
and Directions, which walks to it as to a bay. The iPhone and Android apps draw them from 1.5.5.

Since the evening of that day, the docked bike shares too, whose station status counts the bikes docked at each station
and whose vehicle status lists none of them (`dockedBikes` in the catalogs, src/lib/dockedBikes.ts): Lyft's first,
Citi Bike in New York and Jersey City (34,600 bikes), Divvy, Capital Bikeshare, Bay Wheels and Biketown
(docs/american-scooter-feeds.md). Each bike counted is a vehicle at its station, with the station's links and no
charge, numbered by kind (`station:<id>:bike:<n>`, `station:<id>:ebike:<n>`; a share's docked scooters keep
`station:<id>:<n>`), so that the sign, the groups, the totals and the filters count it as any bike docked there. The
counts are by the feed's types (`vehicle_types_available`), or for a share with neither types nor a vehicle feed, as
Vélib', by its two kinds (`num_bikes_available_types`), else its e-bikes among its bikes. Vélib's station ids are
numbers and its time is `lastUpdatedOther`: both are read. Its stations are such a share's data, so a feed whose
stations fail, or whose station status is out of date, fails. A dock that says it is not installed is not drawn, in
any feed: Citi Bike lists 41, last heard from in 1970. Such a share's stations say so (`docked_share`), and their
signs are drawn from zoom 16, two levels before the close-up, with their bikes counted on them: drawn at zoom 16 and
17, Citi Bike's 811 bikes about Times Square were discs of dots fanned out from their docks (up to 82 at Broadway & W
48 St). A parking spot, as Lime's, keeps zoom 18. The website from 1 December 2026, the apps from 1.5.5 (the
iPhone's ScooterMapLook.dockedShareMetresPerPoint, four times the close-up's, about zoom 15.7 in Zürich, and
Android's the same); the apps of before draw a docked share's bikes as dots from zoom 16 and its signs close up.
A docked share whose feed lists its bikes one by one with their station (`bikeStations` with `stationedBikesOnly`:
levélo, Vélivert, Vilvolt, Vélonecy, Vélo Tanlib and HSL's in Helsinki) says so too since 23 December 2026: until then
its signs came only close in, as a parking spot's. A station in `testStations` (a test dock, a workshop, a station
listed twice) is left out with its bikes. `docksHoldBikes` is for a feed whose free docks are all its docks (Vélo Tanlib's, Blue-bike's), and
`motorisedBikes` for one whose types call its e-bikes pedal bikes.
Since 2 December 2026, once both apps' 1.5.5 were live, the other docked systems that release knows, Vélib' first
(docs/bikes-catalog-plan.md, "Switched on: the held bike feeds").
A share with no GBFS feed is read as one: Santander Cycles in London from TfL's BikePoint API (`tflBikePoint`,
src/lib/tflBikePoint.ts), each Place a station, in one request a collection, on the map with Vélib's; and, on the map
from 2 December 2026, PubliBike's bikes and e-bikes across Switzerland from its app's station list (`velospotStations`,
src/lib/velospotStations.ts), each station virtual and unnamed, in the one request its e-scooters' feed makes
(docs/bikes-catalog-plan.md, "PubliBike's station bikes").
The weekly catalog check (scripts/check-french-feeds.mjs) reads a docked share the same way since 8 December 2026: the
bikes at its stations installed and renting, at its station status's time. Until then it asked each for a vehicle
status, called all of them failed, and ended without a report on 7 December when JCDecaux's host closed a connection.

**Lime's bikes on demand.** A Lime group nobody views with bikes is swept for its scooters alone, as before bikes, and
its record says so (`kinds` on the feed's snapshot). A request that asks for bikes (`vehicles=bike` or
`scooter,bike`) has the groups it watches swept for their e-bikes too for a minute and a half (`LimeBikeViews`, renewed by
each such request), and any of them last swept without them at once, whenever its last sweep was. Until that sweep
ends, the group's scooters show as usual, the e-bikes its sweep has found so far show beside them, the e-bikes of its
last sweep with them (`keptBikes`, up to three days old) stand faded where they were seen with Lime said to be
updating, and the answer says it is refreshing, so the map says "Finding bikes…" rather than "No bikes here right
now" (the apps from release 1.5.5, docs/bikes-catalog-plan.md). A group never swept for bikes since the cache started has none to stand faded: its first view of
bikes shows them as its sweep finds them. The city totals count Lime's e-bikes only where its last sweep asked for
them. `scootradar_lime_account_bike_requests_total` counts the calls that asked for e-bikes.

**Cargo bikes.** Since 17 December 2026, at a rider's request for nextbike's, a cargo bike says it is one:
`Vehicle.cargo` is true for a bike whose GBFS type has `form_factor` `cargo_bicycle` (src/lib/scooterFeeds.ts,
toVehicle), and for Bolt's `cargo_ebike_<category>` (server/boltApp.ts). Its `vehicle_type` stays "ebike" or "bike",
so the apps of before show it as the e-bike or bike it is. A station counts them among its bikes (`BikeStation.cargo`,
electric or not; absent for none). On 17 December 2026 nextbike typed cargo bikes in 28 of the 118 systems in the
catalogs (Norderstedt, Dresden, Nürnberg, Usedom, Wrocław, Konstanz's Konrad, Marburg's and Friedrichsdorf's e-Cargo
and e-Dolly stations among them); its other types, as its children's bikes, its trailers (Radanhänger, `other`) and
its hand bikes, are not cargo bikes, and an `other` type stays off the map as before. PubliBike's ten cargo e-bikes
(type 4 of its station list, src/lib/velospotStations.ts) since 24 December 2026. Not yet: the docked shares
counted by kind without types, and the app maps that name no cargo type, or leave it out (Voi's `cargo_bike`).

## The apps

The same on the web, the iPhone and Android:

1. **A setting, Scooters (the default), Bikes or Both,** kept like the others. Sent as `vehicles=bike` or
   `vehicles=scooter,bike`; nothing for Scooters. On the web it is also in the page's address, `vehicles=bike`
   or `vehicles=scooter,bike`, as `minRange` is. A link to the map with one shows it for that visit without saving
   it, on the web and in the Android app (android/README.md, "Links to the map").
2. **In the Filters sheet, at the top:** the heading "Vehicles" with a small "Beta" tag beside it, and a
   segmented control Scooters | Bikes | Both. With Bikes or Both chosen, one quiet line under it: "Bikes are
   new: not every app's bikes are on the map yet." With Bikes alone, the range slider is hidden (it applies to
   nothing) and no `minRange` is sent; with Both, a line under the slider says "The range applies to scooters
   only." Reset puts it back to Scooters. A choice other than Scooters counts as an active filter.
3. **Markers:** a scooter's stays as it is, round. A bike's is a rounded square, in the same provider colour
   with the same initial, at every size the app draws, the far-zoom dots included: as wide as a scooter's disc, its
   corners rounded by 0.28 of its side, on the website and in both apps. Groups (clusters) stay as
   they are.
4. **The card:** beside the app's name, "E-bike" or "Bike". A pedal bike (`vehicle_type` "bike") shows "Pedal
   bike" where the battery would be. An e-bike without a battery figure (Swing's, some of Bird's and GCOO's) shows
   none, never "Pedal bike": the label follows `vehicle_type`, not the missing battery. Its range only where the vehicle reports one, never estimated from `batteryRanges`.
   Its price only where it has one.
5. **Words:** in Bikes, "bike"/"bikes"; in Both, "vehicle"/"vehicles": the map's total ("12 bikes on this
   map"), the nearest line ("to the nearest bike"), the Filters button ("Show 12 vehicles"), the empty and
   filtered states, and the accessibility labels. Scooters keeps every word it has today.
6. **Notices:** the night-ban and off-season notices are not shown with Bikes alone.
7. **The range filter on the device** (where an app filters too) passes every bike, as the cache does.
8. **Where there are bikes** (the apps from release 1.5.5, as the website): with Bikes or Both, the providers of
   the feeds of bikes alone operate where their areas are, and a point there is covered. The search finds the towns
   of bikes alone whatever is chosen, and with Scooters chosen in one the dock says "No scooters here, but bikes",
   with Show bikes, rather than the closest cities (docs/bikes-catalog-plan.md).
9. **Providers by type** (Desk [552], design A, chosen on 5 December 2026; the website from that day, the apps from
   the release after 1.5.6): a provider's scooters and its bikes are ticked apart, so that PubliBike's bikes can be
   hidden and its scooters kept. With Scooters chosen, the Filters sheet lists the scooters' ticks as before; with
   Bikes, the bikes'; with Both, "Providers" holds two groups under small headings, Scooters and Bikes, each with its
   own ticks and counts, and an app with both types (PubliBike, Lime, Voi) is in each. The Bikes group lists the apps
   with bikes in view and the feeds of bikes alone there; a group with no provider is left out, heading and all. The
   two lists are kept apart on the device (the providers whose bikes are off: on the website under
   `scooters-bike-providers-off`, in the iPhone and Android apps under `disabled-bike-providers`, beside the scooters'
   `disabled-providers`); a device that kept one list before starts with its providers off for bikes too, and the
   apps save the bikes' list from the first change of either. The dock's All chip is selected only while every
   provider in view is on for both types.
   One provider alone stays alone when the map adds another, its bikes as its scooters (the website since January 2027,
   the apps from the version after 1.5.20): the one on is kept beside each list, for bikes under
   `scooters-bike-provider-only` on the website and `only-bike-provider` in the apps. Before that the bikes of each
   provider added came on beside the one chosen, and a tap on its chip then left the new ones alone, often an empty map.
   A bikes' list kept then is read once for the choice it was made with (`providersOffByKind` in
   src/lib/providerFilterStorage.ts, `providersChosen` in the iPhone app).
   Zones and parking bays follow the chosen type's ticks. With Both they follow the ticks of the types an app has in
   the town, by what it rents there rather than by the count of the minute: Bolt, which rents no bikes in Zürich, is
   off there once its scooters are, and one that rents both is on with either. With Bikes alone the bays are only
   those of the apps that rent bikes in the town ("Bikes alone" below); bike stations follow the bikes'.
   The chips on the map and the desktop legend show as on by the same rule, and act on the chosen type's ticks, or on
   both with Both. The groups'
   counts come from `ScooterCluster.bikeProviders` (The API).
10. **Cargo bikes** (the website from 17 December 2026, the apps from the release after 1.5.12): a cargo bike's card
    says "Cargo e-bike" or "Cargo bike" beside the app's name, in place of "E-bike" or "Bike", and its marker's name
    says so too ("nextbike cargo bike"); its battery, range and "Pedal bike" are as any bike's. A station's card counts
    them after the electric ones: "2 cargo bikes among them". Markers look as any bike's, and no filter picks them.
    `vehicle_select`, `station_select` and `rental_open` carry `cargo` (docs/analytics.md, "Feature use").

### Bikes alone

With Bikes alone chosen, the dock, the Filters and the map's parking bays leave out the apps that rent no bikes in the
town (Desk [796], chosen on 22 December 2026): Oslo listed "Oslo Bysykkel 39, Bolt 0, Voi 0, Ryde 0" with Voi's and
Ryde's parking bays all over it, and now lists Oslo Bysykkel alone. An app that rents both stays, with its bays. With
Scooters or Both nothing changes, and the no-riding and slow zones are the same in every case. On the website from that
day, in the iPhone and Android apps from their next releases.

**Which apps rent bikes where** is `data/app-bikes.json`, never what a feed lists at the moment, so that an app whose
bikes are all away for an hour, or whose feed is empty, stays:

- `with`: the feeds of scooters whose app has listed bikes of its own in the town: at least 3 at once, and at least one
  for a hundred of its scooters. Fewer are strays: Ryde's 12 in Oslo beside 4,680 scooters were Bærum's, over the border.
  An app once in `with` stays in it: all of Ryde's 326 in Bærum on 7 December were put away for the winter by the 15th.
- `without`: those with scooters and no bikes in all that time. Only these are left out.
- A feed in neither is not known, and its app is listed: one that listed nothing at all, one added since, and
  BinBin's, whose reader sees no kind.
- `swissWithout`: for each Swiss town, whose feeds are the operators' for the whole country, those of its operators
  without bikes in it.

A Lime market goes by its own id, without the number of its refresh groups. An app with a bike in view, a faded one too,
is listed whatever the file says, and the feeds of bikes alone (`bikesOnly`) always are. Where no app of the town rents
bikes, as in Bergen, the dock says "No bikes here right now", not that ScootRadar has no data there. The website reads
the lists from `src/generated/appBikes.ts` (`appRentsBikes`, src/lib/catalogCoverage.ts), so does the cache for
`meta.availableProviders`. Nor does an answer for bikes alone wait for the feed of an app without bikes, or name it as
failing (`withoutBikes`, src/lib/scooterSnapshots.ts): until 23 December 2026 Bergen said "Finding bikes…" and asked
again every 3 seconds for as long as RideMovi's scooters were being read, 15 to 33 minutes at a time.

The file was made on 22 December 2026 from the most bikes and the most scooters each feed listed in the 16 days that
Prometheus keeps (`scootradar_feed_bikes`, `scootradar_feed_vehicles`), and from three things those can't tell. Lime's
e-bikes are read only where somebody looks for them, so its 107 towns that showed fewer than three were asked for them at
their centre that evening, and those where a part of the answer was missing once more. The Swiss
towns were counted from the cache's own answers. And Go Jet's reader kept scooters alone until 23 December 2026, while its map
listed e-bikes in eleven towns: those are in `with`.

**Bring it up to date** when towns were added, and in spring, when the operators bring bikes back: save Prometheus's
answers to `max_over_time(scootradar_feed_bikes{job="scootradar-cache"}[15d])` and the same of
`scootradar_feed_vehicles`, then

```sh
node scripts/update-app-bikes.mjs bikes.json scooters.json          # what would change
node scripts/update-app-bikes.mjs bikes.json scooters.json --write
npm run generate:providers
```

It never puts a Lime market among those without: ask its map for bikes first, then write it in by hand. A feed gone from
the catalogs leaves the file with the same command; `npm run check:providers` names one left behind.

### The strings both native apps share

The iPhone's `ios/ScootRadar/*.lproj/Localizable.strings` (en, de, es, fr, is, it, nb, nl, pt), which the
Android app reads too (`android/core/build.gradle.kts`), have these keys, the English text as its key:

| Where | Keys |
|---|---|
| Filters | `Vehicles`, `Scooters`, `Bikes`, `Both`, `Beta`, `Bikes are new: not every app’s bikes are on the map yet.`, `The range applies to scooters only.` |
| Filters button | `Show 0 bikes`, `Show 1 bike`, `Show %lld bikes`, `Show 0 vehicles`, `Show 1 vehicle`, `Show %lld vehicles` |
| Map total | `bike nearby`, `bikes nearby`, `vehicle nearby`, `vehicles nearby`, `bike on this map`, `bikes on this map`, `vehicle on this map`, `vehicles on this map` |
| Nearest | `to the nearest bike`, `to the nearest vehicle`, `Nearest bike: %1$@, %2$@ away, %3$lld min on foot. Show details.`, `Nearest bike: %1$@, %2$@ away, %3$lld min on foot`, `Nearest vehicle: %1$@, %2$@ away, %3$lld min on foot. Show details.`, `Nearest vehicle: %1$@, %2$@ away, %3$lld min on foot` |
| Town of bikes alone | `No scooters here, but bikes`, `This town has shared bikes and no scooters.`, `Show bikes` |
| Empty and filtered | `No bikes here right now. Zoom out or move the map.`, `No vehicles here right now. Zoom out or move the map.`, `No bike data here yet`, `No vehicle data here yet`, `No bikes match your filters here`, `No vehicles match your filters here`, `1 bike hidden by your filters`, `%lld bikes hidden by your filters`, `1 vehicle hidden by your filters`, `%lld vehicles hidden by your filters`, `Finding bikes…`, `Finding vehicles…` |
| Card and markers | `E-bike`, `Bike`, `Pedal bike`, `%@ e-bike`, `%@ bike`, `Shows bike details`, `Close bike details`, `Centers this bike on the map` |
| Cargo bikes | `Cargo e-bike`, `Cargo bike`, `%@ cargo e-bike`, `%@ cargo bike`, `cargo bike among them`, `cargo bikes among them` |
| Groups | `%@, %lld vehicles`, `%@, one vehicle`, `Zooms in to show individual vehicles` |

Android's own wording, where it has any, goes in `android/strings/*.strings`.
