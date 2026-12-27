# Lime authenticated operating-area map

The user authorized rider-map access on 24 October 2026 and signed into the
publisher-signed Android app 3.286.0. Its signer was checked against Lime's
[app-link association](https://limebike.app.link/.well-known/assetlinks.json).
This unofficial adapter supplements the existing public feeds. It does not
replace Swiss national data, public Lime GBFS, or the other operators' feeds.

## Whole operating areas

`data/lime-app-regions.json` records the reviewed markets, publisher service
polygons and their public source documents. The first markets are Deva,
České Budějovice, Querétaro, Naha, Doha, Santiago and Brisbane. Coverage includes
all the recorded operating polygons, including Brisbane's separate
Wynnum/Manly and Sandgate/Shorncliffe areas and Doha's outlying tracks.
These seven were the first complete market footprints; the markets
added since are under [every market the map lists](#every-market-the-map-lists-october-2026).

The app's `GET /api/rider/v2/map/static_elements` returns the outline-document
URLs under `zones_physical_attributes.region_zones`. Each public
`https://assets.lime.bike/zones_attributes/…` document identifies its region
and contains `zone_info`. The catalog uses `service_zone` polygons whose
`vehicle_types` include `scooter`, decoded as Google polylines at precision 5.
No rider credentials are sent to the assets host. Source URLs and versions
remain reviewable in the catalog input.

A wide map request can return only vehicles near its centre even when its
reply has fewer than 200 pins. In a live check, subdividing a wide Czech view
only when capped missed vehicles from the original view. The collector now
covers the entire service polygons with local cells at most 1,500 m across,
including empty portions and separate polygons. Cells outside the polygons
are omitted. This prevents an uncapped local sample from being mistaken for
complete coverage of a large box.

The current map response is limited to 200 nearest pins. A capped local view
covers its cell when the returned radius reaches beyond every cell corner,
with a 50 m margin; otherwise the collector subdivides it. A capped response
with mixed or repeated identifiers does not establish that radius. Depth,
request and time limits fail the collection if completeness cannot be
established: 256 calls, and 32 minutes since 13 December 2026, the 256 calls
at one account's twelve a minute and half as long again (`LIME_SWEEP_MAX_MS`).
The 15 minutes before could not hold an idle sweep of more than 180 views:
London's e-bikes from Paddington to Holborn (`lime_gb_app_london_bikes_029`,
3,511 bikes in 184 views on 9 December) failed every sweep from 18:09 UTC on
11 December, after 15 minutes and about 180 calls each, and left the map the
next afternoon. Parent observations are retained and those parent views are
queried again on warm refreshes: a live Brisbane child view omitted a valid
scooter seen in its parent, despite returning no pins. Discarding the parent
would therefore lose a known available scooter. Since 14 November 2026 a
warm refresh reads them after the views under them: a sweep starting where
someone looks reads the finished view there first, so a dense middle capped
twice shows its first scooters one call in, not three. The plans are saved
beside the snapshot in `lime-plans.json`, every minute and on shutdown
(`LimePlans` in `server/limeApp.ts`), and a restart takes back those used within
the last four days (`LIME_PLAN_MAX_AGE_MS`), each while its views at the top are
still its group's; until 14 November 2026 a restart lost them all, so each
group's next sweep read its capped views first again: in the hour after that
day's 03:04 UTC restart, 14 of the 56 times a Lime group was opened its first
scooters showed more than 15 seconds in, though all but one sweep started within 15. Nearby
pins outside the owned cell still count toward the cap;
only positions inside that cell and a reviewed service polygon are published.
The source's selection behaviour was checked against a conservative complete
scan and overlapping reference views. It remains an unofficial protocol.

The conservative České Budějovice scan returned 349 scooters in 65 requests.
The optimized scan returned 348 in 13 requests a little later. Both recovered
all 200 vehicles that remained in the centre reference views. Changes in
counts between scans are expected for a live fleet. Reference checks exclude
vehicles outside the operating polygons and vehicles that moved between
reference calls.

The registered grid was retrieved in every market on 24 October 2026.
[Machine-readable audit](../data/lime-app-audit.json) binds these checks to the
polygons and local query groups; all 1,091 stationary references were recovered.
Counts are inventory snapshots at different times, not a simultaneous fleet total.

| Market | Local cells | Refresh groups | Scooters | Stationary references |
| --- | ---: | ---: | ---: | ---: |
| Deva | 5 | 2 | 126 | 110 |
| České Budějovice | 13 | 4 | 344 | 198 |
| Querétaro | 16 | 4 | 579 | 199 |
| Naha | 22 | 6 | 234 | 186 |
| Doha | 126 | 32 | 325 | 25 |
| Santiago | 97 | 25 | 2,656 | 188 |
| Brisbane | 77 | 20 | 3,146 | 185 |

The 93 groups cover 356 initial local cells. The observed complete query plan
uses 416 map requests, including parent views retained on warm refreshes:
34 minutes 40 seconds at the five-second minimum spacing, before network
latency. They were swept every hour while nobody looked until 25 October 2026;
see below for the cadence that makes room for every Lime market.

Santiago's geographical city centre is outside the published service areas.
The Lime catalog's reference point is inside its main service polygon, while
the collector covers every recorded polygon. The shared Santiago destination
keeps the city centre already registered by the other operators. City coordinates elsewhere include
[GeoNames data, CC BY 4.0](https://www.geonames.org/about.html).

## E-bikes, since 30 November 2026

Until bikes came in beta (docs/bikes-beta.md) each view asked for scooters
alone (`vehicle_filter` `["scooter"]`), so no bike came back to leave out. On
30 November 2026 the research account asked one view of central London, a
cell of London's own grid, for `["scooter","electric"]`, the name Lime's zone
documents give its e-bikes: Lime answered HTTP 200 with 200 pins, the cap,
189 of them e-bikes (`type` and `sub_type_name` `"electric"`, battery 9 to
100%) and 11 scooters, every pin with the same fields (`id`, `type`,
`sub_type_name`, `pin`, `location`, `secondary_id`, `provider` `"Lime"`,
`battery_percentage`), no range and no price. The app's own filter
(`/api/rider/v1/views/vehicle_filter_banner/show`, read once after) names
`"scooter"` and `"bike"` for its Scooters and Bikes; `"bike"` was not tried,
since `"electric"` answered.

So a view of bikes asks for both in the one call (`LIME_VEHICLE_FILTER` in
`server/limeApp.ts`): a second call per view for bikes would have passed the
accounts' 216 a minute at the peak (153 a minute, 33,490 Lime map calls in the
24 hours to 30 November 2026).

From 00:14 UTC on 30 November 2026 every view asked so. Since that evening
only the groups someone views with Bikes or Both do, for a minute and a half (three
minutes until 23 December) after each such request (`LimeBikeViews`, as long as `LIME_WATCH_MS`), and the others ask for
`["scooter"]` (`LIME_SCOOTER_FILTER`), as before bikes: e-bikes take a view
past the cap where they are many, and those calls went to bikes nobody looked
at. A sweep of scooters alone keeps a plan of its own (`limePlanKey`, the
group's id and `|scooters`), since a plan split for e-bikes is never joined
again; a sweep with bikes keeps the group's own key, whose plans from 30
November were split for both. A request for bikes has a group last swept
without them swept at once, and the answer stands its last e-bikes faded
until that sweep ends (docs/bikes-beta.md, "Lime's bikes on demand").
`scootradar_lime_account_bike_requests_total` counts the calls that asked for
e-bikes, by account. A pin `"electric"`, or `"bike"`, which the
app's parsers read as the same, is an e-bike (`vehicle_type` `"ebike"`) with
its battery; `"manual"` a pedal bike (`"bike"`), without one; mopeds,
gliders, pods and kinds not known are left out. A bike has no range
(`range_m` null, never estimated from Lime's scooter battery figure) and no
price, as docs/bikes-beta.md says.

The cap counts both kinds: a view of 200 pins of both is split as one of 200
scooters is, and a capped view with a pin left out (a moped, another app's
vehicle) is not taken as covered. Bikes cost calls only where they take a view
past the cap: central London's view, read once a sweep with its 11 scooters,
is now read with its four quarters, five calls. Zürich, the market read most
(about 6,400 calls a day), costs none more: MobiData BW's copy of Lime's
Zürich feed listed 727 scooters and 715 e-bikes on 30 November 2026 at 00:15
UTC, at most 99 vehicles in any of its 63 views.

Until the evening of 30 November 2026 bikes were read only inside the scooter
zones, whose cells and towns the catalog holds. Lime's zone documents of 27 and 28 October 2026 have
e-bike-only service zones in six of the registered regions, 360 cells of
1,500 m beyond their scooter zones (Birmingham and Coventry 113, London's
"SZ E-bike London" 100, St. Petersburg 97, Melbourne 42, Giovinazzo near Bari
7, Canberra 1), and 26 regions with e-bikes and no scooter zone, 1,794 cells
(Utrecht, Lausanne, Genoa, Estérel, Nice, Paris-Saclay, Rotterdam, The Hague,
Kyoto, Oslo, Paris, Sophia Antipolis, Dresden, Barcelona and others). Reading
them would take towns the apps' coverage catalogs do not have: since 30
November 2026, 14 of the 26 are read, Dresden and 13 towns of bikes alone,
and the six regions' zones beyond their scooters, on the website only (below).

Since 28 December 2026 Dresden, Sophia Antipolis and Paris-Saclay are read from
Lime's public feeds instead (`lime_de_dresden`, `lime_fr_sophia_antipolis` and
`lime_fr_paris_saclay`, on `data.lime.bike`), which list the same e-bikes with
no account: 216 views a sweep fewer, 432 of the idle budget, 19,107 of 25,920
in all. Eleven regions of e-bikes alone stay on the rider map. Should a public
feed close, its market is in this repository's history
(`data/lime-app-regions.json`, before that change), to be put back with its zone
document read again. What follows is how the regions were added.

Dresden's was read from 30 November 2026, after a rider there missed Lime: the
town is in the catalogs for Bolt's and RideMovi's scooters, so its e-bikes add
no town. That day the research account asked `static_elements` at its centre
(region `N42A5JSIW6CJR`, zone document 351, whose one service zone,
`vehicle_types` `["electric"]`, is the same as in version 338 of 25 October),
and one view of its middle cell as the collector asks: 200 pins, the cap, all
e-bikes, battery 13 to 100%, the farthest 974 m from the middle, so the view
is split. The market is in `data/lime-app-regions.json` with `bikesOnly: true`,
which the generator writes on its catalog entry and so on each of its 14
groups (55 views, `lime_de_app_dresden_000` to `_013`): they are
`REGIONAL_BIKE_SYSTEMS`, out of every scooter list, total and alert, as the
public feeds of bikes alone are (docs/bikes-beta.md), and `bikesOnlyProblem`
lets a bike system have Lime's rider-map keys. The cache reads them through
Lime's accounts as its scooter towns' groups (`withLimeAppCollectors` is given
the bike systems too, in `server/scooter-cache.ts`), with the same vehicle
filter, and keeps their bikes alone (`LimeMapCollector`): a scooter there
still counts towards a view's cap. A view wakes them only for a rider asking
for bikes (`feedsForQuery`), the six nearest as elsewhere; nobody looking,
they are swept every three days, by day in Dresden. Their bikes count in
`scootradar_feed_bikes`, and none in `scootradar_feed_vehicles`.

It has had no full-area audit, which counts scooters and would have taken a
hundred calls or more: `npm run check:providers` takes a market of e-bikes
alone without one and counts its plan at twice its views, 110 of the idle
budget's 25,920 (16,925 with Dresden), about 37 calls a day while nobody looks.

Thirteen more came the same evening, the same way (`bikesOnly: true`, the
electric service zones of each region's current zone document as its
polygons): Aalborg, Barcelona, Burnaby, Sophia Antipolis (Lime's "CASA"),
Castlebar, Estérel Côte d'Azur, Genova, Hobart, Kyoto, Napoli, Paris-Saclay,
Santa Margherita Ligure and Vallée Sud Grand Paris, 186 groups and 725 views.
The research account asked `static_elements` once at each region's middle (17
calls, with four of those left out below) and one view of its middle cell (16):
Aalborg, Barcelona, Estérel, Genova, Hobart, Kyoto and Napoli held 200 pins,
the cap, all e-bikes; Vallée Sud Grand Paris 156 and a scooter, Paris-Saclay
153, Burnaby 109 and 56 scooters, Castlebar 64, Sophia Antipolis 38 and Santa
Margherita Ligure 20. Unlike Dresden's, their towns have no scooters in any
catalog, so they are towns of bikes alone (docs/bikes-catalog-plan.md, "Built:
towns of bikes alone"): the website's search finds them, the apps' only after
a release. The 14 regions of e-bikes alone take 1,560 of the idle budget's
25,920 (18,375 in all), about 520 calls a day while nobody looks.

The zones beyond the scooter zones came later that night. The research
account read each of the six regions' current zone document once (London
15863, West Midlands 308, St. Petersburg 512, Melbourne 3330, Bari 477,
Canberra 285, six calls): their e-bike-only zones now reach 464 cells beyond
the scooters' views, where October's reached 360. Each zone is a `bikesOnly`
market in `data/lime-app-regions.json`. One whose middle is in a scooter town
has that town's name, region, middle and time zone, beside the town's own
market, and its catalog entry takes `_bikes` after the town's id
(`lime_gb_app_london_bikes_000` on): London's ("SZ E-bike London" and
Borehamwood), Birmingham's, Coventry's, Port Phillip's (Lime's Melbourne
e-bike zone), St. Petersburg's and Canberra's (Bridge 5). One whose middle is
in no scooter town is a town of bikes alone: Potters Bar, beside London;
Solihull, Wolverhampton, Walsall and Sandwell, in the West Midlands; and
Giovinazzo, near Bari.

