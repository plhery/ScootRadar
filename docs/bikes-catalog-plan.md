# Bikes beyond the scooter towns: a plan

Written 30 November 2026, beside the bikes beta (docs/bikes-beta.md). Built so far: public feeds of bikes alone in
towns that already have scooters, marked `bikesOnly` in the catalogs (src/lib/regionalScooterSystems.ts), and, since
the evening of that day, towns with bikes and no scooters on the website: Paris first (Dott's and Voi's e-bikes),
then the other towns of the table below from providers the apps know, and 13 of Lime's regions of e-bikes alone
("Built: towns of bikes alone" below), and on 2 December ten more of Beryl's schemes, Greater Manchester's among them
("Beryl's bike schemes" below), then, with both apps' 1.5.5 live, the bike providers held for that release, in three
pushes ("Switched on: the held bike feeds" below). Then, with both apps' 1.5.8 live, the seven brands held
for that release, on 8 December ("Held for the release after 1.5.7" and "Then: the seven brands of 1.5.8" below). Not
built: Lime's e-bikes past its scooter towns' boxes. This page is the design for them, with the
counts a survey of public feeds gave that day (GBFS only, at most one request a second per host, no rider app).

## What a bikes-only feed does today

Six feeds, about 5,600 bikes on 30 November 2026: Voi Brussels 2,002, Dott København 1,563, Lyft Bay Wheels (San
Francisco) 823, Lyft Capital Bikeshare (Washington, Arlington, Alexandria, Fairfax, Montgomery County, College
Park) 795, Veo Orlando 376 and Pony Marseille 37. Each is collected by the cache for its bikes outside a dock and
none of its scooters. It stays out of every scooter list: towns, coverage, provider switches, health and down
notices, parking, zones, curfews and pauses, the apps' compiled catalogs, and `scootradar_feed_vehicles` (so the
feed-empty alert never fires on it). `bikesOnlyProblem` (scripts/country-catalog.mjs) requires each of its areas to
be a scooter town, within that town's bounds. A request for bikes reads it, and names it in `failedSources` when it
fails. The apps need no release for these: the towns, boxes and providers are already theirs.

## Towns with bikes alone (providers the apps know)

Free-floating bikes in public feeds, in towns no catalog has (Lime's from its rider map, in the Lime session's list):

| Town | Provider | Bikes | Note |
| --- | --- | ---: | --- |
| Paris | Dott | 5,191 | |
| Paris | Voi (zone 352) | 5,112 | |
| Paris | Lime | 357 | plus 7,095 docked at its stations |
| Nantes | Voi (zone 421) | 1,683 | our Nantes is only the Chantrerie and Saint-Herblain boxes |
| Region Hovedstaden | Dott | 1,334 | around København |
| Dresden | Lime | 1,230 | an e-bike-only region of Lime's rider map in a scooter town of other operators: on the map since 30 November 2026, `bikesOnly` (docs/lime-app-map.md, "E-bikes"), from its public feed since 28 December ("Then: Lime's Dresden, Sophia Antipolis and Paris-Saclay from its public feeds") |
| Urbana–Champaign | Veo (iuc) | 1,093 | |
| College Station | Veo (tam) | 892 | |
| Dresden | Voi (zone 384) | 689 | an e-bike-only zone of Voi's rider map in a scooter town of other operators: on the map since 1 December 2026, `bikesOnly` (docs/voi-app-map.md, "Dresden") |
| Ghent | Dott | 652 | |
| Colchester | Dott | 552 | |
| Tuscaloosa | Veo (ala) | 388 | |
| Corvallis | Veo (osu) | 307 | |
| Bend | Veo (bnd) | 209 | |
| Nice | Pony | 137 | Lime's Nice: 35 free, 1,028 docked |
| Mons | Dott | 124 | |
| V'Lônes (Lons-le-Saunier) | Voi (406) | 100 | |
| Roskilde | Dott | 91 | |
| Greater Manchester | Beryl | 64 | mostly docked elsewhere: a bike area of Salford with its stations since 2 December 2026 ("Beryl's bike schemes", below) |
| Brunel University | Dott | 56 | |
| Basque Country | Pony | 38 | |
| Limoges | Pony | 23 | |

Lime's e-bike-only zones beyond its scooter zones (Birmingham and Coventry, London, St. Petersburg, Melbourne and
others, 360 cells in October, read since the night of 30 November 2026, below) and its 26 regions with e-bikes and no scooter zone (Utrecht, Lausanne, Genoa, Rotterdam, Kyoto,
Oslo, Paris and others, 1,794 cells) are in docs/lime-app-map.md, "E-bikes": they come from its rider map, so they
would be towns of the catalogs read by the Lime session, not `bikesOnly` public feeds. Dott Bourgoin-Jallieu (177
scooters, 42 e-bikes) is a scooter gap, not a bike town; it is in the catalog again since 8 December 2026.

### Built: towns of bikes alone

Paris, from the evening of 30 November 2026: `dott_fr_paris` (4,632 e-bikes that evening) and `voi_fr_352` (4,418),
`bikesOnly` in data/french-scooter-feeds.json, whose areas name a town no scooter system has. Then, the same evening,
the rest of the table, with the free e-bikes each feed listed then:

- **France:** Voi's Nantes as Nantes Métropole (1,647; `voi_fr_421`), since our Nantes is a scooter town of two
  small boxes, Chantrerie's and Saint-Herblain's, and a bike area must fit its town's box; Voi's V'Lônes as
  Saint-Genis-Laval (97; `voi_fr_406`), whose middle is south of Lyon's box; Pony's Nice (152), Pays Basque (34, around
  Bayonne and Biarritz) and Limoges (27), whose other bikes are at its stations.
- **Denmark:** Dott's Region Hovedstaden (1,269; `dott_dk_region_h`), around København and north of its box, and
  Roskilde (85).
- **Belgium:** Dott's Gent (651) and Mons (126).
- **Britain:** Dott's Colchester (553), and Brunel University as Uxbridge (54), whose middle is west of London's box.
- **United States:** Veo's Urbana-Champaign (1,086), College Station (945), Tuscaloosa (367), Corvallis (311) and
  Bend (209).

Then Lime's regions of e-bikes alone, from its rider map through the Lime session, as Dresden's (docs/lime-app-map.md,
"E-bikes"): Aalborg, Barcelona, Burnaby, Sophia Antipolis, Castlebar, Estérel Côte d'Azur, Genova, Hobart, Kyoto,
Napoli, Paris-Saclay, Santa Margherita Ligure and Vallée Sud Grand Paris, whose boxes are their service zones'. Dresden,
Sophia Antipolis and Paris-Saclay are read from Lime's public feeds since 28 December 2026 (below).

