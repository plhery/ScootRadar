# Bikes beyond the scooter towns: a plan

Written 30 November 2026, beside the bikes beta (docs/bikes-beta.md). Built so far: public feeds of bikes alone in
towns that already have scooters, marked `bikesOnly` in the catalogs (src/lib/regionalScooterSystems.ts), and, since
the evening of that day, towns with bikes and no scooters on the website: Paris first (Dott's and Voi's e-bikes),
then the other towns of the table below from providers the apps know ("Built: towns of bikes alone" below). Not built:
Greater Manchester, Lime's towns of e-bikes alone, bike towns in the apps, and bike providers the apps don't know. This page is the design for them, with the counts a survey of public feeds gave that
day (GBFS only, at most one request a second per host, no rider app).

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
| Dresden | Lime | 1,230 | an e-bike-only region of Lime's rider map in a scooter town of other operators: on the map since 30 November 2026, `bikesOnly` (docs/lime-app-map.md, "E-bikes") |
| Urbana–Champaign | Veo (iuc) | 1,093 | |
| College Station | Veo (tam) | 892 | |
| Ghent | Dott | 652 | |
| Colchester | Dott | 552 | |
| Tuscaloosa | Veo (ala) | 388 | |
| Corvallis | Veo (osu) | 307 | |
| Bend | Veo (bnd) | 209 | |
| Nice | Pony | 137 | Lime's Nice: 35 free, 1,028 docked |
| Mons | Dott | 124 | |
| V'Lônes (Lons-le-Saunier) | Voi (406) | 100 | |
| Roskilde | Dott | 91 | |
| Greater Manchester | Beryl | 64 | mostly docked elsewhere |
| Brunel University | Dott | 56 | |
| Basque Country | Pony | 38 | |
| Limoges | Pony | 23 | |

Lime's e-bike-only zones beyond its scooter zones (Birmingham and Coventry, London, St. Petersburg, Melbourne and
others, 360 cells) and its 26 regions with e-bikes and no scooter zone (Utrecht, Lausanne, Genoa, Rotterdam, Kyoto,
Oslo, Paris and others, 1,794 cells) are in docs/lime-app-map.md, "E-bikes": they come from its rider map, so they
would be towns of the catalogs read by the Lime session, not `bikesOnly` public feeds. Dott Bourgoin-Jallieu (177
scooters, 42 e-bikes) is a scooter gap, not a bike town.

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

Not added: Beryl's Greater Manchester, 62 free bikes beside about 1,040 at its stations, whose middle is on the edge
of Salford's box; and Lime's Paris and Nice, mostly docked, which come from its rider map (step D, docs/lime-app-map.md,
"E-bikes"). Each town's box is its bikes' spread that evening, the farthest hundredth on each side left out where it
lay far off (College Station and Tuscaloosa had a bike in another state), plus about 500 m. How it works:

- **Catalog.** `bikesOnlyProblem` accepts an area in a town of the scooters, within its bounds, as before, or in a
  town no scooter system names: a bike town, no wider than a town may be, whose middle is in no scooter town of its
  country (else it is most likely one of them under another name). `REGIONAL_BIKE_CITIES` merges them. They are in
  none of the generated lists: `COVERED_CITIES`, the start city, the landing pages and the apps' catalogs.
- **Answers.** `BIKE_COVERAGE` (src/lib/feedCoverage.ts): a request asking for bikes there is not `outsideCoverage`.
  `providersForViewport` and `isPointCovered` take the kinds asked for, scooters alone by default, as the apps ask.
- **Totals.** The city totals count a bike town's bikes, and never a scooter: a scooter counts only among the scooter
  towns, so none near Houilles, whose box Voi's Paris reaches, counts in Paris. A failing feed of bikes alone is
  named apart (`bikeFailedSources`), at overview zoom too, only to a request for bikes.
- **Website.** The address search sends `bikes: true`: the bike towns are found as the cities with scooter data are
  and covered, whatever is chosen. With Scooters chosen in one, the dock says "No scooters here, but bikes" with a
  Show bikes button (`bikesHere`). The apps don't send it, and are answered as before.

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
1.5.4) carry the scooter towns, boxes and provider lists compiled in: they don't list a bike town, call it not
covered, and may not ask the API there at all. Bike towns in the apps need a release whose generated catalogs carry
the kind; until then they are the website's.

## Providers the apps don't know

Free-floating bikes in public feeds, by provider. A town in bold is already a scooter town of ours.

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

## Docked bike shares, for scale

590 public systems answered with stations: about 177,000 stations and 465,000 docked bikes. Japan 79,000 (4
systems), United States 70,000 (50; Citi Bike alone 35,500), France 62,000, Switzerland 41,000, Germany 40,000, Spain
25,000, Poland 18,000, the Netherlands 17,000, Belgium 17,000 and Canada 14,000. They need stations as places with
counts (the beta's phase 3), not vehicles.

## Decisions for the user

1. **Bike towns with Scooters chosen:** found by search, with a dock that offers bikes (recommended), or hidden until
   Bikes is chosen.
2. **Bikes docked at virtual stations** (Lime Paris 7,095, Lime Nice 1,028, Pony Marseille ~590): show each at its
   spot as a free bike now, or wait for stations.
3. **First unknown providers**, which go with an app release: recommended Inurba (Gdańsk), Donkey and Swabi in towns
   we cover, then Cooltra and Check with a Dutch catalog.
4. **When to release:** bike towns and new providers both need the apps' generated catalogs, so one release can
   carry both.