A market of e-bikes in a region with scooter zones leaves out every view that
lies wholly inside one of them (`limeAreaGrid`'s `readElsewhere`,
`limeAreaHoldsBox`): the scooter groups read the bikes there for a view of
bikes, and keep those inside their zones. A view on a scooter zone's edge is
read by both markets, its bikes counted once (`vehicleKey`). The collector
tells a town's two markets apart by their kind (`serviceOutlines`, keyed by
region, town and `bikes`), so a bike group keeps the bikes inside the e-bike
zones and a scooter group those inside its scooter zones. The twelve markets
are 145 groups and 565 views (London 221, St. Petersburg 114, Birmingham 64,
Port Phillip 62, Coventry 28, Solihull 23, Walsall 16, Wolverhampton 12,
Sandwell 9, Giovinazzo 7, Potters Bar 6, Canberra 3): 1,130 more of the idle
budget (19,505 of 25,920 in all), about 375 calls a day while nobody looks.
October's 360 cells suggested about 720: the zones have grown since, and the
views on the scooter zones' edges are read for both. How the towns count
these bikes, on the website only, is in docs/bikes-catalog-plan.md, "Bike
areas past a scooter town's box".

Left out: Lausanne, in Switzerland, by the user's choice; Rotterdam, The
Hague, Tilburg, Utrecht and Zwolle, for want of a Dutch catalog, whose e-bikes
come from CROW's open list since 28 December 2026 (docs/bikes-catalog-plan.md,
"Then: Lime, Dott, Voi and Bolt in the Netherlands"); Lime's Paris
and Nice, whose e-bikes are mostly docked at its stations; Getafe, Geelong and
Oslo, whose middle views were empty and which Lime's live list of regions of 8
November 2026 no longer names.