Not added: Beryl's Greater Manchester, 62 free bikes beside about 1,040 at its stations, whose middle is on the edge
of Salford's box, until 2 December, when it came as a bike area of Salford with its stations ("Beryl's bike schemes",
below); Lime's Paris and Nice, mostly docked, until 1 December, when they came with stations (docs/bikes-beta.md, "Stations"); its Dutch regions, until 28 December, when they came from CROW's list ("Then: Lime, Dott,
Voi and Bolt in the Netherlands"), and Lausanne; Getafe, Geelong and Oslo, empty. Cassis, a Lime region of its own past Marseille's box, is a bike area of Marseille's (below). Each town's box is its bikes' spread that evening, the farthest hundredth on each side left out where it
lay far off (College Station and Tuscaloosa had a bike in another state), plus about 500 m. How it works:

- **Catalog.** `bikesOnlyProblem` accepts an area in a town of the scooters, within its bounds, as before, or in a
  town no scooter system names: a bike town, no wider than a town may be, whose middle is in no scooter town of its
  country (else it is most likely one of them under another name). `REGIONAL_BIKE_CITIES` merges them. They are in
  none of the generated lists `COVERED_CITIES`, the start city and the landing pages; the apps' catalogs carry them
  apart from 1.5.5 (`bikeCities`, below).
- **Answers.** `BIKE_COVERAGE` (src/lib/feedCoverage.ts): a request asking for bikes there is not `outsideCoverage`.
  `providersForViewport` and `isPointCovered` take the kinds asked for, scooters alone by default, as the apps ask.
- **Totals.** The city totals count a bike town's bikes, and never a scooter: a scooter counts only among the scooter
  towns, so none near Houilles, whose box Voi's Paris reaches, counts in Paris. A failing feed of bikes alone is
  named apart (`bikeFailedSources`), at overview zoom too, only to a request for bikes.
- **Website.** The address search sends `bikes: true`: the bike towns are found as the cities with scooter data are
  and covered, whatever is chosen. With Scooters chosen in one, the dock says "No scooters here, but bikes" with a
  Show bikes button (`bikesHere`). The apps do the same from 1.5.5; 1.5.4 doesn't send it, and is answered as before.

### Bike areas past a scooter town's box

Built the night of 30 November 2026, on the website only. Lime's e-bike zones beyond its scooter zones (464 cells of
1,500 m beyond the scooters' views that night, 360 in October) are bike areas of scooter towns that reach past those
towns' boxes, which `bikesOnlyProblem` used to refuse, since the town's totals, search and `outsideCoverage` would
have missed their bikes. A scooter town's bikes may now cover more than its scooters:

- **Catalog.** `bikesOnlyProblem` takes a bike area in a scooter town past the town's box, and checks the town's box
  and its bike areas together against the width limit (150 km) instead. `SCOOTER_TOWN_BIKE_BOUNDS`
  (src/lib/regionalScooterSystems.ts) holds that union for each scooter town whose bikes reach past its box: London,
  Birmingham, Coventry, Port Phillip, St. Petersburg and Marseille. The generated scooter towns, and the apps' compiled boxes,
  stay as they are.
- **Answers.** `BIKE_COVERAGE` and `isPointCovered` take the bike systems' own areas, so a request for bikes there is
  not `outsideCoverage`; `townsOfSource` gives a bike feed its towns at their bike bounds, so `townOf` places a bike
  in the extent in that town, and a scooter still only in its box.
- **Totals.** A town's health counts the scooter feeds near its box, and its bikes come from the bike feeds near its
  bike bounds: St. Petersburg's bikes beyond its scooter zone count in St. Petersburg, and a failure there is named in
  `bikeFailedSources` (src/lib/bikeFeeds.test.ts).
- **Lime.** Each zone is a `bikesOnly` market of the scooter town's region and name, `_bikes` after its id, whose views
  leave out those the scooter zones hold whole; a zone whose middle is in no scooter town is a town of bikes alone
  (Potters Bar, Solihull, Wolverhampton, Walsall, Sandwell and Giovinazzo). 145 groups and 565 views, 1,130 of the idle
  budget's 25,920 (19,505 in all), about 375 calls a day while nobody looks (docs/lime-app-map.md, "E-bikes").
- **Apps.** None until a release: they see the bikes only inside the scooter boxes they hold, and none of the six new
  towns of bikes alone.

Then Cassis, a Lime region of its own whose middle is in Marseille's box, as a market named Marseille in Cassis's region
(`lime_fr_app_marseille`, 5 groups and 17 views, 19,539 of the idle budget in all), since Lime's Marseille scooters come
from its public feed, which lists none of Cassis's bikes.

### Beryl's bike schemes

Added on 2 December 2026: ten of the schemes MobilityData lists for Beryl beside the six of 1 December (BCP, Brighton,
Cornwall, Leeds, Norwich and Plymouth), read between 00:00 and 00:02 UTC, each feed last updated between 23:50 and
23:54 UTC on 1 December. Their discoveries are Beryl's production host's
(`beryl-gbfs-production.web.app/v2_2/<Scheme>/gbfs.json`), as the six's are. Each lists Beryl's scooter type but no
scooter, and almost all its bikes at a station, so each is `bikesOnly` and `bikeStations`. Beryl is a provider the
apps know.

| Scheme | Entry | Bikes | E-bikes | At a station | Stations |
| --- | --- | ---: | ---: | ---: | ---: |
| Greater Manchester ("Starling Bikes") | bike area of Salford, past its box | 1,094 | 381 | 1,023 | 291 |
| Belfast | town of bikes alone | 311 | 89 | 305 | 65 |
| Watford (with Bushey and Croxley) | bike area of London, past its box | 290 | 207 | 278 | 97 |
| Hereford (with Credenhill) | town of bikes alone | 245 | 78 | 231 | 73 |
| Guildford | town of bikes alone | 206 | 206 | 201 | 56 |
| Canterbury | town of bikes alone | 132 | 132 | 131 | 27 |
| Bradford | town of bikes alone | 125 | 125 | 119 | 45 |
| Stevenage | town of bikes alone | 116 | 116 | 114 | 48 |
| Worcester | town of bikes alone | 115 | 115 | 112 | 56 |
| Weymouth (with Portland) and Dorchester | two towns of bikes alone | 76 | 76 | 72 | 33 |
| **All ten** | | **2,710** | **1,525** | **2,586** | **791** |

- **Greater Manchester** is a bike area of Salford, Lime's scooter town, which has Manchester as an alias. As a town
  of bikes alone it would be refused, since its middle, Manchester's, is on the east edge of Salford's box. Its bike
  area reaches past that box, as Lime's e-bike zones reach past theirs: 53.418 to 53.5064 N and 2.3335 to 2.1723 W,
  about 13 km wide with Salford's box, where the limit is 150. Its bikes, Manchester's and Trafford's among them,
  count in Salford's totals.
- **Watford** is a bike area of London, since its middle (51.6565 N, 0.3963 W) is inside London's box, as Lime's
  Borehamwood e-bikes are. Its bikes count in London's totals.
- **Weymouth** is one feed for two towns: Weymouth with Portland (25 stations, 56 bikes, 52 of them at a station) and
  Dorchester (8 stations, 20 bikes, all at a station), 11 km apart.
- **Boxes.** Each box is drawn as the other towns' are: the stations' spread with the free bikes within 1 km of a
  station, plus about 500 m. Strays farther off are left out: three of Bradford's bikes 9 km away in Leeds, one of
  Guildford's 1.6 km off, and two of Hereford's 1.35 and 2.8 km off.

Read through the cache's collector at about 00:15 UTC, no feed failed or was stale:

| Feed | Bikes | At a station | Counted in |
| --- | ---: | ---: | --- |
| Greater Manchester | 1,095 | 1,026 | Salford |
| Belfast | 304 | 298 | Belfast |
| Watford | 292 | 280 | London |
| Weymouth | 76 | 72 | Weymouth 56, Dorchester 20 |

At zoom 16 with Bikes chosen, a view answered 293 bikes at 88 stations in Manchester, 64 at 28 in Watford, and 74 at
30 in Belfast.

Not added:

- **Empty.** These seven listed no bike, not even a disabled one. Every dock was free and every station neither renting
  nor returning, though their feeds were fresh:

  | Scheme | Stations | Docks |
  | --- | ---: | ---: |
  | West Midlands | 257 | 3,105 |
  | Southampton | 105 | 658 |
  | Portsmouth | 100 | 603 |
  | Isle of Wight | 88 | 496 |
  | Hertsmere | 27 | 118 |
  | Eastleigh | 13 | 79 |
  | Wool | 7 | 48 |

  They were read at midnight in Britain. Each station's `last_reported` is the feed's own time, so it can't tell a
  scheme closed for the night from a dormant one. Southampton, Portsmouth and the Isle of Wight are Voi's scooter
  towns: if their bikes come back, they would be bike areas of those towns.

  **Dormant.** Read again at 12:00 UTC on 3 December 2026, midday in Britain, through the discoveries MobilityData
  lists (gbfs.beryl.cc's for five of them name the same production feeds), each was as empty: no bike, not even a
  disabled one, and every station installed but neither renting nor returning, its docks all free, while the feeds
  were fresh (updated between 11:50 and 11:55 UTC). So they are dormant, not closed for the night, and stay out.
- **Hackney Cargo Bike.** Empty too: 4 stations renting, with 8 docks and no bike. Its cargo bikes would count as bikes
  (`cargo_bicycle`, src/lib/scooterTypes.ts). At midday on 3 December it was the same, its 4 stations renting and
  returning with no bike (16 docks free where their capacity is 8), and it stays out with the seven.
- **CoGo** (Columbus, Ohio, Lyft's): dead. Its feed (`gbfs.lyft.com/gbfs/2.3/cmh`) was last updated at 19:09 UTC on
  8 July 2025, and its `station_information` is empty. Its `station_status` lists 92 stations, last reporting between
  January 2023 and May 2025: one is renting, and none has a bike. Its `system_information` names it Lyft (`lyft_cmh`)
  in Los Angeles's time zone. gbfs.cogobikeshare.com has no address.

**Website and apps.**

- **Website.** It shows them once CI passes and the deploy is done: src/lib ships with the website, and the scooter
  cache, which alone collects feeds of bikes alone, deploys on data/** (server/deploy-watch-paths.txt).
- **Generated catalogs.** `npm run generate:providers` adds them to the iPhone app's catalog: 59 towns of bikes alone
  where there were 50, and 331 bike area boxes where there were 320. Android's catalog is made at its build.
- **1.5.5.** Both apps' 1.5.5 were built at 9908170a, the commit before these: Android 1.5.5 (19), tag
  `android-1.5.5-19`, and iPhone 1.5.5 (2920), whose build number is that commit's count. Their catalogs don't carry
  them: their coverage, the Beryl switch in their views and search for the new towns wait for the next build of each.
- **Until then.** The live apps ask the API wherever the map is, so with Bikes chosen these bikes reach their maps.

### Catalog shape

Keep `bikesOnly` on the system, and let its areas name towns no scooter system has: such a town is a bike town.
`mergeCities` would build `REGIONAL_BIKE_CITIES` from the bike systems' areas whose ids are not scooter towns,
each with `kinds: ['bike']`, and `bikesOnlyProblem` would check only that a bike town's id is not a scooter town's
under another name and that its box passes the usual width check. A town that later gets scooters drops the kind
by itself. The generator would emit the bike towns with their kind beside the scooter towns.

### How the map and the apps would list it

- **Coverage and answers.** `MOBILITY_COVERAGE` and `isPointCovered` would take the vehicle kinds: a bike town is
  covered for a request asking for bikes. Today `scooterQuery.ts` marks a request outside the scooter boxes as
  `outsideCoverage` and answers nothing, so a bike town's bikes would never reach the map.
- **Scooters chosen.** In a bike town the dock would say there are no scooters here but bikes, with one tap to show
  them, instead of "No scooter data here yet". Its totals and providers stay hidden.
- **Search.** A bike town is found whatever the choice, as riders don't know which towns have what; landing there
  with Scooters gives the dock above.
- **Totals.** The city totals already count bikes apart (`city.bikes`), so a bike town shows a count only with Bikes
  or Both.
- **Provider switches and health.** `providersForViewport` and the town health would take the kinds as well, so a
  bike provider is named down only to a rider asking for bikes.

### Without an app release

The website needs none: everything above is in src/lib and ships on deploy. The live apps (iPhone 1.5.4, Android
1.5.4) carry the scooter towns, boxes and provider lists compiled in: they don't list a bike town or its providers,
and call an empty view of one not covered. They ask the API wherever the map is, so its bikes reach their map with
Bikes chosen, but its switches and the search don't. Bike towns in the apps need a release whose generated catalogs
carry them: 1.5.5, below, for the towns on main when each app's 1.5.5 was built. A town added after that waits for
the next build: Beryl's of 2 December came after both apps' 1.5.5 ("Beryl's bike schemes", above).

For release 1.5.5:

- **Finding, not "No bikes here".** Done on main for 1.5.5 (both apps, 30 November 2026): with Bikes or Both chosen,
  an answer that holds none of them yet but says it is refreshing (a Lime group swept for bikes for the first time,
  docs/bikes-beta.md, "Lime's bikes on demand") keeps "Finding bikes…" (or "Finding vehicles…"), until an answer that
  is not refreshing holds none. Scooters keep their words. 1.5.4 says "No bikes here right now" there.
- **Towns and areas of bikes alone.** Done on main for 1.5.5 (both apps, 1 December 2026). The generated catalogs carry
  the 33 towns of bikes alone (`bikeCities`, REGIONAL_BIKE_CITIES's, Paris first) and the areas of the 374 bike systems
  (`bikeAreas`, 294 boxes, Lime's views joined along a row as the scooters' are) apart from the scooter lists. With Bikes or
  Both chosen, the bike areas' providers operate in a view (the filter's switches, the dock's chips, the providers
  down), so a bike town's empty view is no longer "outside coverage", and a point in one is covered. The start city,
  "Cities with scooters", the closest cities, the city and country counts, and seasons keep the scooter towns, as
  on the website.
- **Search and the dock.** Done on main for 1.5.5 (both apps, 1 December 2026), as on the website (decision 1
  below). The apps send `bikes: true` to `/api/geocode` with every search, so a bike town is found and covered
  whatever is chosen; a town found is shown whole (`city(centredAt:)` reads the bike towns too). With Scooters chosen
  in a view where only bikes are shared, the dock says "No scooters here, but bikes" ("This town has shared bikes and
  no scooters.") with Show bikes, which chooses Bikes and counts as `vehicles_filter`, rather than the closest
  cities: the website's `bikesHere`, its strings in the nine languages. 1.5.4 tags a bike town "No data" in search
  and offers the closest cities there.
- **Bike bounds.** A scooter town whose bikes reach past its box (London, Birmingham, Coventry, Port Phillip, St.
  Petersburg and Marseille, `SCOOTER_TOWN_BIKE_BOUNDS`) is covered past it for bikes by the bike areas themselves,
  Lime's e-bike zones by Borehamwood for London. The apps use a town's box only for its scooters' rules (seasons,
  zone downloads, links), so the box stays the scooters'. The apps ask the API wherever the map is, so nothing else
  stood between them and those bikes.

## Providers the apps don't know

Free-floating bikes in public feeds, by provider, read on 30 November 2026. A town in bold is already a scooter town
of ours. Inurba's (MEVO, and MOL Bubi as a provider of its own), Donkey Republic, Call a Bike and Swabi are known
since 1.5.5 and on the map since 2 December 2026, Call a Bike in a second push ("Switched on: the held bike feeds",
below); the others wait for a release.

| Provider | Bikes | Towns |
| --- | ---: | --- |
| Cooltra | 1,452 | Rotterdam 861, Barcelona 381, Nijmegen 210 |
| Check | 1,020 | Rotterdam 572, Tilburg 217, Breda 192, Schiedam 39 |
| Linka | 786 | Türkiye |
| Inurba | 561 | **Gdańsk** (Mevo) 532, **Budapest** 29 |
| Pick-e-Bike | 447 | **Basel** 365, Fribourg 70, Aubonne 12 (Switzerland's open data) |
| Donkey Republic | ~400 | Geneva 91, **Antwerpen** 90, **Hannover** 60, **København** 60, **Aarhus** 57, others |
| Call a Bike | 272 | Baden-Württemberg (MobiData BW), **Stuttgart** among them |
| Swabi | 205 | **Augsburg** |
| Smaller | <70 each | Helsinki City Bikes 69, carvelo2go 62 (cargo), nextbike Cyprus 58, Kolumbus Stavanger 28, regiorad Stuttgart 25 |

Ecovelo's French long-term rentals are not shared rides and stay out. The Netherlands has no catalog yet, so
Cooltra's and Check's Dutch towns would come with a new country. Each provider needs an entry in
data/providers.json (name, colour, rental links, store ids) and, for the apps, a release: the live apps drop
providers their build doesn't know from totals, counts and filters. The website shows them on deploy.

MEVO (Inurba's bike share in Gdańsk, Gdynia and Sopot), Donkey Republic and Swabi are in data/providers.json since
30 November 2026, as providers of bikes alone (`bikesOnly`, which keeps them out of the e-scooter copy), so that release
1.5.5 knows them. Their feeds waited until that release was live on both apps, as Deer's scooters came after the build
that knew Deer (62416ef3), and are on the map since 2 December 2026, with the docked shares' ("Switched on: the held
bike feeds", below): MEVO as a docked share, its few free bikes beside its stations' (`dockedBikes`), Donkey's twelve
systems and Swabi with their bikes at their stations (`bikeStations`). Feeds and links, read on 30 November 2026:

- **MEVO:** `https://gbfs.urbansharing.com/rowermevo.pl/gbfs.json`, 648 bikes, all free; each links to
  `rowermevo://vehicles/<id>`, and without the app the button opens its store page. Inurba's MOL Bubi in Budapest
  (`gbfs.urbansharing.com/molbubi.hu`, 29 free bikes) is another brand, a provider of its own (`molbubi`) from 1.5.5,
  and on the map with its docked bikes since 2 December 2026.
- **Donkey Republic:** `https://stables.donkey.bike/api/public/gbfs/3.0/<system>/gbfs.json` (GBFS 3.0,
  `vehicle_status`); Copenhagen listed 4,303 bikes, 65 of them free. Links on `dnky.bike`, which its Android app claims
  and which sends a phone without it to the app's Branch link.
- **Swabi:** `https://gbfs.partners.fifteen.eu/gbfs/2.2/swabi/en/gbfs.json`, 899 bikes, 206 free. Links on
  `this-product.com/swabi`, Fifteen's redirect to Swabi's page for the bike.

## Docked bike shares, for scale

590 public systems answered with stations: about 177,000 stations and 465,000 docked bikes. Japan 79,000 (4
systems), United States 70,000 (50; Citi Bike alone 35,500), France 62,000, Switzerland 41,000, Germany 40,000, Spain
25,000, Poland 18,000, the Netherlands 17,000, Belgium 17,000 and Canada 14,000.

Counted again in the night of 22 to 23 December 2026, each system once, in winter: 378 public GBFS systems have docked
bikes, 372,500 of them, and 201 of those systems, with 331,700 bikes, are on the map. The count of 1 December took each
feed as published, twice where a system is listed twice. Missing: 177 systems with 35,336 bikes, 76 of them with 100 or
more, and none of a brand the apps know in a town asked for ten times a week. The other 5,500 bikes stand mostly in the
depots of Bogotá and Santiago, outside the boxes. 66 more systems list stations and no bike, closed for winter or for
good. The brands worth adding, with their feeds, boxes, colours and store links, are in
[bikes-brands-batch.md](bikes-brands-batch.md), which holds 70% of what is missing.

Built on 1 December 2026, on the website first (docs/bikes-beta.md, "Stations"): a share whose station status counts
its bikes and whose vehicle status lists none is `dockedBikes`, and each bike counted is a vehicle at its station,
counted on its sign. Lyft's first, a provider the apps know: Citi Bike (`lyft_us_new_york`, new, bikes alone, in
Manhattan, Brooklyn, Queens, the Bronx, Jersey City and Hoboken), Divvy, Capital Bikeshare, Bay Wheels and Biketown,
about 48,000 bikes. Vélib' (17,700 bikes in 1,500 stations, GBFS with numbered stations, `lastUpdatedOther` and its
bikes by kind, all read) is in data/providers.json for 1.5.5, as MEVO; its feed waited, as theirs, until both apps'
1.5.5 were live: the apps of before (1.5.4, iPhone and Android) draw a vehicle of a provider they don't know when every
provider is on, so with Bikes in Paris a Vélib' bike would have been a marker in no app's colour named "Velib", in no
chip or group, with no app to open. iPhone 1.5.5 was in the App Store from 16:55 UTC on 2 December 2026 and Android
1.5.5 on Google Play from about 00:10 UTC that day, and the held feeds were switched on that evening ("Switched on: the
held bike feeds", below). Next, biggest first,
where a catalog has the towns: Bluebikes in Boston (Lyft's, `bos`, 4,956 in thirteen towns, the same evening), then
HELLO CYCLING and docomo in Japan (new providers), Bike Share Toronto (PBSC, GBFS 3.0), nextbike's systems, Call a Bike,
Bicing, BiciMAD, Villo, Vélo'v.

Checked on the evening of 1 December 2026 (about 19:20 UTC), and in data/providers.json for 1.5.5, as Vélib': each is a
provider the apps of before 1.5.5 don't know, so its feed waited for that release. Bike Share Toronto, Bicing, BiciMAD,
Villo and Vélo'v are on the map since 2 December 2026, nextbike and Call a Bike in a second push ("Switched on: the
held bike feeds", below).

- **Bike Share Toronto** (`bike_share_toronto`): `https://toronto.publicbikesystem.net/customer/gbfs/v2/gbfs.json`
  (GBFS 2.3; 3.0 at `…/v3.0/`), PBSC's system, its contact Lyft's. 7,146 bikes (1,184 e-bikes: EFIT, ASTRO, BOOST) at
  1,077 stations, all installed and renting, in Toronto (43.59–43.81 N, 79.12–79.60 W); no vehicle feed, so a docked
  share, and no regions. It links no station. 13 stations report no time (1970) while in service, 78 bikes among them.
  Its app is its own (Lyft's, `com.lyft.android.torontoapp`, App Store 6499236069), not the Lyft app.
- **Bicing** (`bicing`): `https://barcelona.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, PBSC, 4,234 bikes at
  547 stations, a docked share; rented in SMOU, Barcelona's mobility app.
- **BiciMAD** (`bicimad`): `https://madrid.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, PBSC, 4,372 bikes at 679
  stations, a docked share.
- **Villo!** (`villo`): `https://api.cyclocity.fr/contracts/bruxelles/gbfs/v3/gbfs.json`, JCDecaux, 3,803 bikes at 360
  stations, a docked share. Its `rental_apps` names vel'OH!'s iPhone app (Luxembourg's) for Villo's.
- **Vélo'v** (`velov`): `https://api.cyclocity.fr/contracts/lyon/gbfs/v3/gbfs.json`, JCDecaux, 3,029 bikes at 467
  stations, a docked share. JCDecaux's other towns (VélÔToulouse 2,676, Sevici 2,281, Valenbisi 1,945, Dublinbikes
  1,268, Vel'OH! 1,023) are each a brand and an app of their own.
- **nextbike** (`nextbike`): one feed a system, `https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_<xx>/gbfs.json`
  (GBFS 2.3), 209 systems, 61,000 bikes at 16,200 stations (METROROWER in Silesia's GZM 6,351, MyRadl, WienMobil Rad,
  Berlin 2,882). Not a docked share: its `free_bike_status` lists each bike, a docked one with its station (6,351 of
  6,359 in the GZM, 2,889 of 5,833 in Berlin), as the bike apps' own stations are, and links bikes and stations on
  app.nextbike.net (both apps claim it) and nxtb.it; eight systems' on `<brand>.nextbike.app`, the city's own app's host,
  accepted since 24 December 2026 (AMBici, Mainz, Bizkaibizi, BiciPalma, MV-Rad, Vélhop, Konstanz, Žilina). All are rented in the nextbike app, whatever the city calls them.
  On the map since 2 December 2026, with Call a Bike ("Switched on: the held bike feeds", below).
- **Call a Bike** (`callabike`): `https://api.mobidata-bw.de/sharing/gbfs/v3/callabike/gbfs` (GBFS 3.0; DB's own API
  asks for a key), 5,794 bikes, 5,528 of them at its 1,661 stations, each linked on www.callabike.de/bike?number=.
  Not a docked share either. StadtRAD Hamburg and Lüneburg, DB's too, are behind DB's key there; Hamburg's stations are
  also the city's open data, without a key ([bikes-brands-batch.md](bikes-brands-batch.md)).

Their colours are their own, darkened or lightened where white initials would not read (4.8 to 12.6 to 1), and Call a
Bike's is DB's darker red, so as not to be taken for Zeus's.

Japan's two, checked at about 19:55 UTC the same evening and in data/providers.json for 1.5.5 too, their feeds held as
the others' and switched on in a third push on 2 December 2026 ("Switched on: the held bike feeds", below):

- **HELLO CYCLING** (`hellocycling`, OpenStreet): `https://api-public.odpt.org/api/v4/gbfs/hellocycling/gbfs.json` (GBFS
  2.3, on ODPT), 55,427 bikes, all e-bikes (its one type), at 15,923 ports (stations) across Japan, 15,207 of them
  renting; no vehicle feed, so a docked share. Each port links on www.hellocycling.jp/app/port/detail/<id>, which its
  Android app claims; an iPhone opens the port's page. Its yellow is darkened to amber for white initials.
- **docomo bike share** (`docomo`, its app now named NOLL): `https://api-public.odpt.org/api/v4/gbfs/docomo-cycle/gbfs.json`,
  21,798 bikes at 6,200 stations, a docked share with no vehicle types and no links. Its `docomo-cycle-tokyo` feed is
  1,939 of the same stations (every id is in the national feed), so the national feed alone is read.

The next fifteen, read at 21:55 UTC the same evening and in data/providers.json for 1.5.5 too, their feeds held as the
others' and switched on with them on 2 December 2026, but BA Ecobici's ("Switched on: the held bike feeds", below). Each
is a docked share whose feed links no station or bike, unless said:

- **Ecobici** (`ecobici`, Mexico City): `https://gbfs.mex.lyftbikes.com/gbfs/gbfs.json` (GBFS 1.0, no version given),
  3,664 bikes at 677 stations, no types. Lyft's host and Lyft's app (ECOBICI, App Store 1608397837,
  `com.lyft.android.mexicocityapp`), but its operator is BKT: not the `lyft` provider, so its feeds take ids out of
  `lyft`'s prefix (`ecobici_mx…`). Its green is darkened from #019845.
- **BikeMi** (`bikemi`, Milan): `https://gbfs.urbansharing.com/bikemi.com/gbfs.json` (GBFS 2.3), IGPDecaux's on Urban
  Sharing's system, 4,351 bikes (659 e-bikes, 102 of them with a child seat) at 319 stations, 3 of them virtual. Each
  station links `bikemi://stations/<id>`, the scheme its `rental_apps` give; bikemi.com claims no app link. Its yellow
  is darkened to ochre.
- **Velo Antwerpen** (`velo_antwerpen`): `https://gbfs.smartbike.com/antwerp/1.0/gbfs.json` (GBFS 2.0), Clear Channel
  Belgium's, 4,041 bikes at 323 stations, no types. Its red is its icon's own.
- **Bike Itaú** (`bike_itau`), **Tembici** (`tembici`) and **BA Ecobici** (`ba_ecobici`), Tembici's, on PBSC's system
  (`https://<town>.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, GBFS 3.0): three providers, as each opens one
  app. Bike Itaú's one app (App Store 1270864475, `pbsc.cyclefinder.tembici`) serves Rio de Janeiro (`riodejaneiro`,
  2,674 bikes at 402 stations, 251 e-bikes), São Paulo (`saopaulo`, 1,361 at 240, 140 e-bikes) and Santiago
  (`santiago`, 1,753 at 200, and two more "Galpon" stations, at São Paulo's and Madrid's coordinates, of 198 each);
  Salvador, Recife and Porto Alegre are read since 23 December 2026.
  Bogotá (`bogota`, 1,747 at 257, and "Calle 13 - 316" at São Paulo's coordinates with 198) is rented in Tembici's unsponsored app, tembici. (App Store
  1298652619, `pbsc.cyclefinder.tembicinosponsor`): Colombia's App Store has no Bike Itaú. Buenos Aires
  (`buenosaires`, 1,775 at 390, none electric) is rented in BA Ecobici por Tembici (App Store 1452339584,
  `com.tembici.ecobici`, last updated in November 2025), which www.baecobici.com.ar links; the city's page answers
  403. Another app than Mexico City's Ecobici, so another provider. Bike Itaú's orange and Tembici's magenta are
  darkened; BA Ecobici's blue is its icon's own.
- **MiBici** (`mibici`, Guadalajara): `https://guadalajara.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json` (PBSC),
  2,921 bikes (462 e-bikes) at 470 stations; its app, Mi Bici Pública, is Lyft's (App Store 6760352055,
  `com.lyft.android.guadalajaraapp`). Its green is darkened from #1eaa6d.
- **MOL Bubi** (`molbubi`, Budapest): `https://gbfs.urbansharing.com/molbubi.hu/gbfs.json` (GBFS 2.3), Inurba's on
  Urban Sharing's system, 2,773 bikes (753 e-bikes) at 700 stations, all virtual by its feed, and 17 bikes away from
  one. Its links name no app (`None://stations/<id>`, `://vehicles/<id>`). It is the MOL Bubi held back above for its
  29 free bikes; its stations make it worth a provider of its own. Its green is darkened from #9bcc65.
- **VélôToulouse** (`velotoulouse`), **Sevici** (`sevici`) and **Valenbisi** (`valenbisi`), JCDecaux's:
  `https://api.cyclocity.fr/contracts/{toulouse,seville,valence}/gbfs/v3/gbfs.json` (GBFS 3.0), 3,334 bikes (1,533
  e-bikes) at 466 stations, 2,402 at 242 and 2,176 at 277, each with an app of its own. Their colours are their
  icons' own.
- **V'lille** (`vlille`, Lille): not JCDecaux's (api.cyclocity.fr has no `lille` contract) but ilévia's,
  `https://media.ilevia.fr/opendata/gbfs.json` (GBFS 2.3), 2,049 bikes at 268 stations, rented in the ilévia app (App
  Store 429143032, `com.transpole.mobi`), which ilevia.fr/v-lille links. Its red is the one that page gives V'lille.
- **BIXI** (`bixi`, Montréal): `https://gbfs.velobixi.com/gbfs/2-2/gbfs.json` (GBFS 2.2), 2,273 bikes at 263
  stations; its app is Lyft's (App Store 628543321, `com.eightd.biximobile`). Its red is darkened from #fe2d1e.
- **Indego** (`indego`, Philadelphia): `https://gbfs.bcycle.com/bcycle_indego/gbfs.json` (GBFS 1.1), BCycle's system,
  2,020 bikes at 327 stations, no `vehicle_types`: each station counts its e-bikes in `num_bikes_available_types`, an
  object (`classic`, `smart`, `electric`), read since 21 December 2026, when 1,718 of 2,231 were e-bikes. Its feed names
  the BCycle app and links each station on www.bcycle.com/applink, which now redirects to revolutionbts.com, so none is
  let through; rideindego.com links the Indego app (App Store 1071466134, `com.bicycletransit.indego`), the catalog's.
  Its blue is darkened a little.
- **Mobi by Rogers** (`mobi`, Vancouver): `https://gbfs.kappa.fifteen.eu/gbfs/2.2/mobi/en/gbfs.json` (GBFS 2.2),
  Fifteen's, 2,008 bikes (378 e-bikes) at 262 stations. Not a docked share: its `free_bike_status` lists 2,178 bikes,
  2,169 of them at a station, as nextbike's does. Its links are placeholders (`todo://app?sid=…`). Its red is its
  icon's own.
- **Santander Cycles** (`santander_cycles`, London): in the catalog for 1.5.5 too (ctl-2352), its feed held until both
  apps' 1.5.5 were live, and on the map since 2 December 2026, a bike area of London ("Switched on: the held bike
  feeds", below). It has no GBFS feed. TfL's open BikePoint API (`https://api.tfl.gov.uk/BikePoint`, no key)
  counted 8,377 bikes (745 e-bikes) and 10,443 empty docks at 798 docking stations at 22:46 UTC on 1 December 2026,
  last updated a minute before, and links no station. Its only app is TfL Santander Cycles, Lyft's (App Store
  6748404131, `com.lyft.android.londonapp`, from 17 November 2026), not the Lyft app, so it is a provider of its own,
  as Bike Share Toronto is. Its red, #e22e27 on its icon (4.5 to 1), is darkened to #d92b24 (4.9). The map's
  credits give the two statements TfL's licence asks for, "Powered by TfL Open Data" and its Ordnance Survey and
  Geomni notice, since 3 December 2026 (DATA_SOURCES.md, "Belgium, Norway and the United Kingdom").

  Its collector is written (src/lib/tflBikePoint.ts): an entry with `tflBikePoint` and `dockedBikes` is read from
  BikePoint, its `discoveryUrl`, and not from a GBFS discovery. Each Place is read as a GBFS docked share's station:
  its id the station's, `NbStandardBikes` and `NbEBikes` its bikes by Vélib's two kinds (an e-bike its own type),
  `NbEmptyDocks` its places to return a bike. A dock not `Installed` is left out, as GBFS's are; a `Locked` one is
  shown closed, grey, with no place to return. The data's age is the latest `modified` of any count: a station's
  changes only when the station does, hours ago for some at night, and the newest was a minute or two old each time
  it was read; older than 15 minutes, the feed fails, as a GBFS status would. One request a collection, 2.2 MB of
  JSON (88 kB gzipped), kept 30 seconds as TfL's `max-age` says: the scheduler's default, once a minute while someone
  watches London and once every 20 minutes when nobody does, the cadence of a GBFS docked share, whose feeds take
  several requests. Read through it at 00:10 UTC on 2 December 2026: 8,438 bikes (741 e-bikes) and 10,374 places to return
  at 798 stations, one of them locked. Its bounds are the stations' own box, 0.003° wider. The daily catalog check
  reads it too (scripts/check-french-feeds.mjs, its bikes at stations installed and not locked).

  It was switched on with this entry, in data/british-scooter-feeds.json after `dott_gb_brunel_university`, its bounds
  the stations' own box (read again at 18:47 UTC on 2 December 2026, 795 installed stations, the box still held them,
  0.2 to 0.35 km inside its edges); `npm run generate:providers` added its bike area to the iPhone app's catalog
  (Android's is made at its build):

  ```json
  {
    "id": "santander_cycles_gb_london",
    "country": "GB",
    "provider": "santander_cycles",
    "city": "London",
    "timeZone": "Europe/London",
    "center": [
      51.5072,
      -0.1276
    ],
    "bounds": {
      "south": 51.4499,
      "north": 51.5524,
      "west": -0.2398,
      "east": 0.008
    },
    "discoveryUrl": "https://api.tfl.gov.uk/BikePoint",
    "tflBikePoint": true,
    "dockedBikes": true,
    "bikesOnly": true
  }
  ```

White initials read at 4.6 to 1 or more on each (VélôToulouse's 4.58, Velo Antwerpen's 5.3, Sevici's 7.1, BA
Ecobici's 7.4, Valenbisi's 10.6).

**PubliBike's station bikes** (Velospot's among them), on the map from 2 December 2026 under `publibike`, the
provider of the e-scooters the map already reads from velospot.info, which the live apps know (iPhone 1.5.4, Android
1.5.5). One entry, `publibike_ch_bikes` in data/swiss-scooter-feeds.json, `bikesOnly`, `dockedBikes` and
`velospotStations`, Switzerland's first of bikes alone; its feed is `switzerland:publibike_ch_bikes`.

- **Source.** Not a GBFS feed: the station list PubliBike's own app reads
  (`https://velospot.info/customer/public/api/pbvsng/stations`, public, 1,683 stations in 440 kB of JSON, 47 kB
  gzipped), the list whose e-scooters the `publibike-stations` feed shows in Biel and Locarno. Each station gives its
  id, its place, whether it is out of service and its vehicles by type, and neither a name nor a time. The types,
  settled against the operator's GBFS copy at MobiData BW (`velospot_ch`, whose stations are these by id and place):
  1 bike, 2 e-bike, 3 a bike with a battery of the rider's own (`hbike`, pedalled: a bike), 4 cargo e-bike (an
  e-bike), 5 e-scooter (the scooter feed's, not this one's), 6 none anywhere. Both copies of it lag: sharedmobility.ch's
  runs 15 to 75 minutes behind, and MobiData BW's was 281 minutes behind at 01:04 UTC. PubliBike's own GBFS
  (`api.publibike.ch/v1/gbfs/v2`) lists no station.
- **Reader.** src/lib/velospotStations.ts reads the list as a GBFS docked share's `station_information` and
  `station_status`: each station virtual, as the GBFS copy has them, renting and returning unless out of service
  (44 were, 33 of them Basel's), types 1 and 3 its bikes, 2 and 4 its e-bikes. So its bikes, stations and cards are a
  docked share's: a bike at its station for each counted, signs from zoom 16, a card with its bikes and e-bikes, no
  dock to return to and no name, since the list has none and none is made up, and Open in its app's store page, since
  no station links one. A station out of service is closed, grey.
- **One request for both.** The bike feed asks for the list as the scooter feed does, fresh for 30 seconds, so a
  collection of either within 30 seconds of the other's request sends none. The scooter feed is collected every
  minute (`SCOOTER_ALWAYS_FAST=CH`), the bike feed at the scheduler's default, once a minute while watched and every
  20 minutes when not: about one request a minute, as before it. The list gives no time, so its bikes are as of the
  request, as the e-scooters are.
- **Towns.** Stations in or beside a Swiss area are a bike area of that area's town, by its name; the others are
  towns of bikes alone, named as the town is. Each box is its stations' spread plus about 500 m. Locarno's reaches
  Cugnasco-Gerra and Gambarogno past its box, and Sion's Ardon and Vétroz (`SCOOTER_TOWN_BIKE_BOUNDS`); Opfikon's
  takes in four of Zürich's stations beside it, which count in Zürich by its outline. Biel's box holds Grenchen and St
  Peter's Island, Basel's Rheinfelden on both banks of the Rhine, and Uster's Meilen, whose three stations are its
  area.
- **Totals.** A Swiss bike counts in the town whose box holds it, the towns of bikes alone among them, and one in no
  box in the nearest Swiss area, as before (cityOverviewSteps in src/lib/scooterSnapshots.ts): the national dataset's
  bikes in a town of bikes alone count there too.

Read at 01:30 UTC on 2 December 2026 and collected through the reader: 7,510 bikes (5,043 e-bikes) at 1,645 stations,
1,608 of them open.

| Town | Entry | Bikes | E-bikes | Stations |
| --- | --- | ---: | ---: | ---: |
| Zürich | Swiss area | 2,180 | 1,325 | 280 |
| Bern | Swiss area | 1,631 | 1,138 | 335 |
| Basel | Swiss area | 1,026 | 652 | 314 |
| Biel/Bienne | Swiss area | 376 | 160 | 63 |
| Locarno | Swiss area, past its box | 297 | 230 | 142 |
| Sion | Swiss area, past its box | 268 | 213 | 69 |
| Opfikon, Kloten, Uster | Swiss areas, Opfikon's past its box | 108 | 93 | 17 |
| Fribourg | town of bikes alone | 422 | 319 | 63 |
| Lugano | town of bikes alone | 259 | 183 | 74 |
| Sierre | town of bikes alone | 155 | 129 | 39 |
| Martigny | town of bikes alone | 129 | 129 | 35 |
| Aarau | town of bikes alone | 121 | 87 | 26 |
| Bellinzona | town of bikes alone | 116 | 86 | 52 |
| Mendrisio | town of bikes alone | 87 | 61 | 33 |
| La Chaux-de-Fonds | town of bikes alone | 82 | 82 | 24 |
| Chiasso | town of bikes alone | 67 | 46 | 23 |
| Vevey, Aigle, Montreux | towns of bikes alone | 116 | 63 | 45 |
| Solothurn, Stein AG, Laufenburg, Brugg | towns of bikes alone | 55 | 38 | 8 |
| Pampigny, L'Isle, Montricher | towns of bikes alone | 15 | 9 | 3 |
| **All** | 9 areas, 19 towns of bikes alone | **7,510** | **5,043** | **1,645** |

Left out: the Paul Scherrer Institute's 31 stations around Villigen and Würenlingen (136 bikes), most named by its
building codes in the GBFS copy, most likely its staff's fleet, and Andermatt's 7 (with Hospental and Realp), all out
of service for the winter. Aarau's box holds five stations the GBFS copy names "Test Station" and a place (FC Aarau, a
gym, three streets of the Regimo estates; ids 631 and 2208 to 2211, 25 bikes that night), which the list doesn't tell
apart: shown, as the app shows them. The daily catalog check reads the list too (scripts/check-french-feeds.mjs, its
bikes at stations not out of service in the areas).

The website shows them once CI passes and the deploy is done. `npm run generate:providers` adds them to the iPhone
app's catalog: 78 towns of bikes alone where there were 59, and 359 bike area boxes where there were 331 (Android's is
made at its build). The live apps ask the API wherever the map is, so with Bikes chosen these bikes reach their maps;
the Swiss areas are already theirs, and the towns of bikes alone wait for the next build of each.

Left out: MobiData BW's Mobility (`mobility_ch`, car sharing: 14 vehicle types, all cars) and MyBuxi (`mybuxi_ch`, its
one type an electric car).

NS OV-fiets and Blue-bike, day rentals at stations more than shares, read at 22:33 UTC the same evening and in
data/providers.json for 1.5.5 too, their feeds held as the others': whether the map shows them is the user's to say
(decision 5, Desk [542]), and with 1.5.5 knowing them, a yes only switches their feeds on. Neither feed links a station
or lists a bike:

- **OV-fiets** (`ovfiets`, NS, the Netherlands): `http://gbfs.openov.nl/ovfiets/gbfs.json` (GBFS 1.0, no version
  given; plain http, as MobilityData lists it), system `ovfiets`, 13,868 bikes at 291 locations, all renting, updated
  at 22:31 UTC (4 locations, none with a bike, last reported more than a day ago, the oldest in October). Its one
  rental method is `TRANSITCARD`: a bike is rented with an NS Flex season ticket on an OV-chipkaart or OV-pas held to
  its lock, for up to seven days, and goes back where it was taken (ns.nl). The catalog's app is NS's (App Store
  370362301, `nl.ns.android.activity`), which shows the hire. Its feeds would take MobilityData's id, `ns_ov_fiets`,
  the catalog's prefix. Its yellow, #ffc818 on NS's icon, is darkened to ochre (#937000, 4.6 to 1), near BikeMi's, which shares no
  map with it.
- **Blue-bike** (`bluebike`, Belgium): `https://api.delijn.be/gbfs/gbfs.json` (GBFS 2.3, on De Lijn's API), system
  `bluebike`, 3,510 bikes at 333 stations (323 with a bike), its one vehicle type a bicycle. 70 stations last reported
  more than a day ago, some in 2023 and Antwerpen-Centraal in January 2025, and hold 1,890 of the bikes, so its counts
  there may be old. Its app is Blue-mobility's (App Store 6448990220, `be.bluebike.rider`): each bike's digital lock
  opens in it, and the bike goes back where it was taken, except in Ghent's and Leuven's transport regions and at
  Brussels Airport (blue-bike.be). Its feeds would take MobilityData's id, `bluebike`, or one starting `bluebike_`,
  which the catalog matches; not a `bluebike` prefix, which Boston's Bluebikes (`bluebikes` in MobilityData's
  catalog, Lyft's) would match, as `mobi_` keeps Mobility out. Its blue, #00b4f5 on its icon, is darkened to #007dab
  (4.6 to 1).

### Held for the release after 1.5.7: seven brands (Desk [620], [621])

Switched on on 8 December 2026, with both apps' 1.5.8 live ("Then: the seven brands of 1.5.8" below, with the counts of
that day). What follows is the hold as written on 7 December.

The user chose all seven brands of the Android lane's survey (Desk [621], 7 December 2026, 15:13 Paris) and one release
of both apps carrying them (Desk [620]). Eight entries in data/providers.json, each `bikesOnly`, from 7 December 2026:
felyx and Cooltra are one company, two names and two apps (below). Their feeds are held, as Vélib's were for 1.5.5,
until both apps' release with them is live; then each goes in its country's catalog. Read at 14:30 UTC on 7 December
2026, from MobilityData's systems.csv addresses (bikes only; the mopeds the moped brands also list are left out by the
reader, whose form factors are scooters and bicycles):

- **felyx** (`felyx`, the Netherlands): `https://maas.zeus.cooltra.com/gbfs/<town>/3.0/en/gbfs.json` (GBFS 3.0, system
  name Cooltra), free e-bikes in `rotterdam` and `nijmegen`, read once each across the feeds: Rotterdam 1,047 (180 of
  them on Schiedam's side) and Nijmegen 282. A feed also lists a few of another town's bikes (Rotterdam's 2 in
  Barcelona, Nijmegen's 37 in Rotterdam), which each box leaves out. Its other Dutch and Belgian feeds list mopeds
  alone (Amsterdam, Delft, Eindhoven, Haarlem, The Hague, Brussels) or answer 410 Gone (Antwerp, Arnhem, Breda, Den
  Bosch, Enschede, Groningen, Tilburg, Zwolle: the eight that failed on 7 December at 00:28 UTC). The feeds' rental_apps
  name the felyx app (App Store 1250107307, `com.felyx.android`, scheme `felyx://`); no bike carries a link. Ids
  `felyx_nl_rotterdam` and `felyx_nl_nijmegen`.
- **Cooltra** (`cooltra`, Spain): the same host's `barcelona` feed, 407 free e-bikes. Its Spanish and Italian others
  list mopeds alone (Turin) or nothing (Madrid, Seville, Valencia, Milan, Rome). The feed names the felyx app, which
  rents Cooltra's Barcelona e-bikes too (its App Store text), but Barcelona's riders know Cooltra and its app (App
  Store 1083424977, `com.mobime.ecooltra`), which Open in opens. Id `cooltra_es_barcelona`.
- **Check** (`check`, the Netherlands): `https://api.ridecheck.app/gbfs/v3/<town>/gbfs.json` (GBFS 3.0), free e-bikes in
  `rotterdam` 664, `tilburg` 237, `breda` 202 and `schiedam` 46 (and 1 in Amsterdam), 1,149 in all. 15 other towns list
  mopeds alone; Den Bosch, Eindhoven, Nijmegen, Vlaardingen and Zwolle answer an empty list (`vehicles: null`), and
  Lansingerland "unknown city". The host answers 429 above about one request a second. No rental_apps; its app is App
  Store 1484477681, `app.ridecheck.android`. Ids `check_nl_<town>`.
- **dublinbikes** (`dublinbikes`, Ireland): `https://api.cyclocity.fr/contracts/dublin/gbfs/v3/gbfs.json` (JCDecaux,
  GBFS 3.0), 1,335 bikes (487 e-bikes) at 114 stations, 113 renting. A docked share (`dockedBikes`); links no station.
  Id `dublinbikes_ie_dublin`.
- **vel'OH!** (`veloh`, Luxembourg): `https://api.cyclocity.fr/contracts/luxembourg/gbfs/v3/gbfs.json` (JCDecaux, GBFS
  3.0), 826 e-bikes at 149 stations, 140 renting, all in and around the City of Luxembourg. A docked share; links no
  station. Its system information gives Europe/Paris; the town's time zone is Europe/Luxembourg. Id
  `veloh_lu_luxembourg`.
- **Lovélo** (`lovelo`, France): `https://gbfs.urbansharing.com/lovelolibreservice.fr/gbfs.json` (Urban Sharing, GBFS
  2.3), 704 bikes at 127 stations in Rouen. A docked share; each station links `lovelolibreservice://stations/<id>`.
  Id `lovelo_fr_rouen`.
- **Verona Bike** (`verona_bike`, Italy): `https://gbfs.urbansharing.com/bikeverona.it/gbfs.json` (Urban Sharing, GBFS
  2.3), 434 bikes (98 e-bikes) at 40 stations. A docked share; its station links' scheme, `Verona Bike://`, has a space,
  so none is taken. Id `verona_bike_it_verona`, in Verona's scooter town.
- **Oslo Bysykkel** (`oslo_bysykkel`, Norway): `https://gbfs.urbansharing.com/oslobysykkel.no/gbfs.json` (Urban
  Sharing, GBFS 2.3), 1,182 bikes (460 e-bikes) at 252 stations, 250 renting; each station links
  `oslobysykkel://stations/<id>`. Its winter break, if any, is to be checked on the day it comes on. Id
  `oslo_bysykkel_no_oslo`, in Oslo's scooter town.

In all, about 7,500 bikes. **Luxembourg** comes into data/countries.json with vel'OH!'s feed, as the Netherlands came with
OV-fiets': the catalog check refuses a country whose catalog lists no system, and neither app needs it before then (both
name a country in the phone's language, and a country without an anchor has its total on its town). The entry to add
then, after the Netherlands', with data/luxembourgish-scooter-feeds.json:

```json
{
  "code": "LU",
  "continent": "europe",
  "catalog": "data/luxembourgish-scooter-feeds.json",
  "source": "luxembourg",
  "names": { "en": "Luxembourg", "de": "Luxemburg", "fr": "Luxembourg", "it": "Lussemburgo", "nl": "Luxemburg", "nb": "Luxembourg", "pt": "Luxemburgo", "es": "Luxemburgo", "is": "Lúxemborg" },
  "searchWords": ["luxembourg", "luxemburg", "lussemburgo", "luxemburgo", "luxemborg", "letzebuerg"],
  "anchor": [49.61, 6.13],
  "anchorNote": "At the City of Luxembourg, in the country's south: all of vel'OH!'s stations are in and around it, and Luxembourg has no scooters on the map.",
  "credits": {
    "attribution": "Luxembourg: vel'OH! GBFS (JCDecaux)"
  }
}
```

### Held for the next release: Metro Bike Share (Desk [713])

Switched on on 15 December 2026, with both apps' 1.5.10 live ("Then: the eight docked shares of 1.5.10" below, with
the counts of that day). What follows is the hold as written on 13 December.

The user said yes to Desk [713] on 13 December 2026: Los Angeles's docked bike share, a brand the apps don't know,
goes in the Indego way. Its entry in data/providers.json (`metro_bike_share`, `bikesOnly`, initials Mt, green
#40851e, App Store 1121738367, `com.bicycletransit.MetroBikeShare`) is in from that day; its feed is held until both
apps' release with it is live, then goes in data/american-scooter-feeds.json in one push. Read at about 20:30 UTC on
13 December 2026:

- **Feed:** `https://gbfs.bcycle.com/bcycle_lametro/gbfs.json` (GBFS 1.1, BCycle's system, as Indego's; no licence
  stated), feed base `https://gbfs.bcycle.com/1/bcycle_lametro/`. 1,512 bikes at 225 stations, 221 renting, from
  Santa Monica and the beach at Dockweiler to downtown and North Hollywood. Its rental_apps name the BCycle app, and
  each station links www.bcycle.com/applink, which redirects to revolutionbts.com, so no link is taken and Open in
  opens the Metro Bike Share app's store page; bikeshare.metro.net/app links that app on both stores.
- **Entry:** id `metro_bike_share_us_los_angeles`, city Los Angeles, region CA, time zone America/Los_Angeles,
  center Los Angeles's (34.0522, -118.2437), `bikesOnly` and `dockedBikes`. Box, the stations' spread plus about
  500 m: south 33.924, north 34.1822, west -118.4968, east -118.22. Its 4 stations in Santa Monica (58 bikes that day)
  fall in that town's box too; Culver City has none.
- **Asked for:** Los Angeles 231 times and Santa Monica 67 in the week to 13 December 2026.
- **Use counter:** its row is in "Rental taps by new brand" (Feature use, panel 4) from the same day, 0 until the
  release and the feed.

### Held for the next release: the seven docked shares of Desk [716]

Switched on on 15 December 2026, with both apps' 1.5.10 live ("Then: the eight docked shares of 1.5.10" below, with
the counts of that day). What follows is the hold as written on 13 December.

The user answered Desk [716] "All seven" on 13 December 2026: seven docked bike shares in towns asked for 10 times or
more, brands the apps don't know, go in as Metro Bike Share does. Their entries in data/providers.json are in from that
day; their feeds are held until both apps' release with them is live, then go in their countries' catalogs in one push,
with Metro Bike Share's. Each is `bikesOnly` and `dockedBikes` (HSL's `bikeStations` instead, below), and its row is in
"Rental taps by new brand" (Feature use, panel 4), 0 until then. Read at about 20:15 UTC on 13 December 2026; asked
for in the week to 13 December, from docs/coverage-gaps.md.

| Brand (key, initials, colour) | App (App Store, Google Play) | Feed | That evening | Planned entry and box (stations' spread plus about 500 m) |
| --- | --- | --- | --- | --- |
| Tugo (`tugo`, Tg, #216093, its logo's) | PBSC, which tugobikeshare.com links: 557237724, `pbsc.bikes` | `https://tucson.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, GBFS 3.0, with vehicle types | 240 bikes at 40 stations, all renting | `tugo_us_tucson`, Tucson, America/Phoenix; S 32.1982, N 32.2481, W -111.0118, E -110.9133. Tucson 40 |
| Lundahoj (`lundahoj`, Lu, #bc591f from its icon's #ea6e26) | Lundahoj Official: 1614408734, `com.jcdecaux.vls.lund` | `https://api.cyclocity.fr/contracts/lund/gbfs/v3/gbfs.json`, GBFS 3.0, JCDecaux's open licence | 326 bikes at 25 stations, 24 renting; one station at 0, 0, which the box leaves out | `lundahoj_se_lund`, Lund, Europe/Stockholm; S 55.6859, N 55.7213, W 13.1644, E 13.2257. Lund 37 |
| Bublr Bikes (`bublr`, Bl, #127fa3 from its logo's #1ab7ea) | BCycle, which its feed and bublrbikes.org name: 371185597, `com.bcycle` | `https://gbfs.bcycle.com/bcycle_bublr/gbfs.json`, GBFS 1.1, feed base `https://gbfs.bcycle.com/1/bcycle_bublr/`, as Indego's | 749 bikes at 165 stations, all renting; its applink stations redirect, so no link | `bublr_us_milwaukee`, Milwaukee, America/Chicago; S 42.9837, N 43.1046, W -88.0496, E -87.8660. Milwaukee 23 |
| Careem BIKE (`careem_bike`, Ca, #00493e, its icon's dark green) | Careem: 592978487, `com.careem.acma`; stations link `careem://bike.careem.com/station?id=` | `https://careem.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, GBFS 3.0, with vehicle types | 1,730 e-bikes at 227 stations, all renting, in Dubai alone | `careem_bike_ae_dubai`, Dubai, Asia/Dubai; S 24.8446, N 25.3124, W 55.1225, E 55.4820. Dubai 11 |
| HSL city bikes (`hsl_city_bikes`, HS, #0179c8 from the HSL app's #017ac9) | HSL: 1340229182, `fi.hsl.app` (sign-up; a bike is unlocked at its station) | `https://gbfs.theta.fifteen.eu/gbfs/2.2/helsinki/en/gbfs.json`, GBFS 2.2, Fifteen's, ODbL, with each bike in free_bike_status, as Mobi's | none at its 456 stations: its season is 1 April to 31 October, and Vantaa's is suspended for 2026 to 2028 | `hsl_city_bikes_fi_helsinki`, Helsinki and Espoo, Europe/Helsinki, `bikeStations` as Mobi's; S 60.1430, N 60.2853, W 24.7123, E 25.1684. Helsinki 110 |
| Malmö by bike (`malmo_by_bike`, Ma, #003f24, its icon's) | Malmö by bike: 1087062544, `com.smartbikeapp.malmo` | no GBFS: `https://rider.api.urbansharing.com/systems/bmo-malmo/dock-groups`, the list its site's map reads, read by `urbanSharingDockGroups` (src/lib/urbanSharingDockGroups.ts) | 819 bikes at 95 stations active and online; 4 more in "testing", depots and a test rig, left out | `malmo_by_bike_se_malmo`, Malmö, Europe/Stockholm, `urbanSharingDockGroups`; S 55.5444, N 55.6212, W 12.9065, E 13.0600. Malmö 85 |
| Le Vélo par TBM (`le_velo_tbm`, LV, #e2007a, infotbm.com's for Le Vélo) | TBM mobilités, which unlocks a bike from the phone: 1492096341, `com.infotbm.tbm` | Bordeaux Métropole's open dataset `ci_vcub_p`, Licence Ouverte: `https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets/ci_vcub_p/exports/json?select=ident,nom,etat,nbplaces,nbvelos,nbelec,nbclassiq,mdate,geo_point_2d`, read by `bordeauxVcub` (src/lib/bordeauxVcub.ts); its GBFS is Mecatran's, with a key in the address | 1,637 bikes, 609 electric, at 220 stations, 2 in maintenance | `le_velo_tbm_fr_bordeaux`, Bordeaux, Europe/Paris, `bordeauxVcub`; S 44.7772, N 44.9023, W -0.6661, E -0.5042, with Mérignac, Talence, Pessac and Bègles. Bordeaux 36 |

At switch-on, beside the entries: DATA_SOURCES.md names each source and its licence (JCDecaux's for Lund, the ODbL for
HSL's, the Licence Ouverte for Bordeaux's, and Urban Sharing's rider API, which states none), and the countries'
attributions in data/countries.json take those that ask for one; `npm run check:catalogs` reads the two readers' sources
as the cache does (scripts/check-french-feeds.mjs). Both readers count an answer whose shape they don't know, which
"ScootRadar source changed shape" reports (docs/OBSERVABILITY.md); their tests read a saved sample of each.

## Switched on: the held bike feeds

The providers release 1.5.5 knows, whose feeds waited for it (above), were switched on in three pushes on the evening of
2 December 2026, once both apps' 1.5.5 were live: iPhone 1.5.5 in the App Store from 16:55 UTC, Android 1.5.5 on Google
Play from about 00:10 UTC. Each entry is a feed of bikes alone (`bikesOnly`): `dockedBikes` where its station status
counts bikes its vehicle feed doesn't list, `bikeStations` where its vehicle feed lists its bikes with their stations
(Donkey Republic's, Swabi's, Mobi's, nextbike's and Call a Bike's). Each area is a bike area of the scooter town of its
name, in or past that town's box, or a town of bikes alone, new or shared with one already there: Paris with Dott's and
Voi's, Barcelona with Lime's, Gent and Region Hovedstaden with Dott's. Each box is the stations' spread plus about
500 m, strays left out. The website shows them once the deploy is done. The live apps know the providers, and ask the
API wherever the map is, so with Bikes chosen these bikes reach their maps; the new towns of bikes alone, and the bike
areas past a scooter town's box, are in neither app's coverage or search until the next build of each.

### First push: the docked shares and the others

37 systems of 24 providers, read live at 18:47 UTC: 105,744 bikes (28,578 e-bikes) at 18,559 stations, counted as the
cache counts them, a docked share's at its installed and renting stations and a vehicle feed's neither disabled nor
reserved, within the areas.

| Provider | Systems | Towns | Bikes | Stations |
| --- | ---: | --- | ---: | ---: |
| Vélib' | 1 | Paris (shared) | 18,532 | 1,521 |
| Donkey Republic | 12 | København, Aarhus, Hannover, Kiel, Regensburg, Antwerpen, Mechelen, Sint-Niklaas, Helsinki, Turku; Gent and Region Hovedstaden (shared); Straubing, Landshut, Rendsburg, Eckernförde, Plön, Schleswig, Zele, Westhoek, Store Heddinge (new) | 9,888 | 5,963 |
| Santander Cycles | 1 | London | 8,472 | 795 |
| Bike Share Toronto | 1 | Toronto (new) | 6,975 | 1,076 |
| Bike Itaú | 3 | Rio de Janeiro, São Paulo, Santiago | 6,360 | 842 |
| BiciMAD | 1 | Madrid (new) | 5,456 | 679 |
| BikeMi | 1 | Milano | 4,356 | 319 |
| Bicing | 1 | Barcelona (shared) | 4,096 | 543 |
| MEVO | 1 | Gdańsk / Gdynia / Sopot, Pruszcz Gdański, Tczew; Kartuzy, Władysławowo (new) | 4,092 | 837 |
| Velo Antwerpen | 1 | Antwerpen | 3,910 | 322 |
| Villo! | 1 | Bruxelles | 3,754 | 344 |
| Ecobici | 1 | Ciudad de México (new) | 3,692 | 677 |
| MiBici | 1 | Guadalajara (new) | 2,977 | 470 |
| VélôToulouse | 1 | Toulouse (new) | 2,790 | 454 |
| Vélo'v | 1 | Lyon | 2,596 | 457 |
| MOL Bubi | 1 | Budapest | 2,583 | 852 |
| BIXI | 1 | Montréal | 2,387 | 261 |
| Sevici | 1 | Sevilla (new) | 2,351 | 236 |
| Indego | 1 | Philadelphia (new) | 2,055 | 325 |
| Mobi by Rogers | 1 | Vancouver | 1,994 | 262 |
| Valenbisi | 1 | València (new) | 1,990 | 275 |
| V'lille | 1 | Lille Métropole, Roubaix | 1,963 | 267 |
| Tembici | 1 | Bogotá (new) | 1,585 | 256 |
| Swabi | 1 | Augsburg | 890 | 526 |
| **All** | **37** | **51 areas, 20 new towns of bikes alone** | **105,744** | **18,559** |

- **Past a scooter town's box:** Lyon, Roubaix, Regensburg, Kiel, Antwerpen, Mechelen, Sint-Niklaas, København,
  Gdańsk / Gdynia / Sopot, Pruszcz Gdański, Tczew, Budapest, Montréal (whose scooter box doesn't hold BIXI's middle),
  Vancouver and Rio de Janeiro, each with the town no wider than 150 km (`SCOOTER_TOWN_BIKE_BOUNDS`). Their bikes count
  in that town's totals.
- **Generated catalogs.** `npm run generate:providers` adds them to the iPhone app's catalog: 98 towns of bikes alone
  where there were 78, and 410 bike area boxes where there were 359 (Android's is made at its build).
- **Strays left out**, by the boxes: Vélo'v's "PLATINE PLAISIR BEE" in Plaisir (Yvelines), 387 km off; VélôToulouse's
  workshop terminal, 25 km off; Sevici's workshop and two of BIXI's stations at 0° 0°; Indego's "Philadelphia
  Marathon", 6 km off and empty; Bike Itaú Santiago's two "Galpon" stations at Madrid's and São Paulo's coordinates and
  Tembici Bogotá's "Calle 13 - 316" at São Paulo's, 198 bikes each, and its "Calle 13 - 320", 198 more 3.7 km west of
  Bogotá's box, a depot by its count; and 167 of Donkey's Helsinki bikes at a station its list doesn't give, east of the
  box.
- **Outlying stations left out:** Donkey Antwerp's 102 in the province's villages (Essen, Malle, Booischot,
  Heist-op-den-Berg and others; 280 bikes) beyond its four towns' boxes, MEVO's 43 in small towns around the Tricity
  (109 bikes), Donkey Kiel's 8 in Owschlag, Brekendorf and Osterby (29), Donkey Schleswig's 5 in Süderbrarup and
  Maasholm (22) and Donkey Regensburg's one in Miltach (4). Each would be a town of bikes alone of a few stations.
- **Not added:** BA Ecobici, since Argentina has no catalog (no data/*-scooter-feeds.json). Of Donkey's other systems,
  33 were empty that evening (Aalborg, Odense, Malmö, Budapest, Reykjavik, Plymouth and others) and the rest had a few
  bikes each (Worthing 29, Milton Park 22, Ochtrup 15, Augsburg 12, Valenciennes 7, the same 4 in Oxford's and eleven
  Cotswold systems); its Dutch and Liechtenstein systems have no catalog, and its six Swiss ones (Geneva, Thun and
  others) were left until 3 December 2026 ("Then: nextbike and Donkey in Switzerland"). Its systems of Bamberg, Regensburg, Regensburg-Straubing, Kelheim, Ergolding, Neutraubling
  and Obertraubling are views of Bayern Komplett's 273 bikes, read once through `bayern_komplett`, and `kielsmile` one of
  Kiel's.

### Second push: nextbike and Call a Bike

83 systems of the two providers, read live between 19:06 and 19:14 UTC: 70,652 bikes (10,873 e-bikes) at 14,866
stations in 202 areas, counted as the cache counts them, a bike at its station or free, neither disabled nor reserved,
within the areas, and nextbike's few vehicles of another kind (a scooter on Usedom, an "other" in Offenburg) left out.

| Provider | Systems | Towns | Bikes | Stations |
| --- | ---: | --- | ---: | ---: |
| nextbike, Germany | 36 | Berlin, Köln, Nürnberg, Leipzig, Hannover, Düsseldorf and 12 more; München, Bonn, Bremen, Mainz, Freiburg im Breisgau and 15 more past their boxes; 31 new (Usedom, Gießen, Marburg, Offenburg, Soest, Greifswald and others) | 33,672 | 5,825 |
| nextbike, Poland | 2 | Wrocław, Katowice / Chorzów, Gliwice, Zabrze, Tychy and 3 more past their boxes; 14 new (Sosnowiec, Dąbrowa Górnicza, Ruda Śląska and others) | 7,921 | 1,157 |
| nextbike, Austria | 6 | Wien, Innsbruck, Linz, Klagenfurt, Wiener Neustadt, Korneuburg; Wien and Mödling past their boxes; St. Pölten, Kufstein, Krems an der Donau, Tulln an der Donau, Amstetten (new) | 5,908 | 640 |
| Call a Bike, Germany | 1 | Berlin, Frankfurt, München, Köln, Darmstadt, Potsdam; Crailsheim (new) | 5,727 | 1,655 |
| nextbike, Czechia | 12 | Ostrava and Brno past their boxes; 17 new (Praha, Mladá Boleslav, Hradec Králové, Beroun, Přerov, Zlín and others) | 4,681 | 3,192 |
| nextbike, Spain | 10 | Barcelona (shared); 30 new (Palma, León, Las Palmas de Gran Canaria, Logroño, Santander, Bilbao and its neighbours, and Barcelona's) | 4,511 | 715 |
| nextbike, Croatia | 2 | 7 new (Zagreb, Split and five by Split) | 3,178 | 292 |
| nextbike, Sweden | 1 | Göteborg | 1,402 | 141 |
| nextbike, Cyprus | 1 | Paphos; Limassol and Nicosia past their boxes; Larnaca, Ayia Napa, Protaras (new) | 917 | 316 |
| nextbike, France | 3 | Conflans-Sainte-Honorine past its box; 8 new (Mulhouse and four of its neighbours, Strasbourg, Cergy, Pontoise) | 825 | 123 |
| nextbike, Slovakia | 3 | Bratislava past its box; Žilina, Senec (new) | 607 | 509 |
| nextbike, Slovenia | 2 | Ljubljana past its box; Celje and five more (new) | 536 | 141 |
| nextbike, Italy | 2 | Bergamo; Senigallia (new) | 522 | 96 |
| nextbike, Portugal | 1 | Barcelos (new) | 165 | 41 |
| nextbike, Belgium | 1 | Bruxelles, past its box | 80 | 23 |
| **All** | **83** | **202 areas, 126 new towns of bikes alone** | **70,652** | **14,866** |

- **Boxes that hold a neighbour's middle:** MVG Rad's München holds Germering's, Fürstenfeldbruck's, Dachau's and
  Unterschleißheim's, as Vélib's Paris holds its neighbours', and Mulhouse's holds Riedisheim's; each keeps its own
  area too, by its stations.
- **Generated catalogs.** 224 towns of bikes alone where there were 98, and 612 bike area boxes where there were 410.
- **Pace.** nextbike serves its 82 systems' feeds from one host, gbfs.nextbike.net, so the cache spaces its requests
  there 150 ms apart, as it does Dott's and NRW's (server/scooter-cache.ts), beside its limit of two at a time a host.
- **Left out by the boxes:** 377 stations (1,173 bikes) beyond their system's towns: the villages around Brussels on
  nextbike's Belgian system (Galmaarden, Herne, Londerzeel, Kampenhout and others: 45 stations, 159 bikes), the GZM
  metropolis's outskirts (57, 151), Lower Austria's villages (49, 52), Freiburg's, Bonn's, Strasbourg's, the Ortenau's,
  Celje's and Ljubljana's surroundings, and a few strays: Call a Bike's stations in Halle and Magdeburg, 110 to 131 km from its nearest town,
  and one of nextbike's Achim system, "HighQ Developer", in Freiburg, 562 km off.
- **Not added:** nextbike's other 127 systems, read between 19:50 and 20:05 UTC: 42 no longer served (404; 23 Polish,
  Warsaw's Veturilo among them, 16 Czech, 2 British, 1 Croatian), 22 empty, and 59 with fewer than 100 bikes each
  (2,424 in all), but four: MOBIbike in Dresden (1,752 bikes), left with Dresden's other work; nextbike Switzerland
  (1,246) and invia BikeShare in Chur (314), left as Donkey's Swiss systems were until 3 December 2026 ("Then: nextbike
  and Donkey in Switzerland"); and MV-Rad (382), spread across Mecklenburg-Vorpommern, whose towns are still to draw.

### Third push: HELLO CYCLING and docomo

Japan's two docked shares, one feed each on ODPT, read live at 20:00 and 20:02 UTC: 71,261 bikes at 20,157 stations
(ports) in 52 areas, counted at the installed stations in the areas, a renting one's bikes.

| Provider | Systems | Towns | Bikes | Stations |
| --- | ---: | --- | ---: | ---: |
| HELLO CYCLING | 1 | Tokyo, Osaka, Kawasaki, Yokohama, Nagoya, Kobe, Naha, Kitakyushu, Okazaki and Hiroshima past their boxes; Kyoto and Takamatsu; 23 new (Chiba, Saitama, Fujisawa, Shizuoka, Hirakata, Sakai, Funabashi, Hachioji and others) | 50,491 | 14,357 |
| docomo bike share | 1 | Tokyo, Kyoto, Kawasaki, Hiroshima and Kobe; Osaka, Nagoya, Yokohama, Sendai, Naha and Takamatsu past their boxes; 6 new (Kanazawa, Okayama, Miyazaki, Himeji, Oita, Kagoshima) | 20,770 | 5,800 |
| **All** | **2** | **52 areas, 29 new towns of bikes alone** | **71,261** | **20,157** |

- **E-bikes.** HELLO CYCLING's are all e-bikes, its one type. docomo's feed names no type, and its bikes
  counted as pedal bikes until 21 December 2026; it rents e-bikes alone (docomo-cycle.jp, NOLL's guide and prices), so
  its entry says `untypedEbikes`.
- **Its name** is NOLL since 24 November 2026 (docomo-cycle.jp and its app in the stores; the same accounts and
  bikes), and the catalog's since 23 December; its feed still says docomo. An app shows the new name from its next
  release, as the live catalog leaves the names of the brands it was built with alone.
- **docomo's prices** aren't on the map: its feed lists no plan (`system_pricing_plans` answers 404 on 22 December
  2026), and it charges by blocks, ¥165 per 30 minutes or ¥99 per 10, which a card can't show as an unlock fee and a
  minute price. So nothing on the map changes on 5 January 2027 at 10:00 Japan time, when Tokyo, Yokohama, Kawasaki
  and Sendai take the ride fares Hiroshima (24 November 2026) and Osaka (1 December) already have
  ([docomo, 17 December 2026](https://docomo-cycle.jp/tokyo/information/2026-12-17/)); the Yokohama guide gives both.
- **Generated catalogs.** 253 towns of bikes alone where there were 224, and 664 bike area boxes where there were 612.
- **Left out by the boxes:** HELLO CYCLING's 1,570 ports (3,750 bikes) beyond its 35 areas, in some 80 places across
  Japan (Ikeda, Yao, Shōdoshima, Okinawa beyond Naha, Sagamihara, Azumino, Yamaguchi, Mito and others), and docomo's
  404 stations (1,029 bikes) beyond its 17 (Niigata, Kawachinagano, Fukui and others). Each would be a town or area of
  its own to draw.

### Then: Lime Kortrijk

Lime's e-bikes in Kortrijk, from its public feed (`lime_be_kortrijk`,
`https://data.lime.bike/api/partners/v2/gbfs/kortrijk/gbfs.json`, GBFS 2.2), `bikesOnly` and `bikeStations` as Lime's
Paris and Nice. Read at 23:54 UTC on 2 December 2026, its data a second old: 232 e-bikes, 225 of them parked at 483
"City Bike Racks" (virtual stations, 2,448 places) and 7 free, and no scooter. Lime's own Kortrijk region in its rider
map held no scooter in October (docs/lime-app-map.md), so no Lime town covered it. The box is the racks' spread plus
about 500 m, Rollegem and Kooigem in it, so it is a bike area of Kortrijk, Hoppy's scooter town, past that town's box
to the south and east: 665 bike area boxes in the generated catalogs. Lime Brussels's feed listed 2 vehicles at its
2,134 racks the same night, so it is left out.

Lime's feeds for Nogent-sur-Marne (`nogent`, 118 e-bikes) and Les Lilas (`leslilas`, 25) are not added: at 00:25 UTC
on 3 December 2026 Lime Paris's feed, on the map as `lime_fr_paris`, listed 118 bikes in Nogent's spread and 28 in
Les Lilas's under other ids, so they would show each bike twice.

### Not added: Bird Barcelona

Bird's e-bikes in Barcelona, from its public feed (`https://mds.bird.co/gbfs/v2/public/barcelona/gbfs.json`, GBFS
2.3), whose stations file their vehicles under its scooter type (docs/portuguese-spanish-icelandic-scooter-feeds.md,
"Vehicle types"). Read on 3 December 2026 at 00:02 UTC, then at 12:30 and 12:45 UTC (13:30 and 13:45 in Barcelona),
either side of one of the feed's 15-minute updates. At 12:30 its vehicle status listed 248 e-bikes of its one bicycle
type, 150 rentable and 98 disabled, none at a station; its 3,587 virtual stations held 463 vehicles, all of the scooter
type, and 105 of the 150 rentable e-bikes stood within 20 m of one of them.

- **Not ridden.** Its ids change at each update, so the bikes were matched by place. From 12:30 to 12:45 no e-bike
  stood anywhere new: 244 of the 248 had not moved and 4 (1 rentable) left the list. From 00:02 to 12:30, 242 of 263
  stayed within 50 m and 6 stood somewhere new. The stations' counts moved by 5 in the quarter hour: 2 vehicles left
  and 3 arrived.
- **Not clean either way.** A `bikesOnly` entry would read the vehicle status alone, without counting a bike twice or
  showing a scooter, but would show about 150 bikes nobody rode. Reading the stations too would count most of those
  bikes twice and show the rest as scooters. So it stays out, as Beryl's dormant schemes do. Barcelona's bikes on the
  map are Bicing's, nextbike's and Lime's.

### Then: Blue-bike

Blue-bike's stations in Belgium as a docked share (`bluebike_be_belgium`, `https://api.delijn.be/gbfs/gbfs.json`),
`bikesOnly` and `dockedBikes`, once the user said to show it (Desk [542], 3 December 2026). Read at 00:51 UTC on
3 December: 3,535 bikes at 336 stations, all installed and renting, its one type a bicycle without assistance.

- **Old station times.** 70 stations, 1,882 of the bikes among them, Gent-Sint-Pieters, Leuven, Brugge, Oostende and
  Antwerpen-Centraal's, last reported between 2023 and 2025. Their counts are live all the same: between reads at
  00:27 and 00:51 UTC, 2 of those 70 changed their count, with the same old times, where none of the other 266 did. So
  the reader keeps them, as it keeps every docked share's stations, without reading `last_reported`. Lyft's Portland
  (310 of 312 stations) and Chicago (900 of 2,085, its public racks) have such old times too, so a rule on them would
  empty Portland.
- **Places to return.** Blue-bike gives each station's capacity as its free docks (257 of its 266 recent stations,
  and all 70 others; all 338 on 24 December), so its bikes are taken off them since then (`docksHoldBikes`): until then
  the card's places to return were the station's size. A bike goes back where it was taken in any case, but in Gent's and Leuven's transport regions and at Brussels Airport.
- **Towns.** 33 areas, each its stations' spread plus about 500 m: 13 in the towns that already held its stations
  (Gent, Antwerpen, Mechelen, Bruxelles with Brussels Airport past its box, Oostende, Kortrijk, Sint-Niklaas, Zele
  with Lokeren, Mons, Namur, Liège, Blankenberge and Westhoek's De Panne), and 20 new towns of bikes alone, where its
  stations 2.5 km or less apart held 20 bikes or more: Leuven (with Heverlee, Herent and Wijgmaal), Hasselt, Deinze,
  Brugge, Geel, Vilvoorde, Aarschot, Diest, Roeselare, Tienen, Lier, Mol, Nazareth, Dendermonde, Eeklo, Halle,
  Aalst, Herentals, Aalter and Wetteren. 2,573 bikes at 189 stations in them, read by the cache's reader. The
  generated catalogs have 273 towns of bikes alone where they had 253, and 698 bike area boxes where they had 665.
- **Left out by the boxes:** 148 stations with 969 bikes in 131 places, none of them with 20 bikes (Waregem,
  Oudenaarde, Knokke, Gavere and Lochristi had 18 or 19, most others 5 to 10, at a village's railway station).
  Each would be a town or area of its own to draw.

### Then: OV-fiets

NS's OV-fiets as a docked share (`ns_ov_fiets`, `https://gbfs.openov.nl/ovfiets/gbfs.json`), `bikesOnly` and
`dockedBikes`, the other answer of [542] (3 December 2026), in the Netherlands, a country of bikes alone: its catalog,
data/dutch-scooter-feeds.json, has this one feed and no scooter. Read at 01:31 UTC on 3 December: 13,861 bikes at 291
stations, all installed and renting, 287 of them reported within the hour.

- **Its feed.** openOV's copy, GBFS 1.0 with no version given, licensed CC BY-SA 3.0 NL (its system information). It
  writes its time as `last_update`, not `last_updated`, which the reader now reads as it reads Vélib's
  `lastUpdatedOther` (`dockedStatusTime`), and its discovery lists its feeds over plain http. The host answers on
  https with a valid certificate, so the catalog has the https discovery, and a feed it lists over http on the
  discovery's own host is read over https (`trustedFeedUrl`); none of the other 462 discoveries read that night
  listed a feed over http.
- **Big stations.** 13 stations held more than 300 bikes, Utrecht Centraal Stationsplein 863, Den Haag Centraal 662
  and Rotterdam Centraal 529: the most a station may hold (`STATION_MAX_BIKES`, which bounds a malformed count) is
  2,000 where it was 300, which had dropped them.
- **Towns.** 76 towns of bikes alone, each its stations' spread plus about 500 m: its stations 2.5 km or less apart,
  named by the station with the most bikes and joined by that name (Amsterdam's Centraal, Amstel, Zuid, Sloterdijk and
  Bijlmer ArenA are one town, 11 km across), where they held 20 bikes or more, as Blue-bike's. 12,907 bikes at 168
  stations, read by the cache's reader. Kerkrade's one station is in Aachen's box, but a town of bikes alone is held
  only by its own country's scooter towns. The generated catalogs have 349 towns of bikes alone where they had 273,
  and 774 bike area boxes where they had 698.
- **Left out by the boxes:** 123 stations with 954 bikes in 116 places, none with 20 (Barneveld Noord 19, Heiloo and
  't Harde 17, Rijswijk, Heemstede-Aerdenhout and Dronten 16, most others fewer than 10).
- **What a rider sees.** With Scooters chosen in one of these towns, the dock says there are no scooters but bikes and
  offers them, as in Paris; elsewhere in the Netherlands, it says there is no scooter data and names the nearest
  towns. The landing page lists the countries with scooter towns only, so not the Netherlands, and the counts of
  towns and countries in its title and the map's coverage card are the scooter towns' as before. Its credit is a line
  of its own, "NL: OV-fiets · openOV · CC BY-SA 3.0"; since NS's own list is read first, "NL: OV-fiets · NS" and
  "NL: OV-fiets fallback · openOV · CC BY-SA 3.0" (18 December 2026). The apps know the country from the version after 1.5.5.

With a Dutch catalog, Cooltra's (felyx's) and Check's e-bikes, and Lime's Dutch towns (docs/lime-app-map.md), are each
an entry in it; felyx and Check, held for the release after 1.5.7, are in it since 8 December 2026 ("Then: the seven
brands of 1.5.8").

### Then: nextbike and Donkey in Switzerland

Seven station feeds of two providers the apps know since 1.5.5, in Switzerland, switched on on the website alone on
3 December 2026, so that 1.5.6 stays as built: nextbike's `nextbike_ch` ("nextbike Switzerland", Luzern and around)
and `nextbike_ms` (invia BikeShare in Chur), and Donkey Republic's Geneva, Neuchâtel, Thun, Yverdon-les-Bains and
Kreuzlingen systems, each its operator's own public GBFS feed as in the other countries. Read at about 03:00 UTC.

- **Why Switzerland's rule changed.** Its bikes alone came only from PubliBike's station list (`velospotStations`),
  as its open data, sharedmobility.ch, gives the other operators' bikes. It lists neither nextbike nor Donkey (the
  cache reads its Bird, Bolt, Dott, Lime and Voi systems), so their bikes were in no feed of ours. A Swiss system of
  bikes alone may now be a public feed too, but not a rider map, whose operators' bikes the open data gives
  (`bikesOnlyProblem` in scripts/country-catalog.mjs).
- **Entries.** `nextbike_ch_ch`, `nextbike_ch_ms`, `donkey_ch_geneva`, `donkey_ch_neuchatel`, `donkey_ch_thun`,
  `donkey_ch_yverdon` and `donkey_ch_kreuzlingen` in data/swiss-scooter-feeds.json, `bikesOnly` and `bikeStations`,
  read by the cache's nextbike and Donkey readers like their systems elsewhere, at the pace of the Swiss catalog's
  other feeds (`switzerland`, not the open data's `SCOOTER_ALWAYS_FAST`).
- **Towns.** 15 towns of bikes alone, none in a Swiss scooter area. Each is its stations' spread plus about 500 m,
  where they held 20 bikes or more. Donkey's are one town each, its stations 2.5 km or less apart: Genève 1,344 bikes
  at 481 stations across the canton, Neuchâtel 276 (Vaumarcus to Cressier, along the lake), Thun 236,
  Yverdon-les-Bains 141 and Kreuzlingen 64. nextbike Switzerland's stations, 2.5 km apart, run from Stans to Hochdorf,
  so each counts in its nearest town within 8 km: Luzern 698, Stans 148, Sursee 130, Hochdorf 85, Sarnen 62, Sempach
  61, Wolhusen 33 and Altdorf 32. invia's: Chur 262 and Landquart 53. The generated catalogs have 364 towns of bikes
  alone where 1.5.6 has 349.
- **Left out by the boxes:** 16 bikes: Donkey Neuchâtel's 6 and Geneva's 5 (EPI La Combe), and nextbike's 5 more than
  8 km from a town. Not added: Donkey Sion (empty), EPFL's 4 bikes in Lausanne and MV-Rad (above).
- **What a rider sees.** On the website, the stations with Bikes chosen, and with Scooters chosen in one of these
  towns the dock offers its bikes, as in Paris. The apps from 1.5.5 show the stations from the API wherever the map
  is; the towns come up in their search, and their bike areas in their provider list, from the release after 1.5.6.

### Then: Donkey in the Netherlands

Four station feeds of Donkey Republic, a provider the apps know since 1.5.5, in the Netherlands, which has had a
catalog since OV-fiets (above): switched on on 6 December 2026, after a new pass over MobilityData's registry for the
systems of the providers the apps know that the catalogs don't read (below). Read at 19:28 UTC, and at 19:42 UTC
through the cache's reader: 2,150 bikes, 2,010 of them at their stations, at 1,374 stations in 20 areas.

- **Entries.** `donkey_nl_den_haag` (Donkey's `donkey_den_haag`, 874 bikes at 702 stations), `donkey_nl_dordrecht`
  (`donkey_gorinchem`, 698 at 321), `donkey_nl_leiden` (`donkey_katwijk`, 373 at 329) and `donkey_nl_amsterdam`
  (`donkey_am`, 205 at 22) in data/dutch-scooter-feeds.json, `bikesOnly` and `bikeStations`, as Donkey's elsewhere.
  `donkey_dordrecht`, `donkey_gorinchem` and `donkey_qbuzz` are three views of one fleet of 747 bikes: Gorinchem's
  lists 327 stations, the other two 201 of them, so it is the one read. A bike at a station its view doesn't list
  is shown as a free one, where it is (43 in Gorinchem's view, 27 in Amsterdam's).
- **Towns.** Each station and bike is in the place PDOK's Locatieserver names for it (its woonplaats, asked once for
  the 1,757 places, to draw the boxes), and a place with 20 bikes or 15 stations is a town, its box their spread plus
  about 500 m. Seven are OV-fiets' towns too: Den Haag, Delft, Zoetermeer, Dordrecht, Leiden, Gouda and Amsterdam.
  Thirteen are new towns of bikes alone: Rijswijk, Voorburg and Leidschendam by Den Haag; Gorinchem, Sliedrecht,
  Zwijndrecht, Hardinxveld-Giessendam, Papendrecht and Hendrik-Ido-Ambacht along the Merwede; Katwijk (with Rijnsburg
  and Valkenburg, of its municipality), Oegstgeest and Waddinxveen; and Diemen. Den Haag's box holds Rijswijk's and
  Voorburg's middles, as München's holds its neighbours'. By town at 19:42 UTC, as the totals count them: Den Haag
  526, Dordrecht 334, Amsterdam 184, Leiden 160, Gorinchem 127, Gouda 108, Voorburg 108, Sliedrecht 95, Rijswijk 94,
  Delft 82, Katwijk 44, Oegstgeest 44, Zwijndrecht 43, Leidschendam 40, Hardinxveld-Giessendam 39, Papendrecht 34,
  Hendrik-Ido-Ambacht 26, Zoetermeer 24, Diemen 21 and Waddinxveen 17. The generated catalogs have 377 towns of bikes
  alone where they had 364.
- **Left out by the boxes:** about 170 bikes and 100 stations in some fifty villages, none with 20 bikes or 15
  stations: Voorschoten 13 bikes, Leerdam 12, Halfweg 11, Lisse 9, Noordwijk 8 at 11 stations, and others across the
  Alblasserwaard, the Krimpenerwaard and the Bollenstreek.
- **Not added:** Donkey's Rivierenland (34 bikes: Geldermalsen 16, Zaltbommel 7, Culemborg 6, Tiel 3); its Rotterdam,
  Rotterdam/Den Haag, Utrecht, Utrechtse Heuvelrug and Liechtenstein systems, empty.
- **Credit.** The Netherlands' attribution names Donkey Republic's GBFS beside OV-fiets'.
- **What a rider sees.** On the website, the stations and bikes with Bikes chosen, and with Scooters chosen in one of
  these towns the dock offers its bikes. The apps know Donkey since 1.5.5 and ask the API wherever the map is, so its
  bikes and stations reach their maps with Bikes chosen; the thirteen new towns come up in their search and coverage
  from the next build of each.

The rest of that pass, 6 December 2026: of the registry's 1,287 systems, 920 are at an address no catalog reads, 137
of them on the hosts of providers the apps know apart from nextbike's (Donkey 75, Dott 28, Lime 20, Pony 3, Voi 2 and
others). Besides Donkey's Dutch systems, none is a gap of bikes: Voi's Antwerpen, Dott's Heilbronn, Friedrichshafen and
Bourgoin-Jallieu and Lime's Sophia Antipolis, Paris-Saclay, Antony and Sceaux are read from the rider maps; Donkey's
Bavarian and Kiel systems are views of feeds already read; Donkey's others are as on 2 December (Worthing 26, Milton
Park 24, Ochtrup 13, the Cotswolds' 4). Lyft's Denver feed (`den`) lists 2,530 scooters and 200 e-bikes and was last
updated on 16 December 2024: frozen, not added. Dott's Trondheim, Malvik, Melhus, Orkanger, Skaun and Frederikssund
feeds answer 403 and Pony's three Belgian ones 401. Docked shares of brands the apps don't know, for a later release
with their providers: Oslo Bysykkel (1,167 bikes at 250 stations), Inurba's Lovélo in Rouen (698 at 127) and Verona
Bike (421 at 40). nextbike's other systems are below.

### Then: nextbike's small towns

Thirty of nextbike's systems the catalogs didn't read, switched on on 7 December 2026: the town shares of Czechia,
Croatia, Bosnia and Herzegovina, Slovenia and Germany, MV-Rad in Mecklenburg-Vorpommern, and one each in Austria,
Slovakia, Kosovo and two near València. nextbike's 125 other systems were read on 6 December (19:47 to 20:00 UTC):
46 are gone (404), 24 empty, 14 have under 20 bikes and 41 have 20 or more, 4,319 bikes in all. Read through the
cache's reader at 00:22 UTC on 7 December: 1,749 bikes at 642 stations in 36 areas.

- **Entries**, `nextbike_<country>_<nextbike's domain>` in each country's catalog, `bikesOnly` and `bikeStations`, as
  nextbike's elsewhere. By town at 00:22 UTC, as the totals count them:
  - Czechia (data/czech-scooter-feeds.json): Uherské Hradiště 97 (`tt`, with Kunovice's 16), Třebíč 87 (`tu`), Dvůr
    Králové nad Labem 73 (`tf`), Hodonín 71 (`nh`), Hranice 58 (`na`), Jičín 58 (`nt`), Otrokovice 54 (`ot`), Uničov 41
    (`nu`), Lipník nad Bečvou 30 (`lb`), Kyjov 29 (`ky`) and Litovel 29 (`nl`).
  - Croatia: Osijek 68 (`em`), Križevci 47 (`gk`), Šibenik 39 (`bc`) and Zadar 28 (`zd`).
  - Bosnia and Herzegovina: Sarajevo 55 (`ba`), Zenica 49 (`bz`) and Banja Luka 36 (`bj`).
  - Slovenia: Nova Gorica 57 (`ce`) and Zagorje ob Savi 28 (`cf`).
  - Germany: MV-Rad (`um`) in Prora 52, Pasewalk 28, Torgelow 27, Mirow 26, Lubmin 24 and Kröslin 20; AW-bike (`rh`)
    in Remagen 24 and Bad Neuenahr-Ahrweiler 21; Friedrichsdorf 35 (`ev`); Winsen (Luhe) 64 (`wd`) and Schkeuditz 37
    (`lc`), which are Hamburg's and Leipzig's bikes here (below).
  - Dornbirn 88 (`vo`), Piešťany 65 (`zu`), Pristina 84 (`gs`), and Torrent 74 (`en`) and Mislata 46 (`ad`) by
    València.
- **Towns.** nextbike's own town list (`maps.nextbike.net/maps/nextbike-live.json`) names each station's town, and a
  town with 20 bikes or 15 stations is one here, its box the stations' spread plus about 500 m without the strays
  more than 8 km from its middle. MV-Rad and AW-bike are one nextbike town each over a whole district, so their
  stations are grouped where they stand, 2.5 km apart at most, and a group is named for its place. Thirty-one are
  new towns of bikes alone (408 where there were 377). Five are towns of scooters: Sarajevo, Pristina and Dornbirn by
  their names, and Winsen (Luhe) and Schkeuditz, whose middles are in the boxes of Hamburg's and Leipzig's scooters,
  so the catalog names those towns for them (`bikesOnlyProblem`). Pristina's 84 bikes carry no station in the feed
  and are shown as free bikes, where they are.
- **Left out.** Ravne na Koroškem (`cx`, 47 bikes at 11 stations) and Šempeter pri Gorici (`ce`, 35 at 5), where no
  station rents in December; the places of MV-Rad's 46 other stations and AW-bike's 9, none with 20 bikes.
  Kunovice's stations lie in Uherské Hradiště's box and count with it. Not in this batch: Essen's Stadtlastenrad
  (`mr`, 20 cargo bikes) and the company schemes (SAP in Walldorf, Roche, Amprion, LVR, Graben).
- **The last three shares over 20 bikes**, later on 7 December, their towns with 10 bikes, read through the cache's
  reader at 10:49 UTC, 105 bikes at 41 stations: westBike in the Kreis Heinsberg (`nextbike_de_gh`, 72 bikes at 20
  stations: Geilenkirchen 17, Heinsberg 14, Hückelhoven 11, and Wegberg 17 and Erkelenz 13, whose middles are in the
  box of Mönchengladbach's scooters and which the catalog names for that town, two areas of one name as Washington's);
  Eifel e-Bike (`nextbike_de_eb`) in Euskirchen, 14 bikes at 14 stations, its other 24 bikes standing at 41 stations
  in some 26 villages of the district, none with more than 5; and nextbike Croatia (`nextbike_hr_hr`) in Vrbovec, 10
  bikes at 3 stations, and Vodnjan, 9 at 4, its other 24 bikes in nine places from Vela Luka to Suhopolje. Six new
  towns of bikes alone (486 where there were 480).
- **What a rider sees.** As the Dutch towns above: on the website now, with Bikes chosen; in the apps, which know
  nextbike, the bikes and stations wherever the map is, and the new towns in search and coverage from the next build
  of each. How often each town's map is opened is on Grafana, "Map requests by town, last 7 days"
  (scootradar-cache, panel 48).
- **Winter breaks.** nextbike takes a small town's bikes in for the winter, and its feed then answers 404 and its
  domain lists no town: Frýdek-Místek's (`nextbike_cz_ts`) from 7 December 2026, its season being 1 March to 30
  November. A system of bikes alone says its break with `seasonal`, as a scooter system (src/lib/seasonalPauses.ts):
  from the first day without bikes until the first day they are back. In it the cache's alerts stay quiet and the
  feed is not named as failed, and its failures are logged once, when they start, marked `paused`: from 7 to 13
  December 2026 Frýdek-Místek's retries, every 10 minutes, logged 144 failures a day (`collectSnapshotFeed`); bikes that are still listed are shown and counted all the same, so a break written
  too wide hides nothing. The dock tells seasons for scooters only, and a town of bikes alone carries no pause in the
  apps' catalogs: its map is empty in the break and says nothing of it.
  The Czech breaks are those of each town's page on nextbikeczech.com ("Provoz: 1. 3. – 30. 11. 2026"), read on 7
  December 2026; `until` is the day the 2026 season began, the 2027 one not being published. Frýdek-Místek 1
  December to 1 March; Dvůr Králové nad Labem 21 December to 20 March; Hranice 16 December to 15 April; Lipník nad
  Bečvou 16 December to 15 March; Uničov and Litovel 16 December to 15 May; and from 1 January Jičín and Přerov to
  1 March, Otrokovice to 2 March, Zlín to 1 April and Kyjov to 30 April. Kladno's break is 14 December to 1 March:
  its page still says "1. 3. – 31. 12. 2026", but nextbike took its bikes in on 14 December 2026 (its feed answers
  404 from 20:30 UTC, and on 15 December nextbike's map lists no town for it, the nightly catalog check naming it
  gone), as it did about 17 December 2025 by Kladno's news of 3 December 2025 ("Sdílená kola si na Kladně dají před
  Vánocemi pauzu", vasekladno.cz: back on 1 March 2026). The others of 1 January were all on nextbike's map on 15
  December. The 22 Czech systems whose period
  had ended by 7 December list no town on nextbike's map that day, and Kolín no bike. All year by their pages: Praha,
  Brno, Ostrava, Hradec Králové, Mladá Boleslav, Beroun, Krnov, Uherské Hradiště, Třebíč, Hodonín. Piešťany
  (`nextbike_sk_zu`): nextbike Slovakia ends the Trnava region's season on 15 December and names no day for the
  spring, so its break is from 16 December until `clear`, 1 May at the latest. Žilina's BikeKIA
  (`nextbike_sk_ak`, the city's with Arriva) took its bikes in at 08:00 UTC on 17 December 2026 (24 the hour
  before), and its feed answers 404 from 11:40 UTC on the 21st, nextbike's map listing no town for it; its break is
  17 December to 9 March, the day its 2026 season began after the winter break
  ([Arriva, 6 March 2026](https://arriva.sk/press/2026_03_06_ARRIVA_TS_BikeKIA%20v%20%C5%BDiline%20za%C4%8D%C3%ADna%20sez%C3%B3nu.pdf)).
  No season: Vsetín and Valašské Meziříčí (`nextbike_cz_vm`), whose page ends the period on 31 October 2026 and which
  had 184 bikes out on 7 December; Říčany and Dobruška, whose pages end on 31 December, are areas of Praha's and
  Hradec Králové's feeds, which run all year, so a break of theirs would change nothing. No break is published for
  the other towns of 7 December (Croatia, Bosnia and Herzegovina, Slovenia, Germany, Dornbirn, Pristina, Torrent,
  Mislata), which all listed bikes that day. nextbike's map flags Osijek, Šibenik, Zadar, Vodnjan and Pristina
  `break`, but so it does the 3,600 bikes around Katowice and Split's, and their feeds rent: it is not read as a
  season.

### Then: Japan's outlying towns

The places HELLO CYCLING and docomo bike share serve beyond the areas of the third push (above), switched on on
7 December 2026: 58 towns for HELLO CYCLING and 15 for docomo, Nara in both, 72 new towns of bikes alone (480 where
there were 408). Read at 00:35 UTC, and at 01:09 UTC through the cache's reader: HELLO CYCLING 53,684 bikes at 15,517
stations in 93 areas, docomo 20,511 at 6,129 in 32.

- **Towns.** Each station beyond the old boxes is in its municipality, which the Geospatial Information Authority of
  Japan's reverse geocoder names (asked once for each of the 1,166 hundredth-of-a-degree cells that hold one), a ward
  of a designated city counting as its city; the English name is Wikidata's for the municipality's code, without its
  macrons, and each area keeps the Japanese name as an alias. A municipality with 20 bikes or 15 stations is a town,
  its box the stations' spread plus about 500 m without the strays more than 8 km from its middle.
- **HELLO CYCLING**, 2,966 bikes at 1,104 stations beyond its old boxes. By town at 01:09 UTC, as the totals count
  them, a town's box taking the nearer stations of a neighbour's too: Takarazuka 163, Matsumoto 147, Yamaguchi 144,
  Zama 133, Mito 129, Shodoshima 128, Izumiotsu 108, Miura 99, Kashiwa 95, Matsuyama 91, Fujikawaguchiko 89, Fussa
  89, Ikeda 89, Tonosho 88, Sagamihara 80, Fujieda 78, Toyohashi 75, Daito 73, Nara 71, Takatsuki 70, Tajimi 64,
  Kawanishi 63, Anjo 59, Nishihara 55, Izunokuni 49, Hayama 47, Mishima 46, Ginowan 44, Miyakojima 42, Wakayama 41,
  Numazu 39, Chatan 38, Tottori 38, Ena 37, Nagano 34, Nikko 34, Odawara 33, Takaishi 33, Fujiyoshida 32, Toyokawa
  31, Koryo 29, Gamagori 28, Nagaizumi 27, Samukawa 27, Tawaramoto 27, Tondabayashi 27, Ashiya 26, Yao 26,
  Nakagusuku 25, Ise 23, Kasukabe 23, Hatsukaichi 22, Kashihara 21, Kosai 21, Tenri 21, Hakone 20, Azumino 16 and
  Sakurai 9.
- **docomo bike share**, 760 bikes at 290 stations beyond its old boxes: Niigata 150, Nara 98, Fukui 90, Izumi 89,
  Komatsu 63, Tsuruga 47, Matsue 38, Tsuyama 34, Koshu 33, Kasama 30, Hachijo 25, Kishiwada 22, Otsu 20, Kato 15 and
  Izumo 14. Miyazaki's box now reaches its university at Kibana, the stadiums and the zoo (52 bikes at 22 stations
  past the old one; 351 in all).
- **The system's own box.** A system's `bounds` is the span of its areas: the reader makes a station's bikes only
  inside it, so HELLO CYCLING's now reaches Miyakojima, Nikko and Mito. With the old one, six of the new towns showed
  their stations empty.
- **Left out by the boxes:** HELLO CYCLING's 461 stations (708 bikes), in municipalities under 20 bikes and 15
  stations but for Kitahiroshima's 17, which hold no bike in December, and Yokosuka's 6 past its box; docomo's 89
  stations (196 bikes).
- **What a rider sees.** As the towns above: on the website now, with Bikes chosen; in the apps, which know both
  brands, the stations wherever the map is, and the new towns in search and coverage from the next build of each. How
  often each town's map is opened is on Grafana, "Map requests by town, last 7 days" (scootradar-cache, panel 48).

### Then: the seven brands of 1.5.8

The eight providers of release 1.5.8 ("Held for the release after 1.5.7" above; Desk [620], [621]), switched on in one
push on 8 December 2026, once both apps' 1.5.8 were live: Android on Google Play from 01:24 UTC, iPhone in the App
Store from 06:21 UTC. Twelve systems, each `bikesOnly`, read at 08:44 UTC through the cache's reader: 6,808 bikes.

| Provider | Systems | Towns | Bikes | Stations |
| --- | ---: | --- | ---: | ---: |
| felyx | 2 | Rotterdam, Schiedam, Nijmegen | 1,213 | |
| Check | 4 | Rotterdam, Tilburg, Breda, Schiedam | 954 | |
| Cooltra | 1 | Barcelona (shared) | 362 | |
| dublinbikes | 1 | Dublin (new) | 1,178 | 114 |
| Oslo Bysykkel | 1 | Oslo | 1,154 | 251 |
| vel'OH! | 1 | Luxembourg (new, and a new country) | 823 | 149 |
| Lovélo | 1 | Rouen (new) | 698 | 127 |
| Verona Bike | 1 | Verona | 426 | 40 |

- **Free bikes** (felyx, Cooltra, Check): each feed's e-bikes neither disabled nor reserved, in its town's box; the
  mopeds the same feeds list are left out by the reader. Each box is the bikes' spread on 7 and 8 December plus about
  500 m, strays left out (a bike with fewer than three others within 1 km), and so are the bikes a feed lists in
  another town (Nijmegen's feed had 31 in Rotterdam). felyx's Rotterdam feed is two areas, Rotterdam and, west of
  4.418° E, Schiedam (about 100 bikes on 8 December, a few of them at Vlaardingen's edge). Check's host answers 429
  above about one request a second, so the cache spaces its requests to it 1.2 s apart (`paceHost` in
  server/scooter-cache.ts). Neither feed gives a bike a rental link: Open in opens the brand's app.
- **Docked shares** (`dockedBikes`: dublinbikes, vel'OH!, Lovélo, Verona Bike, Oslo Bysykkel): the bikes at the
  stations installed and renting, in the stations' spread plus about 500 m. vel'OH!'s box reaches from Capellen and
  Mamer to Niederanven, 21 km, around the City of Luxembourg; its town's time zone is Europe/Luxembourg, whatever its
  feed says. Lovélo's and Oslo Bysykkel's stations carry their apps' links.
- **Oslo Bysykkel's winter:** on 8 December 249 of its 251 stations rent, with 1,154 bikes (450 e-bikes), so it has no
  season in the catalog. If it closes for a winter, its stations stop renting and the map shows none of its bikes.
- **Luxembourg** is in data/countries.json with data/luxembourgish-scooter-feeds.json, a country of bikes alone as the
  Netherlands: the landing page and the counts of towns and countries, which are the scooters', don't name it.
- **Towns.** Dublin, Luxembourg and Rouen are new towns of bikes alone; Rotterdam, Schiedam, Nijmegen, Tilburg and
  Breda were OV-fiets', and Barcelona Bicing's and Lime's; Verona and Oslo are scooter towns.
- **What a rider sees.** On the website now, with Bikes chosen. Both apps' 1.5.8 know the eight providers and ask
  the API wherever the map is, so these bikes reach their maps; Dublin, Luxembourg and Rouen are in neither app's
  search or coverage until the next build of each. How often each brand's cards are opened and its Open in tapped is
  on Grafana, "Rental taps by new brand" (scootradar-features, panel 4).

### Then: MOBIbike in Dresden

nextbike's Dresden share (`nextbike_de_dx`), left out of the second push with Dresden's other work, is on the map
since 13 December 2026, when riders asked for Dresden 337 times in the week (`scootradar_town_requests_total`): 1,717
bikes at 542 stations, read through the cache's reader at about 16:50 UTC, bikesOnly and bikeStations as nextbike's
elsewhere, a provider the apps know. Its box is its stations' spread plus about 500 m, without the 8 km rule for
strays: that rule would have cut 86 places with 92 bikes in Dresden's own outer districts, all of which nextbike names
Dresden, and the box is about the one Dresden's other feeds use. Its 13 stations in
Heidenau (26 bikes), a town no rider asked for that week, are left out.

### Then: the eight docked shares of 1.5.10

The eight brands of release 1.5.10 (Desk [713], [716] and [721]: "Held for the next release" above), switched on in one
push on 15 December 2026, once both apps' 1.5.10 were live: Android on Google Play on 14 December (version code 24),
iPhone in the App Store from 18:52 UTC on 14 December. The entries are those planned on 13 December, each `bikesOnly`,
in a scooter town already on the map. The cache took them with the switch itself, at 04:28 UTC on the 15th, though its
commit said `[skip cd]`: the deploy holds the cache back only when every commit since its last deploy says so, and two
app commits since did not (DEPLOY.md). Read at 05:10 UTC through the cache's reader, before that deploy: 7,075 bikes; on
the live cache at 04:32 UTC, all eight `ok`, HSL's paused.

| Provider | Town | Read as | Bikes | Stations (renting) |
| --- | --- | --- | ---: | ---: |
| Metro Bike Share | Los Angeles | `dockedBikes`, BCycle's GBFS 1.1 | 1,433 | 220 (218) |
| Tugo | Tucson | `dockedBikes`, PBSC's GBFS 3.0 | 243 | 40 (40) |
| Bublr Bikes | Milwaukee | `dockedBikes`, BCycle's GBFS 1.1 | 755 | 165 (165) |
| Lundahoj | Lund | `dockedBikes`, JCDecaux's GBFS 3.0 | 326 | 24 (24) |
| Malmö by bike | Malmö | `urbanSharingDockGroups` | 853 | 95 (95) |
| Careem BIKE | Dubai | `dockedBikes`, PBSC's GBFS 3.0 | 1,817 e-bikes | 227 (227) |
| HSL city bikes | Helsinki | `bikeStations` and `stationedBikesOnly`, Fifteen's GBFS 2.2 | 0 | 456 (0) |
| Le Vélo par TBM | Bordeaux | `bordeauxVcub` | 1,648 (642 e-bikes) | 220 (217) |

- **HSL city bikes** is out of season: its 456 stations are installed and none rents. Its feed still lists 1,101
  bikes at those stations, which the reader leaves out at a station that doesn't rent, and 405 at one point with no
  station, at about 60.248, 24.842 in Pitäjänmäki, its depot. A city bike is rented and returned at a station alone, so
  `stationedBikesOnly` (new, src/lib/regionalScooterSystems.ts) leaves out every bike listed at no station, there and in
  season. `dockedBikes` would not do: its vehicle feed lists the docked bikes too, which it would count twice. Its
  entry pauses it from 1 November to 1 April (`seasonal`), so the empty feed raises no alert in winter, as nextbike's
  winter towns in Czechia.
- **Malmö by bike** and **Le Vélo par TBM** come through the two readers built for them (urbanSharingDockGroups.ts,
  bordeauxVcub.ts). An answer either can't read counts in `scootradar_source_shape_errors_total{reader}`, which the
  alert "ScootRadar source changed shape" reports (docs/OBSERVABILITY.md). Bordeaux's dataset is refreshed about every
  minute, and the reader fails, rather than show old bikes, when its newest station is over 15 minutes old.
- **Credits.** DATA_SOURCES.md names each source; data/countries.json credits the two whose licences ask for it,
  Fifteen's ODbL for HSL's feed and the Licence Ouverte for Bordeaux Métropole's dataset.
- **What a rider sees.** With Bikes chosen, on the website and in both apps' 1.5.10, which know the eight brands. Open
  in opens the app each is rented in (Careem's at its station); how often is on Grafana, "Rental taps by new brand"
  (scootradar-features, panel 4). The eight areas are in the apps' coverage from their next builds.

### Then: the stations past the boxes

On the night of 21 to 22 December 2026 the feeds of the 241 bike schemes that answered (nextbike's, Donkey's, Beryl's,
the docked shares, the mixed feeds with bikes; Lime's and Voi's rider maps apart, and the shares read from a source of
their own) were each read once and counted against their boxes. Boxes drawn around the stations of one evening, or
around a town's scooters, had cut 2,072 stations in use. 1,000 of them, and 2,782 bikes with those standing free, were in
the same town or its suburbs, and are now inside:

| Scheme | Stations | Bikes | Where |
| --- | ---: | ---: | --- |
| Divvy | 448 | 982 | Chicago's South and Far South Sides, its north-west, Evanston: the box was Lyft's scooters' |
| Capital Bikeshare | 116 | 562 | Reston, Vienna, Tysons, Falls Church, Annandale, Springfield, Mount Vernon, Greenbelt, Largo |
| HELLO CYCLING | 199 | 339 | Kanmaki and around Koryo, Yamatokoriyama, Oiso, Yonabaru, Hamura and others |
| Freiburg, Ljubljana, Strasbourg | 47 | 216 | Denzlingen and Bad Krozingen's neighbours, Dobrova, Mengeš and Komenda, Illkirch and Hoenheim |
| Pony Limoges, Pays Basque, Nice; Voi Nantes; Dott Region Hovedstaden | | 124 | free bikes at the edges |
| Dott Dubai | | 40 | Expo City, every e-bike of its feed |
| 34 others | 190 | 519 | Brighton's universities and Rottingdean, Barcelona's coast, Dresden's Heidenau, Malton in Mississauga and others |

- **How.** An area's box reaches each station within 2 km of one it already holds, and on from there, plus about 500 m on
  the sides that moved; farther (3 to 7 km) for Capital Bikeshare, Divvy, Mississauga, Brighton, Strasbourg, Zagreb,
  Ljubljana, Freiburg and Barcelona, whose missing stations are the town's own suburbs. A scheme without stations
  has a side moved where ten bikes or more stood past it. No bike is in two schemes' boxes of one provider.
- **Names.** Capital Bikeshare's own region for Reston, Tysons and Vienna is "Fairfax, VA", so they are Fairfax's.
- **Still left out:** 1,072 stations (3,195 bikes): other towns and outlying villages, each a town of its own to draw,
  Lime Paris West's 52 in communes with e-bikes only, workshops and test stations. The next section draws those towns.

### Then: the towns past the boxes

The stations the section above left out, read again on 22 December 2026 between 05:26 and 05:33 UTC, each feed once:
1,155 stations with 3,572 bikes were outside their schemes' boxes. 304 of them, 1,134 bikes and 48 more standing free,
are in the catalogs since. A municipality where a scheme has 20 bikes or 15 stations is a town, as Donkey's Dutch towns
and Japan's were: 33 new towns of bikes alone. A town the map had gets its own stations.

| Scheme | Stations | Bikes | New towns | Towns the map had |
| --- | ---: | ---: | --- | --- |
| Blue-bike | 53 | 397 | Evergem, Melle, Lievegem, Diepenbeek, Knokke-Heist, Scherpenheuvel-Zichem, De Pinte, Lochristi, Waregem, Zulte | Zeebrugge (Brugge), Nevele, Landegem and Hansbeke (Deinze), Aalter's villages, Harelbeke (Kortrijk), Temse (Sint-Niklaas), Asse and Tervuren (Bruxelles), others |
| Donkey Antwerp | 52 | 181 | Beveren, Sint-Gillis-Waas, Zandhoven, Puurs-Sint-Amands, Kalmthout, Lokeren, Putte, Zoersel, Brecht | Berlaar's station (Antwerpen) |
| HELLO CYCLING | 34 | 105 | Sakaide, Utazu, Imabari | Ogori (Yamaguchi), Sendai, the edges of Kyoto, Nara, Hachioji, Nagoya and Naha |
| Mevo | 19 | 57 | Puck, Kolbudy | Tczew, Gdańsk's east |
| docomo bike share | 23 | 56 | Onna | Ishigaki, Oita, Nara, Fujikawaguchiko, Fujiyoshida |
| nextbike in Germany | 41 | 168 | Wesenberg, Binz, Lippetal, Kerpen, Wermelskirchen | Peenemünde (Usedom), Mirow, Rostock, Stralsund, Soest, Lippstadt, Bad Sassendorf, Kehl, Lahr, Ottersberg, Rastatt, Erftstadt, Euskirchen, Bonn, München |
| nextbike in Slovenia, Croatia | 15 | 65 | Laško, Klis | Šentjur, Celje, Medvode, Dugopolje |
| nextbike in Poland, Belgium | 18 | 75 | | Wisznia Mała, Czernica, Knurów, Gliwice, Mysłowice, Piekary Śląskie; Halle, Beersel, Merchtem and Eppegem (Bruxelles) |
| Donkey Leiden, Amsterdam | 34 | 45 | Krimpenerwaard | Alphen aan den Rijn, Hoofddorp with Nieuw-Vennep, Zaandam |
| nextbike in Austria, Cyprus, France; Call a Bike | 15 | 33 | | Amstetten, Baden; Larnaca's airport, Protaras; Menucourt (Cergy); Halle (Saale), Magdeburg, Mainz, Wiesbaden |

- **How.** Each station's municipality is Eurostat's (LAU 2024) or, in Japan, the Geospatial Information Authority's. A
  new town's box is its stations' spread plus about 500 m, without those more than 8 km from its middle. A town's own
  stations widen its box up to 8 km from its middle, or make a second box of its name where 10 bikes stand together
  farther out (Zeebrugge, Nevele, Peenemünde, Ogori, Imabari's islands). A station within 1 km of a box joins it. A
  station in a town the map has through another provider is in that town whatever its bikes, as Blue-bike's were. No
  station is in two boxes of one provider that wasn't before.
- **Neighbours.** Gent's, Antwerpen's, Sint-Niklaas' and Zele's boxes held several of these towns' middles already; a
  bike counts once, in the nearest town, so 25 of Gent's at Langerbrugge count in Evergem, and Lokeren's no longer in
  Zele.
- **Read by the cache's reader** from the saved feeds, by town: Beveren 85 with Donkey and 13 with Blue-bike,
  Evergem 67, Melle 43, Kalmthout 38 and 12, Sint-Gillis-Waas 38, Zandhoven 36, Puurs-Sint-Amands 34, Wesenberg 31,
  Diepenbeek and Lievegem 30, Sakaide 29, Knokke-Heist 28, Utazu 27, Scherpenheuvel-Zichem 26, Kolbudy 25, Lokeren 24
  and 17, Brecht, Wermelskirchen and Zoersel 23, De Pinte, Krimpenerwaard and Putte 22, Klis, Lochristi, Onna, Puck and
  Waregem 21, Imabari, Laško, Lippetal and Zulte 20, Kerpen 16 and Binz 15 (its municipality has Prora's 52 too).
- **Sizes.** The generated catalogs have 521 towns of bikes alone where they had 488, and 1,006 bike area boxes where
  they had 949; public/catalog/v1.json is 0.9% larger (1.2% gzipped).
- **What a rider sees.** With Bikes chosen, the stations are on the website's map and in both apps, which ask the API
  wherever the map is; the new towns are in the website's search, and in the apps' search and coverage with the live
  catalog or their next build. How often each town's map is opened is on Grafana, "Map requests by town, last 7 days"
  (scootradar-cache, panel 48).
- **Still left out:** 851 stations, 2,438 bikes:
  - 694 (1,994 bikes) in municipalities under 20 bikes and 15 stations of the scheme, or more than 8 km from the middle
    of theirs: HELLO CYCLING 130, Blue-bike 95 (Gavere, Haacht and Laarne 18 bikes, Lommel, Landen, Oudenaarde and
    Kortenberg 16), docomo 60, nextbike's Lower Austria 39, Metropolia GZM 38, Donkey Leiden 36 and Antwerp 35
    (Heist-op-den-Berg 19 bikes), Eifel e-Bike 35, MV-Rad 32, and others.
  - 80 that rent no bike this winter, 74 of them HELLO CYCLING's (Hokkaido, Shiojiri, Higashikagawa and others).
  - 52 (18 bikes) of Lime Paris West, in Bezons, Louveciennes, Chatou, Carrières-sur-Seine and others: a feed of
    scooters and bikes, so a box there would promise scooters the communes don't have. For the user to decide.
  - 19 (29 bikes) in the box of another scheme of the same provider, all nextbike's: Lassan, Leichlingen, Lohmar and
    others.
  - 6 that are no town's: Santiago's two depots (396 bikes, placed in São Paulo and Madrid), Seville's workshop, a test
    pin in Atlanta, a marathon's station in Philadelphia and a developer's in Freiburg.

### Then: Bike Itaú Salvador, and Go Jet's e-bikes

On 23 December 2026 every public GBFS bike feed of MobilityData's registry (1,291 systems that day) and of CityBikes'
network list was read once, and compared with the catalogs. Two things could go on without a new app version, in a town
with 10 requests or more a week:

- **Bike Itaú Salvador** (`bike_itau_br_salvador`): `https://salvador.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`
  (GBFS 3.0, PBSC, no licence stated), 295 bikes (62 e-bikes) at 72 stations, all renting, all in Salvador along the
  coast from Barra to Itapuã, inside JET's box. Bike Itaú's Salvador page counts 73 stations and names the same
  app as Rio's. 10 map requests in Salvador in the week before. Its box is the stations' spread plus about 500 m. The
  station status is read once a minute while somebody looks at the town, every 20 minutes otherwise.
- **Go Jet's e-bikes** in eleven Brazilian and Chilean towns, which its reader left out ([Go Jet](gojet-app-map.md)):
  no request more, as they are in the answers it reads for the scooters.

Recife (761 bikes at 116 stations) and Porto Alegre (601 at 90), in the same app and on the same system, had one request
each that week, and waited, as towns under 10 requests do; they are on the map since the 23rd
(below, "Then: the large shares of Desk [812]").

### Then: StadtRAD Hamburg and the first wave of brands

New brands, ahead of any release, since both apps take them from the live catalog from 1.5.12 on
(docs/live-catalog.md): the user's wish of 23 December 2026 for more bike providers, the 16 brands of
[bikes-brands-batch.md](bikes-brands-batch.md) whose towns are asked for ten times a week or more, in groups, each looked
at on the live map before the next. A feed goes on when its publisher offers it openly. Each brand has a row in "Rental
taps by new brand" (Feature use, panel 4).

- **StadtRAD Hamburg** (`stadtrad_de_hamburg`, asked for 329 times in the week to 23 December): 3,886 bikes, 47 of them
  electric cargo bikes, at 372 stations, read from the city's open data (dl-de/by-2-0, src/lib/stadtradStations.ts), one
  request every two minutes at most, as the city itself reads the share's system every five. The city gives no empty docks,
  so its stations show none. A station whose count hasn't moved for a week is grey. Open in opens the app's store page.
  The city's copy stops now and then while its API goes on answering with the last counts: from 24 November 2026 02:42
  UTC for 9 hours, 30 November 22:10 for 38, 3 December 17:38 for 115, 15 December 14:02 for 18, and from 24 December
  02:31, the first night on the map. The bikes then leave the map after 15 minutes and it says StadtRAD gives no data. A
  quiet night is not such a stop: between 01:00 and 06:00 in Hamburg the counts may stand still for an hour (45 minutes at
  most in 33 nights).
- **carvelo** (`carvelo_ch_switzerland`, its Swiss towns asked for 1,027 times that week): electric cargo bikes kept by a
  host, a shop or a hotel, 246 of its 299 stations, in 30 towns the map has already; Lausanne (18 stations, 6 visits
  that week) and 35 stations in towns the map doesn't have wait for the rule of ten requests. 54 bikes to rent at 39
  stations at 02:15 UTC, as most hosts open in the morning. MobiData BW's copy of Switzerland's open data, one feed. It
  lists each docked bike a second time in its vehicle status, on its station's point, so that list is not read
  (`listsDockedBikes`), and a bike goes back to its own station, so no "0 docks" is said (`return_constraint`
  `roundtrip_station`).
- **Pick-e-Bike in Basel** (`pick_e_bike_ch_basel`, 17 requests): 480 e-bikes left anywhere between Basel and Liestal,
  with prices and ranges, from MobiData BW too. Its 153 electric mopeds are left out, and so are its stations' counts,
  whose times are of 2023. Fribourg's feed was 8.5 hours behind that night and Aubonne's has not moved since 31 January
  2026: neither is read.
  Basel's file stands still too, for shorter: on 23 December 2026 from 03:49 to 04:54 UTC, 05:10 to 05:56, 07:25 to
  08:27 and 08:27 to 10:28, and Switzerland's own copy with it. Its bikes left the map after 15 minutes each time, 142
  of 451 minutes in all. `standsStill` has them stand faded instead, with the time they were seen: for up to 3 hours at
  first, and since 24 December for up to 8, as from the 23rd 02:52 UTC to the 24th 09:30 it stood still ten times for over
  half an hour, once for 7 hours, and was fresh 18 % of the time. The price is bikes that have gone or moved over 50 m
  since: by day 10 % after 1 hour, 28 % after 3 and 33 % after 7 (one afternoon), by night 5 % after 3. To measure on a
  weekday morning from 4 January 2027, 07:00 to 10:00 in Basel: over 40 % by day, and it is 3 hours again.
- **Bleeper** (`bleeper_ie_dublin`) and **Moby** (`moby_ie_dublin`) in Dublin (14 visits that week, counted by its
  visits): 1,375 bikes, 709 of them electric, and 859 e-bikes, left anywhere, with prices, each linked to its app.
  Both are on ATOM Mobility's system, and the feeds are open data of Dublin City Council's (CC BY 4.0).
- **BCycle in Indianapolis** (`bcycle_us_indianapolis`, 44 requests): Pacers Bikeshare's 233 bikes, 136 of them electric,
  at 56 stations with their empty docks. Its feed is as Bublr's and Indego's and states no licence. Its other towns, 17
  with bikes that night, wait for the rule of ten requests.
- **Three shares without an app**, whose cards' button opens their own site and says so ("Open esel.ac’s website"), from
  the catalog's `site` alone, never a link of the feed (docs/live-catalog.md):
  - **LastenVelo Freiburg** (`lastenvelo_de_freiburg`, 126 requests): an association's cargo bikes, free, booked on its
    site with an account: 26 of 48 to rent that night, 24 of them in Freiburg and the villages to its south-west, each at
    the house of its host, as carvelo's, and read as carvelo's (`listsDockedBikes`, no "0 docks"). MobiData BW's copy,
    under dl-de/by-2-0.
  - **esel.ac** in Aachen (`esel_de_aachen`, 115 requests): a students' association's 17 free bikes, left anywhere. Its
    feed (GBFS 3.2-RC) names its licence, CC BY 4.0. Its one plan is free, with no minute price our reader could take,
    so the price is the listed one: nothing (`data/listed-prices.json`). A brand without an app never says that its
    price is in its app.
  - **WhiteBikes** in Bratislava (`whitebikes_sk_bratislava`, 17 requests): Cyklokoalícia's community share, 50 bikes at
    96 stands, for its members. Its software publishes the feed for maps (GBFS 2.3, no licence named), whose own name
    carries a date ("WhiteBikes 15.11.2026"), so the catalog's is shown. It gives no empty places.
  - The last two run on volunteers' own servers, asked once a minute at most (`statusSeconds`).
- **Trondheim Bysykkel** (`trondheim_bysykkel_no_trondheim`, 37 requests) and **Cyclocity** in Vilnius
  (`cyclocity_vilnius_lt_vilnius`, 25 requests), both in their winter break, so that their bikes show on the day they
  are back. Trondheim's 75 stations have had no bike since the end of November and say they rent all winter: a share in
  its break with no bike anywhere is drawn closed (`dockedShare`). Vilnius's 36 rent from April to October by its feed,
  whose station status stands still since 23 November: nothing of it shows until it moves again. Its first day back is to
  be looked at (docs/coverage-gaps.md, 1 April 2027). Urban Sharing's feed under NLOD
  and JCDecaux's under its Licence Ouverte, both credited; Oslo Bysykkel's credit, under NLOD too, was missing and is
  added.
- Not added, of the 16: CapMetro in Austin, Long Beach (added a week later, below) and MoGo in Detroit, whose feeds come with no terms anywhere,
  Inter Bike in Miami, whose terms refuse it, and GoAbout in Utrecht, half of whose bikes stand at companies.

### Then: the large shares of Desk [812]

On 23 December 2026 the user had every missing share of 400 bikes or more added, whatever its town's requests: four
towns of brands the map knew first, then wave 2 of [bikes-brands-batch.md](bikes-brands-batch.md) by size, in small
groups. YouBike and the 121 smaller shares stay out. Only public feeds that need no key; one that refuses is left out.

| Share | Bikes and stations | Feed | Licence |
| --- | --- | --- | --- |
| Bike Itaú Recife (`bike_itau_br_recife`) | 747 (112 e-bikes) at 116, 3 of them in Jaboatão dos Guararapes | `recife` | none stated |
| Bike Itaú Porto Alegre (`bike_itau_br_porto_alegre`) | 637 (82 e-bikes) at 90 | `portoalegre` | none stated |
| Tembici Curitiba (`tembici_br_curitiba`) | 552 (338 e-bikes) at 50 | `curitiba` | none stated |
| Tembici Brasília (`tembici_br_brasilia`) | 459 (76 e-bikes) at 70 | `brasilia` | none stated |
| levélo, Marseille (`levelo_fr_marseille`) | 1,787 e-bikes at 230, 226 renting | `https://gbfs.omega.fifteen.eu/gbfs/3.0/marseille/en/gbfs.json` | ODbL |
| BA Ecobici, Buenos Aires (`ba_ecobici_ar_buenos_aires`) | 2,045 at 391 | PBSC's `buenosaires` | CC BY 2.5 AR, by the city's portal |
| Bizi, Zaragoza (`bizi_es_zaragoza`) | 1,261 e-bikes at 276 | PBSC's `zaragoza` | none stated |
| AAR Bike, Konya (`aar_bike_tr_konya`) | 664 at 118 | `https://app.linkalock.com/api/gbfs/D2uRLGw8vBa2FJxa8/gbfs.json` | none stated |
| Bilbaobizi, Bilbao (`bilbaobizi_es_bilbao`) | 1,109 e-bikes at 67 | PBSC's `bilbao` | none stated |
| Kolumbus Bysykkel, Stavanger (`kolumbus_no_stavanger`) | 1,098 e-bikes at 252, 238 renting | `https://api.entur.io/mobility/v2/gbfs/v3/kolumbusbysykkel/gbfs` | NLOD |
| BicikeLJ, Ljubljana (`bicikelj_si_ljubljana`) | 841 at 88 | `https://api.cyclocity.fr/contracts/ljubljana/gbfs/v3/gbfs.json` | Licence Ouverte 1.0 |
| BIKI, Valladolid (`biki_es_valladolid`) | 860 (285 e-bikes) at 103 | PBSC's `valladolid` | CC BY 3.0 ES |
| àVélo, Québec (`avelo_ca_quebec`) | closed until 15 April; 225 stations | PBSC's `quebec` | none named, offered on its open data page |
| Mi bici tu bici, Rosario (`mibicitubici_ar_rosario`) | 766 at 103, 95 renting | `https://www.mibicitubici.gob.ar/opendata/gbfs.json` | none stated |
| Vilvolt, Épinal (`vilvolt_fr_epinal`) | 580 e-bikes at 87 | `https://gbfs.partners.fifteen.eu/gbfs/3.0/epinal/en/gbfs.json` | ODbL |
| Vélivert, Saint-Étienne (`velivert_fr_saint_etienne`) | 618 e-bikes at 97 | `https://api.saint-etienne-metropole.fr/velivert/api/gbfs/gbfs.json` | ODbL |
| C.vélo, Clermont-Ferrand (`c_velo_fr_clermont_ferrand`) | 529 at 82 | PBSC's `clermontferrand` | Licence Ouverte 2.0 |
| BiciCoruña, A Coruña (`bicicoruna_es_a_coruna`) | 470 (239 e-bikes) at 80 | PBSC's `acoruna` | none stated |
| Dbizi, San Sebastián (`dbizi_es_san_sebastian`) | 457 (170 e-bikes) at 70 | PBSC's `sansebastian` | none stated |
| Vélo Tanlib, Niort (`tanlib_fr_niort`) | 208 e-bikes at 59 | `https://api.gbfs.v3.0.ecovelo.mobi/tanlib/gbfs.json` | Licence Ouverte 2.0 |
| LE vélo STAR, Rennes (`velo_star_fr_rennes`) | 452 at 56 | `https://eu.ftp.opendatasoft.com/star/gbfs/gbfs.json` | ODbL |
| Vélonecy, Annecy (`velonecy_fr_annecy`) | 358 e-bikes at 68 | `https://gbfs.partners.fifteen.eu/gbfs/3.0/annecy/en/gbfs.json` | ODbL |
| Hamilton Bike Share (`sobi_hamilton_ca_hamilton`) | 714: 659 at 201, 55 locked elsewhere | `https://hamilton.socialbicycles.com/opendata/gbfs.json` | none stated |
| BCycle, Salt Lake City and Ogden (`bcycle_us_salt_lake_city`) | 492 (229 e-bikes) at 71 | BCycle's `bcycle_greenbikeslc` | none stated |
| POGOH, Pittsburgh (`pogoh_us_pittsburgh`) | 418 (193 e-bikes) at 60 | PBSC's `pittsburgh` | none stated |
| BCycle, Boulder (`bcycle_us_boulder`) | 409 e-bikes at 75 | BCycle's `bcycle_boulder` | none stated |
| MBajk, Maribor (`mbajk_si_maribor`) | 394 at 41 | `https://api.cyclocity.fr/contracts/maribor/gbfs/v3/gbfs.json` | Licence Ouverte 1.0 |
| MonaBike, Monaco (`monabike_mc_monaco`) | 370 e-bikes at 58, 55 renting | PBSC's `monaco` | none stated |

- **The Brazilian four** (GBFS 3.0, `https://<feed>.publicbikesystem.net/customer/gbfs/v3.0/gbfs.json`, PBSC, read on 23
  December about 15:14 UTC, every station renting) are beside JET's and Whoosh's scooters. Bike Itaú's pages of Recife
  and Porto Alegre link its app; Tembici's of Curitiba, where the share is called Bike Estácio, and of Brasília link
  tembici., Bogotá's app. Tembici's link is its own site now, which leads to each town's, where it was Colombia's. The
  stations link no app, so Open in opens the store page or the app's front page. Each box is its stations' spread plus
  about 500 m.
- **The next six**, read on 23 December about 15:57 UTC, went on together, five of them new brands. levélo's feed lists
  each bike with its station (`bikeStations`), its charge and a link to the app; bikes at no station, in depots or lost,
  are left out (`stationedBikesOnly`). The other five are read by their stations' counts (`dockedBikes`). AAR Bike's
  list of bikes repeats the docked ones without a position and has 775 more at no station, some in other Turkish towns,
  so it is not read (`listsDockedBikes`); its test station in İstanbul is outside the box. Bilbao's city pages refuse
  automated reads, so Bilbaobizi's link is its App Store page (its Google Play page on Android phones).
- **Checked as a rider sees them** the same evening, against each operator's own map, station pages and app. Fixed:
  Vélo Tanlib's free docks were all its docks (555 shown, 342 free; `docksHoldBikes`); LastenVelo Freiburg's cargo bikes
  all have a motor, which its feed's types leave out (`motorisedBikes`); Rosario's test station and two stations listed
  twice, Monaco's "PBSC-TEST" and "rotation 2", and the workshops in Vélo'v's, Villo!'s, vel'OH!'s and Divvy's feeds are off
  the map (`testStations`); Cyclocity Vilnius had the App Store id of Nantes's app. On the website a phone's Open in now
  opens the app's page in its own store where no app claims the operator's link (`storeOn` in data/providers.json, by
  each host's apple-app-site-association and assetlinks.json): it opened the operator's site, and Bilbaobizi's App
  Store page on Android phones too. The apps did that already.
- **Argentina** comes into data/countries.json with BA Ecobici's feed, a country of bikes alone as Luxembourg. Its
  brand was in both apps already.
- **Kolumbus Bysykkel** has areas around Stavanger, Sandnes, Bryne, Ålgård, Egersund and the municipality of Hå. Its
  stations in Sola and Randaberg count in Stavanger and Klepp's in Bryne, as the scooters there do. Left out: 10
  stations with 23 bikes in Haugesund and on Karmøy, 50 km north, where the map has no town.
- **The six after them**, all new brands, were read on 23 December about 16:06 UTC. Vilvolt's and Vélivert's feeds list
  each bike with its station (`bikeStations`, `stationedBikesOnly`), as levélo's; Vélivert's discovery stands in a
  folder under its feeds (`feedBaseUrl`). The other four are read by their stations' counts.
- **àVélo** is closed from 16 November to 14 April (its site: a reduced season from 15 to 30 April and from 1 to 15
  November, the full one between), so the map says that its bikes are back in April (`seasonal`). Its feed counts 198
  bikes at a test station far away, outside the box. It opens in 2027 with 280 stations, against 225 now: on 15 April,
  read it again and widen its box to them.
- **Areas around the towns.** Vilvolt's are Épinal, Thaon-les-Vosges and Charmes; 19 stations with 116 bikes in 16
  villages up to 25 km away, one or two in each, are left out. Vélivert's are Saint-Étienne, Saint-Chamond, Firminy and
  Rive-de-Gier; 7 stations with 10 bikes are left out, and so is BIKI's at Puente Duero (7 bikes, 11 km out).
- **The third six** were read on 23 December about 16:18 UTC. Vélo Tanlib and Vélonecy list each bike with its station;
  the others are read by their stations' counts. Tanlib lists 492 bikes, of which 208 can be rented at a station: the
  others are disabled (224) or stand at none (56), and are left out. Its plan's rate, 3, is in cents a minute, so no
  price may be read from it.
- **Their areas.** Clermont-Ferrand's bikes reach Aubière, Beaumont and Chamalières, and Cournon-d'Auvergne and Le Cendre
  have an area; Annecy's reach Sillingy, Chavanod and Saint-Jorioz, with areas for Talloires-Montmin (and Duingt) and
  Fillière (and Groisy). 11 stations with 61 bikes around Alby-sur-Chéran and in Bluffy are left out, and so are three
  of A Coruña's which the feed puts at 0, 0. LE vélo STAR has no app that rents its bikes: the button opens STAR's site.
- **The last six** were read on 23 December about 16:33 UTC, all by their stations' counts. Hamilton's server had a slow
  clock that day, 34 minutes behind, so its fresh counts looked too old to show: its documents' times are moved by what
  its Date header is late (`byOurClock`, src/lib/upstreamJsonCache.ts), which does nothing once the clock is right. Its
  55 bikes locked away from the stations have no type in GBFS 1.0 and are shown as pedal bikes (`untypedFreeBikes`).
- **BCycle's two** are GREENbike in Salt Lake City, with an area for Ogden 60 km north, and Boulder BCycle, with areas for
  Longmont and Superior; its 3 stations in Westminster came a week later (below). BCycle's other towns stay out.
- **Monaco** comes into data/countries.json as a country of bikes alone, as Argentina. Three of MonaBike's stations don't
  rent, one of them a test (PBSC-TEST), and hold no bike.
- **Vel'in, Calais, was looked at and left out.** Its feed counts no bikes: every station's count is a multiple of three,
  612 for 636 docks, nearly all full, and moves by three (23 December 2026, 15:34 and 16:18 UTC).

### Then: metropolradruhr

The Ruhr's bike share, on the map since 24 December 2026: 5,687 bikes, 5,333 of them at their stations, at 939 stations
in 24 towns (00:10 UTC). Donkey Republic has run it for the Regionalverband Ruhr since 1 April 2026; before that it was
nextbike's.

- **Entry.** `donkey_de_ruhr` in data/german-scooter-feeds.json, `bikesOnly` and `bikeStations` as Donkey's elsewhere:
  `https://stables.donkey.bike/api/public/gbfs/3.0/donkey_ruhr/gbfs.json` (GBFS 3.0), which MobilityData's registry
  doesn't list. Three requests and 341 KB compressed a read. metropolradruhr.de counts more than 1,000 stations and
  about 5,700 bikes.
- **Licence.** The feed says CC0-1.0. Donkey's and metropolradruhr's own pages, its terms of June 2025 included, say
  nothing about the data, for or against (24 December 2026).
- **None is there twice.** No bike or station of another feed on the map is within 25 m of one of its stations. In the
  region's box the map had 14 nextbike bikes, 7 in Ense and 7 at the edge of its Mönchengladbach system. `nextbike_mr`, nextbike's Ruhr system, is
  Essen's 19 cargo bikes, and is not on the map.
- **Towns.** Each station is in the municipality whose boundary (BKG's VG250) holds it, and a town's box is its
  stations' spread plus about 500 m. Twelve are scooter towns: Dortmund, Bochum, Essen, Duisburg, Mülheim an der Ruhr,
  Oberhausen, Herne, Hamm, Recklinghausen, Witten, Gladbeck and Herten. Twelve are new towns of bikes alone:
  Gelsenkirchen, Lünen, Moers, Bottrop, Castrop-Rauxel, Marl, Hattingen, Dorsten, Haltern am See, Datteln, Waltrop and
  Oer-Erkenschwick, each with 30 bikes or more.
- **Middles moved.** A town of bikes alone may not have its middle in a scooter town's box (`bikesOnlyProblem`), and
  those of Dortmund, Duisburg, Essen and Oberhausen reach over their neighbours. So Castrop-Rauxel's middle stands 2.5 km
  north-west of its bikes', Bottrop's 2 km north-east and Moers's 1.5 km west, each still in its own town.
- **By town,** as the totals count them (00:36 UTC): Bochum 874, Essen 767, Dortmund 762, Duisburg 617, Mülheim an der
  Ruhr 266, Gelsenkirchen 265, Herne 254, Oberhausen 234, Hamm 215, Lünen 195, Moers 170, Bottrop 147, Castrop-Rauxel
  135, Witten 124, Recklinghausen 110, Marl 95, Gladbeck 92, Hattingen 78, Herten 71, Dorsten 56, Haltern am See 42,
  Datteln 39, Oer-Erkenschwick 34 and Waltrop 30. Where towns touch and have no outline, up to 50 bikes count next door:
  Gelsenkirchen has 319 by its boundary, Recklinghausen 161.
- **Left out by the boxes:** 14 bikes away from every station, 4 of them in Neukirchen-Vluyn and 2 in Werne.
- **Price.** The feed gives €1 an hour, at most €10 in 24 hours. The cards show a price a minute only, so they show none,
  as for Donkey's other towns billed by the hour or quarter of an hour. Five guides that name the bike share give it.
- **The apps** know Donkey since 1.5.5: name, colour, chip and the Open in button, on `dnky.bike`. The new towns come
  with the live catalog from 1.5.12 on.

### Then: Lime, Dott, Voi and Bolt in the Netherlands

Four operators the apps know already, whose e-bikes in the Netherlands the map left out for want of a feed: none of the four publishes one there. On 27 December 2026 a search for brands that ask for no key and no account
found them all in one open list, CROW's (DATA_SOURCES.md, "Netherlands"), and the user said yes to it that day. On the
map from 28 December 2026. Read at 13:55 UTC on the 27th through the cache's reader: 7,125 bikes in 28 towns.

- **Entries.** `lime_nl_crow` (4,059 bikes), `dott_nl_crow` (1,611), `voi_nl_crow` (1,007) and `bolt_nl_crow` (448) in
  data/dutch-scooter-feeds.json, `bikesOnly` and `crowVehicles`: the entry's provider says whose rows of the list are its
  own (src/lib/crowVehicles.ts). The list is one request of 4.7 MB for the four: they come due together, every 20 minutes
  while nobody looks and every minute while someone does, and share it. From netcup it took a quarter of a second.
- **Towns.** A municipality with 20 bikes of an operator is a town, and one with 10 to 19 joins its neighbour: Veldhoven
  and Son en Breugel in Eindhoven, Blaricum in Huizen, Laren in Eemnes. A box is the spread of the operator's bikes there
  in three readings of the 27th, with the service area it publishes in that municipality, plus 500 m. The places are the
  Dutch address register's (woonplaatsen, from PDOK) and Statistics Netherlands' municipalities. Twenty have OV-fiets'
  bikes or others' already; eight are new towns of bikes alone: Zeist, Nieuwegein, Vianen, Capelle aan den IJssel,
  Loosdrecht, Soest, Huizen and Eemnes.
- **By town,** as the totals count them: Eindhoven 1,293 (Dott), Utrecht 1,015 (Lime), Rotterdam 854 (Lime), Groningen 621
  (Dott 318, Voi 303), Den Haag 440 (Lime), Zwolle 303 (Lime), Amersfoort 288 (Voi), Nijmegen 282 (Bolt), Tilburg 271
  (Lime), Nieuwegein 194, Zeist 188, Maarssen 154, Bilthoven 145 and Schiedam 137 (Lime), Enschede 141 (Bolt), Loosdrecht
  88 (Voi), Capelle aan den IJssel 85, Woerden 77, Delft 76, Bunnik 67 and Vianen 53 (Lime), Huizen 73, Soest 64, Bussum
  63, Baarn 44, Eemnes 43 and Hilversum 41 (Voi), and Hengelo 25 (Bolt).
- **Left out by the boxes:** 7 bikes of 7,130, in Berkel en Rodenrijs, Montfoort, IJsselstein, Waalre, Geldrop, Best and
  Losser.
- **What a rider sees.** The bikes with Bikes chosen, with no battery and no range on their cards: the list gives neither.
  Open in opens the operator's app. A bike's id is a new one after each ride, so a link shared to a bike ends with its next
  ride.
- **The apps** know the four brands: the bikes come from the API wherever the map is, and the new towns with the live
  catalog from 1.5.12 on.
- **Left in the list,** which has no standing scooter: mopeds, cars and cargo bikes, and felyx, Check and Donkey, each read
  from a feed of its own.

### Then: Lime's Dresden, Sophia Antipolis and Paris-Saclay from its public feeds

Three regions of Lime's e-bikes read from its rider map since 30 November 2026 (docs/lime-app-map.md, "E-bikes") have a
public feed with no key, which lists the same bikes: from 28 December 2026 they are read from it, `lime_de_dresden`,
`lime_fr_sophia_antipolis` (Lime's "casa") and `lime_fr_paris_saclay`, `bikesOnly` with `bikeStations`, as Nice's and
Paris's. Read on 27 December 2026: 1,191, 354 and 359 bikes, seconds old. What changes:

- The bikes are as fresh as the feed at every look, where a sweep of the rider map took minutes and came every three days
  while nobody looked, and the rider map's accounts keep 55, 71 and 90 views a sweep for the towns that have no other
  source: 19,107 of the idle budget's 25,920.
- A bike's card gives its range in kilometres, not its battery in percent: the public feed gives the one, the rider map the
  other.
- A bike parked at one of Lime's spots counts on that spot's sign, as in Nice: 59 at 16 in Dresden, 349 at 179 in Sophia
  Antipolis, 349 at 299 in Paris-Saclay.

The eleven other regions of e-bikes alone stay on the rider map: Lime's public feeds of Antony and Sceaux hold only part of
Vallée Sud Grand Paris, and no public feed of the other ten is known.

### Then: Long Beach and Westminster

With the release of 30 December 2026, by the user's yes of the 27th (Desk [863]):

- **Long Beach Bike Share** (`long_beach_bike_share_us_long_beach`, 136 requests in Long Beach in the week to 26 December,
  on three days): the City's pedal bikes, 263 on 27 December at 17:33 UTC, 192 of them at 106 stations and 71 locked
  elsewhere, which rent too. `https://www.longbeachbikeshare.com/opendata/gbfs.json` (GBFS 1.0, Social Bicycles's system,
  no licence stated), read as Hamilton's: untyped bikes are pedal bikes (`untypedFreeBikes`), and its server's clock was
  33 minutes slow (`HOSTS_WITH_A_WRONG_CLOCK`). All its stations are in the city, up to Artesia Boulevard, so one box
  holds them, their spread plus about 500 m. The brand's app is Social Bicycles's, as its site says, and the price the
  site's: $7 an hour by the minute, 12¢ a minute, tax not included (`data/listed-prices.json`).
- **Its operator changes.** The City Council chose Drop Mobility on 6 October 2026. Pedal Movement's contract ends on 31
  December, Drop takes over the bikes there are, and 700 e-bikes on Drop's own system are due in the first half of 2027,
  with 450 of today's bikes kept (the City's memo of 11 December). When Drop's app takes over, the feed's address, the
  app's links and the price may all change: docs/coverage-gaps.md, "Dates to check again".
- **Westminster** (Colorado): three stations of Boulder BCycle's with 11 e-bikes, in the feed read already, have an area
  of their own, a new town of bikes alone. Its middle is the stations', by Westminster's new downtown, as GeoNames's is
  3 km away from any.

## Decisions for the user

1. **Bike towns with Scooters chosen:** found by search, with a dock that offers bikes. Answered: the user approved
   it (section A), and the apps follow the website from 1.5.5.
2. **Bikes docked at virtual stations** (Lime Paris 7,095, Lime Nice 1,028, Pony Marseille ~590): show each at its
   spot as a free bike now, or wait for stations. Answered on 1 December 2026 (Desk [535], A): stations, empty ones
   hollow, the bike apps' own first and the docked systems after, Lime's Paris and Nice counted at their parking
   spots (docs/bikes-beta.md, "Stations").
3. **First unknown providers**, which go with an app release: recommended Inurba (Gdańsk), Donkey and Swabi in towns
   we cover, then Cooltra and Check with a Dutch catalog. Done: MEVO, Donkey and Swabi came with 1.5.5 and the docked
   shares beside them, all on the map since 2 December 2026 ("Switched on: the held bike feeds"); Cooltra and Check
   waited for a Dutch catalog, which OV-fiets started on 3 December 2026 ("Then: OV-fiets"), and are in
   data/providers.json from 7 December 2026 with five other brands, for the release after 1.5.7 (Desk [620], [621];
   "Held for the release after 1.5.7"), and on the map since 8 December ("Then: the seven brands of 1.5.8").
4. **When to release:** bike towns and new providers both need the apps' generated catalogs, so one release can
   carry both.
5. **NS OV-fiets and Blue-bike:** day rentals at stations, not shares in the same sense. OV-fiets
   (`http://gbfs.openov.nl/ovfiets/gbfs.json`, GBFS 1.0) counted 13,716 bikes at 291 stations at 21:55 UTC on
   1 December 2026, Blue-bike (`https://api.delijn.be/gbfs/gbfs.json`, on De Lijn's API, GBFS 2.3) 3,509 at 333.
   Both are in data/providers.json for 1.5.5 (`ovfiets` and `bluebike`, above), their feeds held: whether the map shows
   them as docked shares waits for the user (Desk [542]), and a yes needs only their feeds, not another release.
   Answered on 3 December 2026 (Desk [542], show): both are on the map ("Then: Blue-bike" and "Then: OV-fiets"),
   OV-fiets in a Dutch catalog of its own, the Netherlands a country of bikes alone.
6. **Naolib's docked bikes in Nantes:** JCDecaux's Cyclocity feed for the contract `nantes` (GBFS v3). On the night of
   2 to 3 December 2026, 107 of its 120 stations were not installed and 79 bikes were rentable at 13. The provider
   `naolib` the apps know is Naolib Micromob', the scooters, which has no app, while these bikes are rented in
   JCDecaux's Naolib app. Answered on 3 December 2026 (Desk [547], own): when they go on the map they get a provider of
   their own, named after the service, whose link opens JCDecaux's Naolib app (`com.jcdecaux.vls.nantes`). They stay
   held until more of the stations are open.