Cassis, a region of its own whose middle is in Marseille's scooter box while
its zone reaches past it, is a bike area of Marseille's since the same night,
the same way: Lime's scooters in Marseille come from its public feed
(`lime_fr_marseille`, 1,387 scooters and no bike that night, none east of
5.49° or south of 43.21°), so its market, named Marseille, keeps the town's id
(`lime_fr_app_marseille`, no `_bikes`). The research account read its zone
document once (version 124, one service zone of e-bikes) and one view of the
town (105 e-bikes). 5 groups and 17 views: 34 more of the idle budget, 19,539
of 25,920 in all.

## Every market the map lists, October 2026

On 25 October 2026 the rider map's static elements were read once for each
town [Lime's locations page](https://www.li.me/locations) lists. Besides the
seven above, they name 186 regions. Fourteen have no scooter zone, only
e-bikes: Burnaby, Estérel Côte d'Azur, Nice, Paris, Dresden, Heidelberg,
Castlebar, Naples, Delft, Rotterdam, Tilburg, Utrecht, Zwolle and Barcelona.
Oostende's one scooter zone is a demo. New York's zones, the Bronx and
Queens, hold all 5,130 scooters of Lime's public New York feed, which the map
already reads, so it is left out too. The other 170 regions make 211 markets,
14,980 local cells, about 17,500 requests a sweep.

The locations page is not the whole list: it names no town in the West
Midlands, where Lime's region has scooters in Birmingham and at the
University of Warwick. The static elements name the region nearest the view,
even one far from it (Slough's is London's, Telford's the West Midlands'), so
each large city no known polygon or public Lime feed covers is read once too.
In the United Kingdom, its 54 cities of 150,000 people or more found 16
regions besides: ten list e-bikes only, Bristol's and Edinburgh's only
scooter zones are a test and a demo, and Derby, Sheffield, Stoke-on-Trent and
York have scooter zones but no scooter near their centres, and none is a
trial area. Nottingham's and Oxford's, on the locations page, held no scooter
in their whole scooter zones: Lime rents e-bikes in both.

On 27 October 2026, 278 more towns that no known polygon or public Lime feed
covered were read the same way, most of them in Canada, the United Kingdom,
Chile, France, Mexico and Japan. They found 50 new regions. 27 have no
scooter zone, Oslo, Cambridge, Toulouse, Bordeaux, Osaka, Kyoto, Bogotá and
Medellín among them. Of the 23 with scooter zones, Bergen's, Viña del Mar's,
Saskatoon's, Regina's, Red Deer's, which also serves Lacombe and Blackfalds,
and Waterloo Region's held scooters and are registered below. Waterloo
Region's one zone covers Kitchener, Waterloo and Cambridge, so its market is
named after the region, and search finds it by each town. Dublin's, Be'er
Sheva's and Puebla's only scooter zones are demos, and Toronto's, which bans
shared scooters, are a dogfooding programme and an offline-pause feature.
Lime's public feeds already cover its Marseille, Paris West, Mississauga,
Ottawa and Tel Aviv regions, which Aix-en-Provence, Argenteuil, Brampton,
Gatineau and Jerusalem led to. Sharjah's, Oshawa's, Le Havre's, Lyon's,
Tours's, Tauranga's and Guadalajara's, in Zapopan, held no scooter near their
centres, and Sapporo's one zone is a trial at Es Con Field, in Kitahiroshima,
with none near it.

Zoomed out, the map lists the regions themselves. `static_elements` at zoom 5
answers with `regions`, each a region token, its name and its bounds: every
region whose bounds meet the view, at most 50 a reply, ordered by their
southern edge, so moving the view's southern edge up to the last one's pages
through them. On 28 October 2026 seven requests read the whole world: 270
regions. They include all 158 regions registered before, and leave out the
dormant ones the town probes had found, as Sharjah's, Oshawa's and North
Vancouver's, so the list is what the app shows as live. 46 were not known,
two of them test regions, and 36 of those have scooter zones. Lime's public
feeds already cover 14, from Calgary, Edmonton and Vancouver to Washington,
Lille and Uppsala; Harrisburg's only zone is a demo and the Mayo Clinic's, in
Florida, one empty campus; and six are Swiss. Thirteen markets of ten regions
held scooters in their full-area audits that night and are registered below:
Feldkirchen bei Graz
(Lime's Graz South region, around Graz's airport), Klosterneuburg and
Korneuburg, near Vienna; Chania; Érd, Százhalombatta and Diósd, the three
zones of Lime's Pest South region, each a town of its own; Ragusa and Marina
di Ragusa, 16 km apart in one region; Ishigaki and North Ishigaki, Lime's
South and North Ishigaki regions; San Marcos, Texas; and UNC Charlotte, the
university's campus, a region apart from Charlotte's. Kortrijk's, Mechelen's,
Lucca's and Keszthely's, on Lake Balaton, and Volos's, found by a town probe,
held no scooter near their centres at midnight, nor anywhere in their zones in
full-area audits at midday on 28 October: dormant regions, left out. Of the
Swiss regions, Basel's, Opfikon's, Uster's and Zurich's are in the national
feed; Sion's and Kloten's are not. Both are registered in Switzerland's own
catalog, `data/swiss-scooter-feeds.json`, which holds only app maps, each in
the town of one of the open data's areas (`swissCatalogProblem` in
`scripts/country-catalog.mjs`), so their scooters count under the towns' areas
with the other operators'. Kloten's zone is apart from Lime's Zürich and
Opfikon zones, which the national feed lists. No feed lists a scooter in Sion,
so it has an area of its own, Lime's zone and 1 km around it, centred on the
town's GeoNames coordinates, and its German name, Sitten, finds it. Sion's 95
scooters all moved between its two reference views that night, leaving none to
check the scan against; audited again at midday, 43 of its 97 stood still, and
the scan found all of them.

Read again on 8 November 2026, in 23 requests, the list held 264 regions and
none that wasn't known. Six had left it: Vaughan, Waterloo Region, Saskatoon
and Red Deer, closed for the winter since 1 November (their seasonal pauses),
Stockholm, whose permits went to Voi and Bolt, and Oradea, which held a single
scooter in October; neither of these two is in the catalog.

Basel's, Uster's and Zurich's joined that catalog on 31 October 2026 as a standby
for sharedmobility.ch, which stopped serving any provider that morning and took
them off the map: Lime publishes no feed of its own for them. The national feeds
stay their source, with prices, ranges and rental links the rider map doesn't
give. While one serves, its market's groups are skipped without asking Lime, and
are emptied within 5 seconds of its coming back, so no scooter counts twice. Once
it has shown nothing for 15 minutes, by its positions' age, so a feed that freezes
counts too, they are read as any Lime market, except every hour (every 30 minutes
until 23 December 2026) rather than every three days: about 2 requests a minute while
nobody looks, only during an outage (`withLimeStandby` in `server/swissAppMaps.ts`). Checked
again at 01:50 UTC on 3 December 2026, with Uster's national feed 4 hours 16
minutes old: Lime's partner GBFS (`data.lime.bike/api/partners/v1` and `v2`)
answers 404 for zurich, zuerich, basel and uster, where Opfikon's answers.
MobilityData lists the three at MobiData BW's copies
(`api.mobidata-bw.de/sharing/gbfs/v3/lime_<town>/gbfs`), and those mirror
sharedmobility.ch's: Basel's 385 scooters in both, and Uster's as old to the
minute. So the national feeds stay their source and the rider map their standby
(Uster's held 123 that night). A view wakes
its groups at once, as anywhere, and Zürich is looked at around the clock: from 01:00
to 08:00 UTC on 1 November 2026 the three markets took about 26 of the 36 (24 to 28 by
the hour), 85 to 90% of the rider map's collections, and every turn of the two
accounts Zürich's six busiest groups fall on. Their scooters then show no price, as
Kloten's and Sion's.
Opfikon's are dropped from Zürich's groups by the town's outline, as Lime's own
feed there lists them. The audit of a market not yet in the catalog has to keep
every scooter: `systemServesPoint` drops those of a town its operator doesn't
serve, and Zürich has an outline.

In Germany, 49 large cities were read: 12, Leipzig among them, found no
region, 20 regions without a scooter zone, as Mannheim's, Karlsruhe's and
Kassel's, and 11 a region already known. Of the six new regions with scooter
zones, Ludwigshafen am Rhein's, Osnabrück's, Paderborn's, Reutlingen's and
Ulm's held no scooter in their whole scooter zones, Reutlingen's in Sankt
Johann and Münsingen neither, on 25 October 2026. Stuttgart's region serves
Pforzheim, Böblingen, Sindelfingen and Waiblingen; its Stuttgart zone is left
out, as Lime's MobiData BW feed, which the map already reads, held 1,410 of
the 1,470 scooters inside it.

In Italy, Lime's regions of Bergamo, Brescia, Firenze, Lago di Garda, Parma
and Livorno, which serves Pisa, held no scooter in their whole scooter zones
on 25 October 2026, and neither did Stromboli's zone in Catania's region.
Firenze has banned shared scooters since 1 April 2026.

In Poland, 15 of Lime's 21 markets held no scooter in their whole scooter
zones on 25 October 2026: Bielsko-Biała, Bydgoszcz, Gliwice, Katowice and
Chorzów, Kielce, Kołobrzeg, Koszalin, Łeba, Legnica, Mielno, Olsztyn, Płock,
Toruń, Władysławowo and Zamość. Kołobrzeg, Łeba, Mielno and Władysławowo are
Baltic seaside resorts; check them again in summer.

In Austria, Lime's Salzburg region held no scooter in its whole scooter zone
on 25 October 2026. In Sweden, neither did its Stockholm region, in Stockholm,
Bromma or Solna and Sundbyberg: Stockholm's permits went to Voi and Bolt alone
from 1 July 2026. In Denmark, neither did its Aarhus region. In Czechia,
neither did its Praha, Liberec and Olomouc regions: Prague has banned shared
scooters since 1 January 2026. In Hungary, neither did its Balaton region, 17
zones on the lake's south shore from Siófok to Balatonberény, nor Fót, Göd and
Zalaegerszeg; check the Balaton resorts again in summer. In Romania, neither
did its Arad, Brașov, Constanța and Galați regions, and Oradea's held a single
scooter; check Constanța, on the Black Sea, again in summer. In Bulgaria,
neither did any of its six regions, Sofia, Plovdiv, Varna, Burgas, Ruse and
Stara Zagora; check Varna and Burgas, on the Black Sea, again in summer.
In Belgium, neither did its Brussels region: Lime's public Brussels feed
lists e-bikes only, and Brussels bans shared scooters from 1 January 2027.
In Spain, neither did its Madrid, Alcorcón, Málaga and Sevilla regions:
Madrid revoked Lime's, Dott's and Tier's scooter licences in September 2024.
In Japan, neither did the Chiba and Kawasaki (Takatsu) zones of its Tokyo
region, on the morning of 26 October 2026, so they are left out. In
Australia, neither did its Gold Coast region, where Lime rents e-bikes, nor
its Sydney region, a single small zone in St Peters, nor, on the morning of
27 October, its Perth region: the City of Perth suspended e-scooter hire on
5 June 2025, and its scheme ran with Beam and Neuron. In Mexico, neither did
its Ciudad de México and León regions: SEMOVI's Mexico City scooter pilot
ended on 31 August 2026. In Canada, neither did its New Westminster and
Victoria regions, on the evening of 25 October 2026, local time: Lime rents
only e-bikes in both, and New Westminster isn't in British Columbia's e-scooter
pilot. In the United States, neither did its Charleston and Grand Rapids
regions, on the evening of 25 October 2026, local time: Lime runs e-bikes in
Charleston, with MUSC Health, and Grand Rapids made Veo its only operator from
1 September 2026. Nor did Newport, WA, in Spokane's region, on the night of
25 to 26 October, Pacific time: its city council had Lime take its scooters
away on 3 June 2024. Nor did Carthage, Missouri, and Norman, Oklahoma, on
26 October, Central time: Carthage's city council voted on 26 May 2026 not to
bring Lime's scooters back for the summer, and Norman lists only Veo among the
companies licensed to rent e-scooters there. Nor did Cleveland, Cleveland
Heights, Columbus, West Palm Beach and Wilmington, North Carolina, on the
evening of 26 October, Eastern time: Cleveland names Bird and Veo as its
permit holders, Columbus made Veo and Spin its only scooter operators under
a five-year agreement (Axios, 26 August 2026), West Palm Beach names no
operator, and Wilmington runs no scooter program. Nor did Birmingham, St.
Louis, New Haven, Missouri, Overland Park, Plano and Denver, that evening,
local time: Birmingham's council permitted Lime through 30 June 2024, Lime
paused its Overland Park pilot indefinitely, Plano lists no current
operator, Denver's scooters are Veo's alone since 16 May 2026, and Bird's
St. Louis feed held its fleet while Lime's zone was empty. Farmington, Utah,
held 2 scooters in each of three audits, on 26 October by night and in the
afternoon and on the morning of 27 October, Mountain time, and never a
stationary one to check them against. A fourth, on the morning of 29 October,
found 5, none of them the 2 seen before, around Station Park and Lagoon, and
the one stationary scooter, so it was registered then. In the United
Arab Emirates, neither did Al Mirfa and
Madinat Zayed, in Al Dhafra, the two far zones of its Abu Dhabi region, in the
afternoon of 26 October 2026, Gulf time.

- Zones named as demos, tests, warehouses, events or temporary areas are left
  out, as Rome's three temporary areas and Dortmund's warehouses. So is the
  Tempe zone of Lime's Phoenix region: Lime's public Tempe feed holds it.
- Each town a region serves is a market of its own, named after it: a town
  of its own by GeoNames' municipality codes, or a city the map already
  lists. Lime's Düsseldorf region also serves Neuss and Hilden, and Munich's
  Dachau. A zone over 10 km from every other zone of its region is a town of
  its own too, as Newport, WA in Spokane's region, Stromboli in Catania's,
  Madinat Zayed and Al Mirfa in Abu Dhabi's, and the University of Warwick,
  in Coventry, in the West Midlands'.
- A market takes the city the map already lists for its town, with its
  centre, region and time zone. A new town's come from
  [GeoNames, CC BY 4.0](https://www.geonames.org/about.html), and its centre
  is moved into the polygons where GeoNames' lies outside them, as Montréal's:
  Lime's only scooter zone there is Parc Jean-Drapeau, as the city bans shared
  scooters from its streets.
- A town inside its neighbour's zone shares its market, whose views cover
  both. It is one of the market's `towns`, with its centre and box: each
  refresh group gives it an area where its box meets a view, and its scooters
  count under it by its outline in `data/town-outlines.json`. Garden City is
  one in Boise's market since 29 October 2026, Council Bluffs and Carter
  Lake, Iowa, in Omaha's since 30 October, each with its `region`, the state
  it is in where that is not the market's, and South Salt Lake in Salt Lake
  City's since 31 October.
- A scooter in an outlined town that Lime has as neither a market nor one of
  their `towns` is left out, as in any feed since 31 October 2026 (see **Town
  outlines** in [american-scooter-feeds.md](american-scooter-feeds.md)):
  19 stood in Culver City that day, all inside Lime's Los Angeles zone, where
  the City's only operator is Bird, and 10 in Grugliasco, inside Torino's,
  where the Città metropolitana authorised only Dott and Voi. Of 394,047
  points sampled across the 211 markets that day, only Los Angeles's (1.3%)
  and Torino's (1.6%) fell in such a town.
- No public Lime scooter lies inside the markets' polygons: Lime's public
  feeds in Tempe (805 scooters), New York (5,171), Lisbon (2,737),
  Frankfurt (3,630), Wuppertal (947), Arlington's and Washington's near
  Alexandria (35), Oakland's near Berkeley (11) and MobiData BW's, outside Stuttgart's zone, were checked
  against them. One edge is shared: Montgomery County's
  region meets Washington's at the District line, and Lime's public
  Washington feed reaches 39.0046° N, so a scooter of its Washington fleet
  parked just over the line, as one was in Silver Spring, 53 m north of it,
  shows in both.

Each market is registered once its full-area audit, as above, finds every
stationary reference scooter, country by country:

| Registered | Markets | Local cells | Refresh groups | Scooters | Stationary references |
| --- | --- | ---: | ---: | ---: | ---: |
| 25 October 2026 | United Kingdom: London, Birmingham, Coventry, Milton Keynes, Salford | 336 | 86 | 4,895 | 264 |
| 25 October 2026 | Germany: 39 markets, Berlin, Munich, Hamburg and Cologne the largest | 2,318 | 594 | 58,459 | 1,595 |
| 25 October 2026 | Italy: 10 markets, Rome, Milan, Turin and Catania the largest | 738 | 188 | 12,534 | 658 |
| 25 October 2026 | Poland: Warsaw, Poznań, the Tricity, Kraków, Łódź, Wrocław | 525 | 133 | 14,834 | 504 |
| 25 October 2026 | Austria: Vienna, Linz, Innsbruck, Klagenfurt, Wels | 276 | 70 | 2,987 | 140 |
| 25 October 2026 | Sweden: Göteborg, Malmö | 188 | 47 | 2,750 | 144 |
| 25 October 2026 | Denmark: Copenhagen, Odense | 107 | 28 | 1,291 | 29 |
| 25 October 2026 | Czechia: Brno, Ostrava | 66 | 17 | 807 | 178 |
| 25 October 2026 | Hungary: 15 markets, Budapest, Szeged and Székesfehérvár the largest | 470 | 122 | 7,760 | 465 |
| 25 October 2026 | Romania: 7 markets, Bucharest, Cluj-Napoca and Iași the largest | 183 | 48 | 6,995 | 351 |
| 25 October 2026 | Greece: Athens, Kifisia, Thessaloniki, Heraklion | 111 | 30 | 4,442 | 252 |
| 25 October 2026 | Belgium: Antwerp | 42 | 11 | 880 | 19 |
| 25 October 2026 | Portugal: Porto, Faro, Oeiras | 59 | 16 | 893 | 128 |
| 26 October 2026 | Japan: Tokyo, Yokohama | 263 | 66 | 2,334 | 23 |
| 26 October 2026 | Australia: Port Phillip | 18 | 5 | 239 | 16 |
| 26 October 2026 | New Zealand: Auckland, Christchurch, Hamilton, Wellington, Palmerston North | 311 | 79 | 4,104 | 392 |
| 26 October 2026 | Mexico: Monterrey and Guadalupe | 29 | 8 | 2,912 | 68 |
| 26 October 2026 | Canada: Ajax, Coquitlam, Laval, Montréal (Parc Jean-Drapeau), Port Moody, Richmond, Vaughan | 190 | 50 | 1,876 | 345 |
| 26 October 2026 | United States: Indianapolis, Raleigh, Cincinnati, Fairfax | 756 | 190 | 1,861 | 213 |
| 26 October 2026 | United States: Tampa, Orlando, St. Petersburg, Winston-Salem, Lansing | 503 | 127 | 3,158 | 253 |
| 26 October 2026 | United States: Los Angeles, Portland, Spokane, Sacramento, South Lake Tahoe, Isla Vista, Spokane Valley, West Sacramento, Tualatin | 1,314 | 332 | 16,042 | 555 |
| 26 October 2026 | United States: Salt Lake City, Boise, Phoenix, Boulder, Scottsdale, Arvada | 766 | 194 | 5,532 | 475 |
| 26 October 2026 | Israel: Ashdod, Eilat | 45 | 12 | 711 | 146 |
| 26 October 2026 | United Arab Emirates: Dubai, Abu Dhabi, Al Ain | 266 | 67 | 2,589 | 69 |
| 26 October 2026 | United States: Dallas, Minneapolis, St. Paul, Nashville, Omaha, Montgomery County, Jacksonville, Richmond, St. Louis Park | 1,318 | 333 | 6,124 | 319 |
| 26 October 2026 | United States: Charlotte | 143 | 36 | 767 | 79 |
| 26 October 2026 | United States: Austin, Milwaukee, Tulsa, Oklahoma City, Mobile, Corpus Christi, Lubbock, Little Rock, Rochester, Edmond, Jenks | 1,830 | 462 | 9,235 | 725 |
| 26 October 2026 | United States: Long Beach, Albuquerque, Grand Junction, Knoxville, Clearfield, North Salt Lake | 619 | 158 | 3,150 | 208 |
| 27 October 2026 | Australia: Canberra | 112 | 28 | 1,374 | 104 |
| 27 October 2026 | United States: Alexandria | 30 | 8 | 350 | 22 |
| 27 October 2026 | United States: Tucson, Bellevue, Redmond, Everett, Bothell, Berkeley | 444 | 114 | 2,266 | 346 |
| 27 October 2026 | Norway: Bergen | 81 | 21 | 2,107 | 104 |
| 27 October 2026 | Chile: Viña del Mar | 7 | 2 | 295 | 29 |
| 27 October 2026 | Canada: Waterloo Region, Red Deer, Saskatoon, Regina, Blackfalds, Lacombe | 265 | 67 | 1,105 | 46 |
| 28 October 2026 | Austria: Feldkirchen bei Graz, Klosterneuburg, Korneuburg | 49 | 13 | 229 | 29 |
| 28 October 2026 | Greece: Chania | 6 | 2 | 169 | 46 |
| 28 October 2026 | Hungary: Érd, Százhalombatta, Diósd | 56 | 15 | 221 | 34 |
| 28 October 2026 | Italy: Ragusa, Marina di Ragusa | 15 | 4 | 122 | 21 |
| 28 October 2026 | Japan: Ishigaki, North Ishigaki | 173 | 44 | 264 | 48 |
| 28 October 2026 | United States: San Marcos, UNC Charlotte | 36 | 9 | 214 | 20 |
| 28 October 2026 | Switzerland: Kloten | 8 | 2 | 49 | 1 |
| 28 October 2026 | Switzerland: Sion | 45 | 12 | 97 | 43 |
| 29 October 2026 | United States: Farmington | 24 | 6 | 5 | 1 |
| 31 October 2026 | Switzerland: Zürich, Basel, Uster | 126 | 32 | 1,048 | 25 |

Budapest's first audit missed one of its 171 stationary references, 6 m inside
the edge of the local view that should have held it: most likely it was
reported just across that edge, in the neighbouring view, when each was
read. Budapest was audited again that evening, from scratch, and found all 172.

Zürich's audit, around midnight on a Saturday in the town's busiest streets, missed one
of 23 references, 197 m from any edge of its view. Read twice 10 seconds apart afterwards,
that view and the reference view listed the same 11 scooters, that one too, so the
view had lost none: most likely the scooter was rented or held while its group was
read. An audit resumed after a timeout read its reference views after the group
holding them, and "missed" two scooters that may have come since, so it says nothing:
audit a market in one run. The third, unbroken, found all 15.

When the audit and the cache's sweeps shared an account, they shared its limit,
about one request every five seconds. On 24 and 25 October 2026, before the cache's
idle sweeps were slowed to every three days, an audit beside them made the
cache's own Lime feeds fail with 429 for minutes at a time, Doha's and
Santiago's among them. Research now uses a separate account and still stops
at its first 429.

## Cache behaviour

`npm run generate:providers` lays the local cells over these outlines, then
generates the web and iOS catalogs. The same command preserves public GBFS
systems already in a country catalog. A country catalog keeps one entry per
market, its `limeMapGrid`: the grid's corner, its steps, and the cells that meet
a polygon as runs of their indexes (`src/lib/limeGrid.ts`). The site, the cache
and the generators expand it into groups of at most four cells,
`lime_cz_app_ceske_budejovice_000` and on, and the iOS catalog joins a row's
neighbouring cells into one coverage rectangle. Written out cell by cell, each
group added more than a kilobyte to the scripts every map page loads.
`npm run check:providers` checks both generated outputs and requires a successful
full-area audit matching the registered polygons, tile groups and query strategy.
The verified warm query plans of all the registered markets, including parent
views, may take at most half the requests of an idle interval at one every
five seconds.

Each group is an independent cache feed. Looking at one part of a market
wakes its nearby groups rather than rescanning the entire city. Requested
groups go nearest the expiry of what they show first, then in arrival order
(`server/feedScheduler.ts`): a watched group's scooters expire 15 minutes after the
later of the start of its watch and that of its last collection, so repeated polling
cannot postpone an area waiting since before its last refresh. A group a visitor
has panned past, not yet started when its watch lapses, is no longer asked for: it
waits for the slot and turns of the account's idle sweeps, as their groups do (until
10 November 2026 it waited behind the groups on screen, then took the turns of one
someone looks at), and for its own idle turn, unless that has come (until 25
November 2026 it was collected as soon as an idle slot was free, for nobody:
docs/ridemovi-app-map.md, Requests). On
6 November 2026, served in arrival order, a visitor panning across Munich asked for
some forty groups within minutes; the six Berlin groups a viewer had open, asked for
again behind them, waited up to twelve minutes, and five expired. Viewed groups
are selected by their individual assigned cells, including where a group's
enclosing rectangle spans a gap between rows or disconnected polygons. They
use the normal active cadence, but a request collects again only the six
nearest the middle of its view (`LIME_GROUPS_PER_REQUEST`, enough for a phone at
zoom 14), and keeps them watched for a minute and a half (`LIME_WATCH_MS`, three
minutes until 23 December 2026) rather than ten: the map asks every minute while it is
open, and rereads slow down as an account's hour is spent ([An account's hour](#an-accounts-hour)). A view of groups of scooters,
from zoom 15 out, has its six collected again only every ten minutes while their
positions show, since 12 November 2026 (`APP_MAP_WIDE_INTERVAL_MS`,
[OBSERVABILITY.md](OBSERVABILITY.md)); a street's view, every minute. Every Lime town shares the
accounts' 36 requests a minute, four or five a group. On 25 October 2026 a view
of Berlin asked for its 128 groups; Santiago's, watched meanwhile, waited a
quarter of an hour for theirs and expired, and the new German towns' first
collections stalled, some past their 15-minute budget. Idle groups are swept every three days
(`LIME_IDLE_INTERVAL_MS`), not every day as the other app maps: every
market Lime's rider map lists takes about 17,500 requests, a day at that pace,
so the idle sweeps take about a third of the requests, and may take half
(`npm run check:providers`): the rest is for the towns people look at. A town
someone looks at goes first, but while an idle sweep waits, every third turn of
its account is kept for it (`LIME_ROUTINE_EVERY`, the `Pacer` in
`server/sweeps.ts`): on the night of 1 November 2026 a watched Zürich took every
turn of two of the three accounts, and nine groups of the Swiss standby went
nearly two hours without a first sweep. While the towns looked at hold both of an
account's slots, one idle sweep still starts beside them (`keepsIdleTurns`, in
`server/feedScheduler.ts`): until the same day it waited for a slot, so the turns kept
for it went unused, Zürich's groups held both slots of those two accounts through the
night, their idle groups started only once late, five minutes before they would
expire, and five groups of the standby, never collected, so never late, waited 4.5
hours for their first sweep. The idle sweeps take about 4 of the 36 requests a
minute on average and the standby up to 4 more, so a third of each account's turns
keeps up with them even when every turn is asked for, but not with the sweeps at 08:00
after a night's views (below) besides. So the idle sweep goes to the group nearest its
expiry first: on the morning of 1 November 2026 those sweeps, of groups collected
hours before, took it in their turn, and a Hamburg and a Zürich group at their
interval expired behind them. An idle
sweep falls between 08:00 and 21:00 in its town. A sweep by night there, as a new
town's first or one someone asked for, is followed by one at 08:00, within the quarter
of an hour after, not three days on (`limeDaytime` in `server/limeApp.ts`), and one in a
night ban by one when the ban ends (`feedCurfewEnds`). On 26 and 27 October 2026,
Raleigh's, Cincinnati's and Knoxville's first sweeps, on the deploys just after 00:30
there, held 3 of the 566 scooters Lime had in Raleigh the evening before, none of
Cincinnati's 236 and none of Knoxville's 208, and would have for three days. Lime hides
its scooters in Raleigh's and Cincinnati's night bans, and Knoxville's map is empty at
night without one. Until 29 October the next sweep was at the group's hour the next day,
as late as 21:00: two of Bergen's central groups, read at 01:24 on a night without its
ban, held none of their 436 scooters into the day. The seven reference windows select 13 groups with this cell
coverage, compared with 23 using enclosing rectangles (see the public audit).
Restored snapshots adopt these current coverage cells immediately while
keeping their scooter observations and timestamps. Monitoring uses that idle
interval plus ten minutes, while the
active 15-minute expiry remains unchanged. Street-level positions older than
15 minutes are not shown live: while a group is swept again for a request, they
stand faded where they were, up to three hours old, and each view the sweep
finishes, the requested one first, replaces them as it goes. The groups a wide
view leaves idle stand faded the same way, and count in the answer's state
neither as served nor as failed. Country totals fill as the background scan completes;
they describe the latest completed inventory, up to three days old where
nobody looks, not simultaneous fleet counts. Hamilton's 707 at 12:49 NZDT on
30 October 2026 summed its twelve groups read at different times: the six
nearest the middle of the city within the hour, for a view of it, one three
hours before, and five round its edges 41 to 53 hours before, by day on 28
October, which nobody had looked at since and whose sweeps were due on 31
October. Lime's map was not stale: it answered the view's six at once.

Each configured account starts at most twelve calls in any 60 seconds across
its Lime feeds, at once if a town someone looks at asks for them together: until
8 November 2026 they started five seconds apart, and the eight views of a town
took 35 seconds. An idle sweep's calls keep the five seconds, so that it cannot
spend the minute's twelve just before a town is opened. That evening the research account answered every one of a burst of
eight calls, ten bursts of twelve a minute apart and then one of 24, all at
once, in 0.3 to 0.8 seconds each. An account's first minute after the cache
starts keeps the five seconds, as a deploy runs the old cache beside it. HTTP 429 pauses that account's client for Retry-After, with a minimum one-minute cooldown. The
limit is the account's, not one client's: a second client beside the cache's
sweeps, starting a call every six seconds and then every nine, received 429
after 142 and 42 calls on 25 October 2026, without Retry-After. Since 23 December 2026 an account
also keeps to 240 calls in any hour ([An account's hour](#an-accounts-hour)). Requests
have a 20-second deadline and an 8 MiB response limit. Native requests to
`web-production.lime.bike` use TLS 1.2: the production Linux Node 26 client
received 403 with its default TLS 1.3 handshake, while TLS 1.2 succeeded.
The setting is specific to this provider.

### Production accounts

An optional private `/data/lime-accounts.json` manifest (`LIME_ACCOUNTS_PATH`)
assigns refresh groups to independent accounts:

```json
{"version":1,"accounts":[{"id":"primary","sessionPath":"lime-session.json"},{"id":"lime2","sessionPath":"lime2-session.json"},{"id":"lime3","sessionPath":"lime3-session.json"},{"id":"lime4","sessionPath":"lime4-session.json"},{"id":"lime5","sessionPath":"lime5-session.json"},{"id":"lime6","sessionPath":"lime6-session.json"},{"id":"lime7","sessionPath":"lime7-session.json"},{"id":"lime8","sessionPath":"lime8-session.json"},{"id":"lime9","sessionPath":"lime9-session.json"},{"id":"lime10","sessionPath":"lime10-session.json"},{"id":"lime11","sessionPath":"lime11-session.json"},{"id":"lime12","sessionPath":"lime12-session.json"},{"id":"lime13","sessionPath":"lime13-session.json"},{"id":"lime14","sessionPath":"lime14-session.json"},{"id":"lime15","sessionPath":"lime15-session.json"},{"id":"lime16","sessionPath":"lime16-session.json"},{"id":"lime17","sessionPath":"lime17-session.json"},{"id":"lime18","sessionPath":"lime18-session.json"}]}
```

Paths resolve beside the manifest. Account ids and resolved session paths must
be distinct; up to 64 accounts are supported (`LIME_MAX_ACCOUNTS`, a bound against a
malformed manifest, not a measure of what Lime allows: every account calls from the
cache's one address, which is allowed about 25 accounts' calls, see
[The address's ten seconds](#the-addresss-ten-seconds)). A missing default manifest
keeps the original `LIME_SESSION_PATH` behaviour. An explicit missing manifest
or malformed configuration is an error. The cache reads the manifest when it
first wraps Lime feeds; restart through the normal deployment to change it.

Each account has one client with its own five-second pacer, renewal, cooldown,
collection slots; the groups' query plans are shared, whichever account reads
them. Each refresh group is assigned by
its id, consistently across restarts and manifest reordering. Removing an
account reassigns its groups on restart. A failed or throttled request stays
on its assigned account; it does not retry through the other accounts.
Requested groups keep priority within their account.

A group someone is looking at borrows calls from other accounts. Each of its
views goes to the account that can start the call soonest: its own on a tie,
otherwise one that is not cooling down after a 429 or a refused login. It borrows a
turn of the minute, twelve calls, which is our own pace; never one of the hour, which is
Lime's limit (below): once the hour is spent its views wait, and an account with
fewer than 60 calls of its own hour left lends none. Every
account's pacer still holds it to twelve calls in any 60 seconds and to its
hour (below), whichever groups make them, and keeps its every third turn for
its own idle sweeps. Of several that can start it at once, the one that has
asked least in the hour makes it.
Idle sweeps never borrow, and a group whose own account is cooling down fails
there as before. Until 10 November 2026 a group's calls waited for its own
account's minute while the others had theirs to spare: on 9 and 10 November a
Lime group someone opened, with its last positions standing faded, started in
0.8 seconds (median) and showed its first scooters 32 seconds later, though
Lime answers a view in half a second.

A group someone opens with nothing shown goes first. Of each account's twelve
calls a minute, one is kept for such a group's first view (`LIME_OPENING_CALLS`,
`opening` in `server/sweeps.ts`), and of the address's fifty in ten seconds, five
(`LIME_ADDRESS_OPENING_CALLS`, below): the views of groups whose positions still
show, read again, and idle sweeps take the rest. The group's other views go
before theirs, though not on a kept turn. A group's first view counts as its
first whichever account makes it, and its later views never do, whichever
accounts they go through (`firstAsked`). From 14 to
21 November 2026 a Lime group opened with nothing shown showed its first scooters
in 0.8 seconds at the median, but 35 at the 90th percentile and 110 at the 99th:
955 of the 963 that waited over 15 seconds did while seven or eight of the eight
accounts had spent their minute, mostly on maps open over big towns, Munich, Los
Angeles, Milan or Hannover, whose groups were read again every minute, and those calls
ranked with a town's first. A wide view reads its groups again only every ten
minutes, so the views read again each minute were street views.

A view's call asks its account for a turn as soon as it is lent, while the
account's session needs no renewal. Until 21 November 2026 it first awaited the
session, so two groups lent an account's last turn in the same instant each
counted it free, and the second waited for that account's next minute while
others had turns to spare.

### An account's hour

Lime refuses an account that asks much more than 240 times in an hour. From 16 to
22 December 2026 it answered 429, with `Retry-After: 0`, to 472 of the 288,383 calls
of the 18 accounts. By how many calls the account had made in the hour before:

| Calls in the hour before | Calls | Refused |
| --- | ---: | ---: |
| under 240 | 264,015 | 58 (0.02%) |
| 240 to 260 | 7,342 | 21 (0.3%) |
| 260 to 280 | 6,224 | 65 (1.0%) |
| 280 to 300 | 4,360 | 91 (2.1%) |
| 300 and more | 6,442 | 237 (3.7%) |

(Counters read every 30 seconds.) A window of 60 to 90 minutes tells the refused
calls from the others best, better than one of 10, 15 or 30, and no bucket of a
steady refill does as well. Twelve calls a minute, all an account was held to
until then, is 720 an hour. The 22nd was the worst day, 202 refusals: 51,216
calls, a fifth of them for e-bikes, which split a view into quarters where they
are many; Zürich's, Basel's and Uster's national feeds were empty from the
evening on, so their 32 standby groups were read too; and lent calls went to the
first free account by name, so that lime10, which has Zürich's busiest groups,
made more than half its calls for others and took 87 of the refusals. Each cooled
its account for a minute, and 12 groups of Zürich, Basel and Uster left the map for
24 minutes, two of them for an hour (SCOOTRADAR-CACHE-63).

So each account asks 240 times at most in any hour (`LIME_HOUR` in
`server/limeApp.ts`), and past it nobody asks for it: its towns wait, though other
accounts are free. The limit is Lime's, on the account, and passing its calls to
another would be a way around it. For the first day the hour's calls were lent as the
minute's are; since later on 23 December 2026 none is. The calls the others made for an
account's groups count in its hour too, so an account's towns are asked for 240 times
in an hour in all, but for the end of a sweep under way as the hour is spent.

Inside it, less is asked (`LimeAccountPool.startsAt`, which the scheduler asks before
each collection, `startsAt` in `server/feedScheduler.ts`). A sweep starts when the
hour's calls, those under way and its own stay under a count (`LIME_HOUR_LIMITS`):

| Sweep | Starts under |
| --- | ---: |
| A group someone looks at, with nothing recent to show | 240 |
| A group someone looks at whose positions show, read again | 220 |
| Either with e-bikes | 20 less |
| An idle sweep, every three days | 180 |
| A Swiss standby group nobody looks at, every hour | 140 |

What nobody looks at moves up a row once it is an hour past its turn
(`LIME_OVERDUE_MS`), or an account's largest groups would wait all day for as many
calls as they take.

- A group someone looks at is read again a minute after its last sweep started, two
  from 22:00 to 06:00 there, and later the more calls it takes and the fewer are left
  of the first 200 (160 with e-bikes), so that what is left lasts a quarter of an
  hour: twelve minutes at most (`LIME_AGAIN`), as positions show for fifteen. One
  group of sixteen views settles at every six minutes, 160 calls an hour.
- A group stays watched for a minute and a half after the last request, not three
  minutes (`LIME_WATCH_MS`): each view was read twice more after its visitor had left,
  6,400 of the 44,000 calls of 22 December.
- A standby group nobody looks at is read every hour, not every half hour
  (`LIME_STANDBY_INTERVAL_MS`).
- A capped view is still read again after the views under it (above, about 3% of
  the calls, 10% of a watched group's): the only streets asked for twice in a sweep.
  `scootradar_lime_parent_reads_total` and
  `scootradar_lime_parent_only_vehicles_total` count whether that finds anything.

A group that waits holds no slot, and the map shows what the cache has of it: its
positions as they are for 15 minutes, then faded with their age, as another late
feed's (`held` in `server/feedScheduler.ts`, `hasLastPositions`). The answer does not
say it is on its way, which would have the map ask every 3 seconds meanwhile, unless
there is nothing to show at all. `scootradar_lime_group_views_total` counts how old
the positions were each time a request looked at a group (docs/OBSERVABILITY.md).

The hours are saved with the plans in `lime-plans.json` every minute, and a restart
goes on from them; a cache that finds none counts 100 as asked by the one it replaces.
A new cache does not know what the old one asks in the minute or two both run.

Replaying 22 December so, each account's towns on its own hour: 27,700 calls instead
of 40,200. Of the minutes a group was looked at, 87% had positions a minute old at
most, 93% two and 97% five, and none passed fifteen; what nobody looked at was read
159 minutes late at most. The accounts are not even: each has the groups its number
draws, and Berlin's, Düsseldorf's and Zürich's longest views, on `lime3`, `lime8` and
`lime10`, are the ones read again later.

### The address's ten seconds

Lime also counts the calls of one address, whichever accounts make them, in
ten-second windows of the clock (:00, :10, ...): it answers the first 60 of a
window and refuses the rest with HTTP 429 until the window ends. The reply's
`Server` header is Cloudflare's. This was measured on 11 and 12 November 2026,
the first 43 hours of eight accounts lending each other calls:

- A town opened after a quiet spell (Berlin's six groups in 24 of 27 cases)
  sent 66 to 78 calls within seconds through every account. 195 calls were
  refused, and 146 of about 1,230 Lime collections failed, against none in the
  48 hours before on three accounts, which could send 36 at once.
- All 195 refusals fell between 5.2 and 10.0 seconds into a window (six a few
  hundredths past its end), none in a window's first five seconds, while the
  cache's own events of those hours fell anywhere in it.
- Three bursts ended with 66 calls made and six refused, one for each of the
  six groups reading, so 60 answered (11 November at 05:40 and 11:29 UTC, 12
  November at 06:56 UTC). The last fell within one window for certain: none of
  its calls had been made five seconds before its first refusal, which came
  7.6 seconds into the window.
- Refusals reached three to eight accounts within the same second, idle ones
  on their first call. Four bursts of 84 to 88 calls after a quiet spell were
  all answered, as a burst spread over two windows would be.
- Each refusal cooled its account for a minute, so a refused group showed its
  last positions for about two minutes (median 115 seconds; twelve minutes on
  12 November at 09:32 UTC, when all eight accounts were refused).

So the accounts' pacers share one budget (`PaceGate` in `server/sweeps.ts`,
`LIME_ADDRESS_CALLS`): no more than fifty calls start in any ten seconds from
all accounts together. A count over any ten seconds holds for Lime's windows
wherever they begin, and ten are left for calls that arrive late. The cache a
deploy runs beside this one for a minute counts its own, so the two could pass
60 together in that minute, the new one's accounts keeping their five seconds
apart. Fifty in ten seconds is 300
a minute, twenty-five accounts' worth at twelve each; eighteen accounts make 216.
Five of the fifty are kept for the first views of groups opened with nothing
shown (above): a town still shown has its first 45 calls start at once and its
46th ten seconds after its first, and nothing waits longer. Idle sweeps wait on the same budget.
The calls it holds though their account had a turn, and how long they wait,
are counted from 14 November 2026 (`scootradar_lime_address_held_total` and
`scootradar_lime_address_held_seconds_total`, docs/OBSERVABILITY.md).

Lime answered a view through two datacenter proxy exits on 12 November 2026
(HTTP 200, the same 87 pins as directly; about one second through a new
tunnel against 0.45 directly). Sending calls through other addresses is not
built: one address is allowed about 1.4 times what eighteen accounts send.
It would matter past about 25 accounts.

A failed collection's log line carries the `Retry-After` Lime sent with a 429
(`retryAfter`), which the refusals above were logged without.

The network host, vehicle ids, coverage, and freshness rules are unchanged. The three-day idle
cadence and the catalog's conservative single-account budget remain in place.

The original account and `lime2` through `lime18` serve production.
`lime4` through `lime8` were email-verified and map-checked on 10 November 2026,
raising the configured pool capacity from 36 to 96 requests a minute, `lime9`
on 21 November, to 108, `lime10` through `lime13` on 22 November, to 156, and `lime14` through
`lime18` the same day, to 216.
`lime1` is reserved
for research, whose session has a separate renewal owner. Never share a
refresh-token file between the local research process and production. The
protected metric `scootradar_lime_account_requests_total{account,kind}` shows
requests from each production account using only its manifest id,
`scootradar_lime_account_lent_requests_total{account}` those of its status
requests made for another account's groups,
`scootradar_lime_account_throttled_total{account}` those Lime refused with a 429,
and `scootradar_lime_address_held_total` the calls of all accounts the address's
fifty in ten seconds held.

Only actual scooter pins are retained. Battery is a percentage; range, fares,
vehicle-specific rental links, parking and zone overlays are not supplied by
this adapter. Stable `secondary_id` values identify vehicles across overlapping
groups when provided by the source. A collection's
start time is its observation time, so a slow scan does not make its oldest
positions appear newly observed. App endpoints never enter GBFS discovery,
parking or zone collection.

A dense Brisbane group was also timed twice with the final collector: 16
requests in 76 seconds cold, then 16 in 80 seconds using its cached query
plan. It returned 766 and 767 scooters respectively. The warm plan retains
parent observations as well as empty leaves.

## Private session and renewal

The Node cache reads `/data/lime-session.json`, or `LIME_SESSION_PATH`:

```json
{"version":1,"accessToken":"…","refreshToken":"…","expiresAt":0,"refreshExpiresAt":0,"renewalWindow":900,"deviceToken":"…","privateKey":"<PKCS8 EC P-256 PEM>"}
```

Expiration timestamps are milliseconds since the epoch; the renewal window is
seconds. Keep the file owned by the cache user with mode `0600` in its private
persistent volume. No session credentials enter the repository, Worker,
browser, generated catalogs or logs. Rotation is saved atomically before a
renewed access token is used. A replacement login file can be read without
restarting the cache. The emulator is not required for ongoing collections.

The access token lasts ten hours and renewal is allowed only in its final
15 minutes. `POST /api/auth/v2/oauth/token` uses a refresh-token grant with an
ES256 client assertion and its public JWK. The refresh token is bound to that
key. A server-owned key was installed before the user's second login so the
server can sign its own proofs. A fresh proof reached the provider's explicit
early-renewal gate; an actual successful timed renewal has not yet been
observed. Tests cover successful rotation, restart, concurrency and rejection.
The observed refresh lifetime is 180 days, subject to upstream revocation.

The OAuth request carries no expired rider bearer header. Map requests carry
the access token and native app/device headers. A rejected map token gets one
renewal attempt; repeated authentication failures back off for a minute.
Lime takes a refresh token once and refuses it after that with a 401. The old and
new caches of a deploy run together for a minute or so on the same session file,
so the one that loses the renewal waits a second, reads the file and goes on with
the session the other saved. On 30 October 2026, before this, the new cache's
renewal lost at 15:35:15 and failed 7 feeds until the minute's hold ended.
Session errors omit upstream bodies and credentials.
