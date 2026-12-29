# Data sources and terms

ScootRadar does not own the mobility, address, or map data it displays.

## Mobility data

Lime's authenticated rider map now supplements public feeds in the complete
operating areas recorded in [the Lime catalog](docs/lime-app-map.md). Local
views cover every recorded service polygon; the cache keeps credentials
private, limits requests, and refreshes viewed groups independently.

The main source is the [Open data platform mobility Switzerland shared
mobility dataset](https://data.opentransportdata.swiss/en/dataset/sharedmobility),
published by the Swiss Federal Office of Energy. Its terms permit processing,
analysis, and publication, require `opentransportdata.swiss` source citation,
and require raw data to be refreshed at its underlying cadence.

The app reads GBFS discovery documents instead of assuming endpoint paths,
requests only systems relevant to the visible area, filters for available
electric standing scooters, and keeps short-lived stale values for upstream
resilience. The dataset keeps listing systems after their operator stops
sending positions; one whose positions are over a week old, or were never
sent, counts as inactive rather than failing.

The dataset cuts each unlock fee to whole francs: Dott's CHF 0.95 in Basel and
Zürich arrives as 0, its CHF 1.20 in St. Gallen as 1, while Dott's own feeds
and the plans' descriptions keep the cents. Where a description names a fee
with the same whole francs, the app takes the described fee. Lime's plans carry
no description and say tax comes on top, so Lime's scooters get no price
estimate.

The dataset names most systems after a town, and the map reads a system where
the view touches that town's area. Two serve other towns as well, as their
published geofencing shows, and are read there too: Bolt Zürich's "Wadenswil"
zone takes in Wädenswil and Richterswil, and Dott St. Gallen draws a zone
around Wil. Just after midnight on 14 October 2026 Bolt listed 93 scooters
around Wädenswil, and Dott 35 in Wil. Dott also draws a zone around
Lichtensteig, with 13 scooters, but Lichtensteig left the map's towns on 18
October 2026: from Friday 16 to Sunday 18 October twelve of them stayed at the
same spots, with at most one ride in 33 hours. They still show when the view
reaches Dott St. Gallen's area, about a kilometre east of the town, since a
feed's scooters aren't clipped to its towns' areas.

Each Swiss scooter counts in the city totals under the nearest town whose area
holds it, so on the evening of 14 October 2026 each was placed in its
municipality by swisstopo's boundaries, over six polls (00:01–00:10 and
13:09–13:20). Opfikon's area reached into Zürich's Seebach, Affoltern, Oerlikon
and Schwamendingen, whose scooters lie nearer Opfikon's centre than Zürich's:
414 to 448 of Zürich's counted under Opfikon. Opfikon's area now stops on the
south and west at Opfikon's boundary and Lime Opfikon's furthest scooters
(47.4156 N, 8.5533 E) and runs 1 km beyond them to the north and east, to
47.4568 N and 8.6208 E; Kloten's is the zone where Bird and Hopp allow riding
there, plus 1 km (47.4287–47.4829 N, 8.5477–8.6213 E). 27 of Zürich's
scooters a poll, just south of Opfikon, still counted under it on 15 October
2026, and 11 of Kloten's, south-west of its centre; Zürich, Opfikon and
Kloten now have their municipalities' outlines in `data/town-outlines.json`,
OpenStreetMap's, and none of the 40 is misnamed. Dott's Romanshorn zone
reaches Amriswil and its St. Gallen zone Gossau, Flawil and Uzwil, whose
scooters stand apart from Romanshorn's and St. Gallen's but counted under them:
76 to 79 in Amriswil, 56 or 57 in Gossau, 31 or 32 in Flawil and 18 in Uzwil.
Each is now a town of its own, its boundary plus 1 km, stopping on the side
that faces its neighbour. Wittenbach and Gaiserwald, joined to St. Gallen,
Goldach and Tübach, joined to Rorschach, and Dott's Rheintal zone, where 50 to
70 scooters stand among Au, Balgach, Berneck, Widnau and Diepoldsau, none of
which holds most, still count under St. Gallen and Rorschach.

Lime's Winterthur, Zug and Wetzikon systems are listed with fresh timestamps
but no vehicles, and have been since at least 11 October 2026. Since 15
October 2026 they are left out of collection (`LEFT_OUT_SWISS_SYSTEMS` in
`src/lib/feedCoverage.ts`), so they are not on the map, in the city totals or
in the cache's alerts:

- Winterthur licenses Voi alone, until 31 December 2027
  ([Stadtratsbeschluss 258 of 25 June 2025](https://stadt.winterthur.ch/download/resolution-document/2699/SRB%20258%20%28Optimierung%20stationslose%20Fahrzeugverleihsysteme_%20Kenntnisnahme%20Reduktion%20Anzahl%20Anbieter%20und%20Ausblick%29.pdf)).
  Voi's scooters keep Winterthur on the map.
- Zug has had no rental e-scooters since November 2023, and the city has not
  let them back ([zentralplus, 16 July 2025](https://www.zentralplus.ch/verkehr-mobilitaet/e-scooter-in-zug-sie-sind-weg-und-bleiben-weg-2787774/)).
- Wetzikon ended its e-scooter pilot in February 2023
  ([city media release, 2 February 2023](https://www.wetzikon.ch/wAssets/docs/politik/stadtrat/medienmitteilungen/2023/2023-02-02-Zukunft-Mikromobilitaet-Wetzikon.pdf)).

With no other operator there, Zug and Wetzikon left the map's towns. The
recheck dates are in [coverage gaps](docs/coverage-gaps.md#dates-to-check-again).

Bulle, Grenchen and Nyon left the map's towns on 15 October 2026 too. In ten
polls that day, from 06:17 to 08:23 Swiss time, through the app's own code,
Hopp, the PubliBike app's endpoints, sharedmobility.ch's spatial search and
the production API, no operator showed a scooter in any of them:

- Grenchen: Zisch rents its scooters there in Bird's app
  ([Grenchner Tagblatt, 3 March 2022](https://www.grenchnertagblatt.ch/solothurn/grenchen/e-trottinett-auf-zwei-raedern-durch-die-stadt-pilotversuch-mit-e-trottis-hat-begonnen-er-dauert-vorerst-bis-september-ld.2258520)),
  and Zisch's [site](https://www.e-zisch.ch/) still names Grenchen. But Bird
  Grenchen last sent positions on 8 August 2026, one scooter's, and Bird's own
  Grenchen feed is empty and stamped 0. Neither the city nor Zisch has
  published an end. The Voi and PubliBike scooters inside Grenchen's old
  area stood in Biel, 8 to 10 km from Grenchen, and count under Biel, whose
  [shared mobility page](https://www.biel-bienne.ch/de/shared-mobility.html/2911)
  names those two as its only e-scooter operators.
- Bulle: JM Fleets Intl rents its scooters in its own app, Trott', not
  Bird's ([city of Bulle](https://www.bulle.ch/mobilite/27914)). Bird's Bulle
  system on sharedmobility.ch has no vehicle feed, Bird's own Bulle feed is
  empty and stamped 0, and Trott' publishes no feed.
- Nyon has no scooter system on sharedmobility.ch. Voi's "Nyon" region there
  is the Région de Nyon's bike network, more than 400 e-bikes in 16 towns
  ([Région de Nyon](https://regiondenyon.ch/projet/velos-en-libre-service/)):
  its 54 stations within 10 km of Nyon held 209 to 215 e-bikes and no
  scooter. The map reads that region as naming no town (`REGION_ALIASES` in
  `src/lib/feedCoverage.ts`).

Bird Grenchen and Bird's Bulle system (`bird-platform-partner-jmfleets-bulle`)
are in `LEFT_OUT_SWISS_SYSTEMS`.

Since 31 October 2026, when sharedmobility.ch stopped serving any provider,
Bird's scooters in Zürich, Basel and Kloten and Lime's in Opfikon are read from
the operators' own public feeds (`OPERATOR_SWISS_SYSTEMS` in
`src/lib/scooterFeeds.ts`): Bird's at `mds.bird.co`, held for 15 minutes as
Bird's are everywhere, and Lime's at `data.lime.bike`, under its
[GBFS terms](https://www.li.me/legal/public-gbfs-terms). They keep their
national ids, and with them their towns, zones, records and alerts. Bird's feeds
give zones and no prices, as its copy on sharedmobility.ch did. Lime's Opfikon
feed gives neither, so its scooters show no price, which its copy did. Bird's
Winterthur, Schaffhausen and Biel feeds are read at `mds.bird.co` too: they
list no scooter and have never sent a position, and are skipped as inactive,
as their copies on sharedmobility.ch were. Lime publishes no feed of its own for Zürich,
Basel or Uster, nor JM Fleets for Bird's Biel partner system
([coverage gaps](docs/coverage-gaps.md)).

Since 28 October 2026 Bolt's scooters in Zürich and Basel, Voi's in its eight
Swiss zones and Dott's in Zürich, Basel, St. Gallen, Romanshorn and Rorschach
stand where the operators' rider maps put them (`server/swissAppMaps.ts`, and
[Bolt's](docs/bolt-app-map.md), [Voi's](docs/voi-app-map.md) and
[Dott's](docs/dott-app-map.md) rider maps). The national platform publishes
them about every six minutes, and Voi's every eight, so a map of Zürich could
be seven minutes old; the rider maps answer with each scooter's last report.
Each collection reads both. A scooter of the rider map takes the price, range
and rental links of the national scooter standing within 15 m of it, the
nearest pairs first, and its battery where the rider map has none (Dott's): on
28 October 933 of Bolt's 955 Zürich scooters had one within 5 m, 731 of Dott's
756 within 15 m, and 85 to 95% of Voi's in each zone. One the national feed
has yet to see where it stands takes the price of the nearest that it has, and
neither range nor rental link: the map opens the operator's app. The national
feeds keep their towns, zones, metrics and alerts; the scooters' ids are the
rider maps'. While a rider map fails the national feed alone stands, and
Sentry hears of it after ten minutes; while sharedmobility.ch fails, or answers
over two seconds after the rider map, the scooters keep the attributes it gave
last. These feeds are collected every minute while someone
looks and every twenty minutes while nobody does; Switzerland's other feeds
stay on the minute.

Hopp is not in the dataset. Its scooters in Zürich, Basel and Kloten come from
Hopp's own GBFS feeds at `api.hopp.bike/gbfs/ch-<town>`, which link Hopp's
privacy policy, not a licence.

PubliBike / Velospot e-scooters do not come from that dataset, whose copy of
Velospot runs 15 to 75 minutes behind. The app reads two unauthenticated
endpoints used by the official PubliBike Velospot app instead:

- In Zürich, [`pbvsng/freeFloating`](https://velospot.info/customer/public/api/pbvsng/freeFloating)
  returns each free-floating scooter's opaque ID and location, but no battery
  level, range, or rental link.
- In Biel and Locarno, where the scooters are docked, [`pbvsng/stations`](https://velospot.info/customer/public/api/pbvsng/stations)
  returns how many e-scooters each station holds. The map shows that many
  markers at the station: they are not individual vehicle positions or IDs.

The same station list gives PubliBike's bikes and e-bikes, Velospot's among
them, at about 1,640 stations across Switzerland, which the map shows with
Bikes chosen from 2 December 2026: a station's counts by type, read as a
docked share's station status (`src/lib/velospotStations.ts`), as many bikes at
its station as it counts, with no position, ID, battery or name of their own.
Types 1 and 3 are bikes and 2 and 4 e-bikes, as the operator's GBFS copy at
MobiData BW (`velospot_ch`) has them; that copy, hours behind, is not read. Its
catalog entry, `publibike_ch_bikes` in `data/swiss-scooter-feeds.json`, is
reported as `switzerland` in `meta.sources`, and asks for the list as the
e-scooters' feed does, so that one request serves both.

PubliBike does not publish a redistribution license for these endpoints; its
[API documentation](https://api.publibike.ch/v1/static/api.html) directs
license questions to PubliBike. Responses advertise a 500-request limit without
documenting the time window, so the app caches each for 30 seconds.

sharedmobility.ch lists neither nextbike nor Donkey Republic. Their Swiss bikes
come from the operators' own public GBFS feeds, as in the other countries, since
3 December 2026: nextbike Switzerland (Luzern and around) and invia BikeShare
(Chur) from `gbfs.nextbike.net`, and Donkey Republic's Geneva, Neuchâtel, Thun,
Yverdon-les-Bains and Kreuzlingen systems from `stables.donkey.bike`, in
`data/swiss-scooter-feeds.json` (docs/bikes-catalog-plan.md, "Then: nextbike and
Donkey in Switzerland").

carvelo's electric cargo bikes, in 30 towns, and Pick-e-Bike's e-bikes around
Basel come since 23 December 2026 from MobiData BW's GBFS 3.0 copies of
Switzerland's open data (`carvelo2go_ch` and `pickebike_basel` at
`api.mobidata-bw.de`), which give the stations' links and each bike's price.
MobiData BW licenses its [cargo bike](https://mobidata-bw.de/dataset/cargobike)
and [shared bike](https://mobidata-bw.de/dataset/bikesh) datasets under
dl-de/by-2-0, and the map's credits name both
(docs/bikes-catalog-plan.md, "Then: StadtRAD Hamburg and the first wave of brands").

Lime's Kloten zone, a region apart from its Zürich and Opfikon zones, is in no
feed either, nor is its Sion zone. Since 28 October 2026 the cache reads both
from Lime's rider map, signed in, as in Europe (see
[the Lime catalog](docs/lime-app-map.md)), from Switzerland's catalog,
`data/swiss-scooter-feeds.json`, which holds only such app maps and
the station bikes of PubliBike, nextbike and Donkey (above), reported as `switzerland` in `meta.sources`. Their scooters count under the towns' areas
with the dataset's: Kloten's, and Sion's, which only Lime serves, its zone and
1 km around it, centred on GeoNames' coordinates for the town (CC BY 4.0).
`SCOOTER_ALWAYS_FAST=CH`, which stands for the dataset, Hopp and PubliBike,
leaves them at Lime's own pace.

Lime publishes no feed for Zürich, Basel or Uster, whose scooters come from the
dataset. Since 31 October 2026 the same catalog holds them too, as a standby: the
cache reads them from Lime's rider map only once the dataset's feed for the town
has shown no scooter for 15 minutes, and stops when it is back
(`withLimeStandby` in `server/swissAppMaps.ts`). Their scooters then show no
price, range or rental link, which only the dataset gives.

### Listed prices

Lime, Bird and Spin publish no prices in their feeds, nor do PubliBike and a
few others. For their systems the map shows the pay-per-ride price the
operator publishes on its own site, or, where it publishes none there, the
price the city's permit or council report sets out. These are copied by hand
into `data/listed-prices.json`, each with its page, the words it used and the
day it was read, and a scooter's card says "published price, checked 18 Oct".
Passes, subscriptions, discount programmes and first-ride offers are left out,
and a fee charged on every ride, such as San Francisco's permit fee, is counted
with the unlock fee. Where the operator gives a range a minute, as Lime does
in New York ($0.45 to $0.50), the card gives its lowest, "from $0.45 a
minute", with the unlock fee. Among them are PubliBike in Zürich and Biel, Hopp
in Konstanz (from the text of its own feed, which links that price to no
vehicle), Naolib in Nantes, Lime in New York and San Francisco,
and, from the city's page, Lime in Colorado Springs and Raleigh, Lime and Spin in
Durham, Spin in Fort Collins, and Bird in Windsor. LUUP's rider map names no
price either, and since 23 December 2026 its 19 towns take the one on
[luup.sc](https://luup.sc/): ¥50 to start, then ¥25 a minute in Tokyo, ¥20 in
Osaka and ¥15 elsewhere, though it says a few areas may differ. Its e-bikes cost the
same, as its [service page](https://luup.sc/service/) says (26 December 2026). In
Tokyo's wards beyond the Arakawa (Edogawa, Katsushika and Adachi) a minute costs
¥15: LUUP [opened there](https://luup.sc/news/2026-02-05-tokyo-east/) at that price in
February 2026 and left it so when Tokyo's [rose](https://luup.sc/news/2026-07-31-tokyo/)
on 1 September. LUUP's map says of each port which of its two Tokyo regions it is in, and
those of `tokyo-east` get that price. Since February LUUP may also
take up to its whole price more or less for a ride, late at night or where a port has too
few or too many vehicles, and says so in its app before the ride: the map can't. Bird publishes no prices on
its sites, and Lime only for New York and San Francisco, so most of their systems
still show none. Read again on 23 December 2026, Raleigh's page no longer has a
price for Spin, which has some ten scooters left there, and UC Davis's says Spin
ended its service on 30 November: both prices were taken out. So was Spin's in San
Francisco, where it rents no more since 1 December 2026 and its page is gone.

Lime's pages for New York and San Francisco and Durham's show automated reads a
security check (Cloudflare's "Performing security verification", with status
403), in a browser too: each was opened once in one on 23 December 2026, and no
further. A person read the three that day, and the prices still hold. They are
marked `read_by_hand`: the weekly check never opens them, and asks for them to be
read again 90 days later. Two prices they give for part of the day or town only
are not on the cards, which say what every other ride costs: Lime's $0.40 a minute
in San Francisco from Monday to Friday, 5:00 to 17:00, in an area its map shades
outside downtown, and $0.50 and $0.10 a minute in Durham for rides that begin in
an Equity Zone.

Bolt's, Voi's and Dott's Swiss prices are listed too, from the plans of their own
feeds, for when sharedmobility.ch's copy gives none: on 22 December 2026 it stood
still for Voi from 17:20 UTC and for Dott in St. Gallen from 19:28, and some 2,900
scooters lost their price. Voi charges CHF 1 and 42 centimes a minute in Zürich,
Winterthur, Bern and Frauenfeld, 39 in Basel, Biel and Illnau-Effretikon, and 39
without an unlock fee in Schaffhausen (`bounds`), the same for its e-bikes. Lime's
scooters in Zürich, Basel and Uster come from its rider map, which has no price,
while that copy stands still, and take Lime's own plans: CHF 1 and 42 centimes a
minute in Zürich, e-bikes too, 46 in Basel and 49 in Uster.

A listed price can also be for some days of the week only, where an operator
charges differently on them and its feed gives one price all week: on those
days it goes before the feed's price. Beryl charges £1 and 22p a minute for its
scooters in Brighton and Hove on Saturdays and Sundays, by its Brighton pricing
guide and the council's trial page, and 20p on weekdays, which is all its feed
gives; so at weekends the card shows 22p, "published price, checked 22 Dec".
Its e-bikes and bikes there, 14p and 6p on weekdays, are 18p and 8p at weekends,
each with a listed price of its own kind (`vehicle_type`): a bike never gets a
scooter's.

The rider maps of Voi, Lime, Dott and Bolt carry no price either, and since 28
October 2026 their scooters get a listed price in the same way, where there is
one; a Lime market's price covers all its refresh groups. In Germany and the
UK these four show their city prices only in their apps, and voi.com and
li.me refuse automated reads, so the prices come from the city: moBiel's page
for Dott in Bielefeld, Transport for West Midlands' for Lime in Birmingham and
on the University of Warwick's campus, Slough Borough Council's for Voi in
Slough, and Miskolc's for Lime there. Italy, Sweden and Austria had none on
28 October: their cities name the operators but leave the price to the apps.

The weekly
[catalog check](.github/workflows/catalog-check.yml) runs
`npm run check:listed-prices`, which fails once a price was read more than 90
days ago or its page is gone; the map stops showing a price 180 days after it
was read.

Provider names remain trademarks of their respective owners. Their appearance
does not imply endorsement.

### French cities

The app also reads 32 reviewed public GBFS feeds of scooters from Dott, Bird,
Lime, Voi, Pony and Naolib Micromob' across 58 French towns or operating areas.
The same catalog holds 31 entries of bikes alone, which add 34 towns: 25 GBFS
feeds (Vélib', Vélo'v, VélôToulouse, V'lille, Lovélo, levélo, Vilvolt, Vélivert,
C.vélo, Vélo Tanlib, LE vélo STAR, Vélonecy, nextbike's three, and ten of
Dott's, Lime's, Pony's and Voi's read for their bikes alone), 5 areas of
Lime's rider map ([the bikes plan](docs/bikes-catalog-plan.md)) and Le Vélo
par TBM's stations in Bordeaux. Le Vélo has no GBFS feed readable without a
key: since 15 December 2026 it is read from Bordeaux Métropole's open dataset
[`ci_vcub_p`](https://opendata.bordeaux-metropole.fr/explore/dataset/ci_vcub_p/),
under the Licence Ouverte, which the map's credits name
(`src/lib/bordeauxVcub.ts`). The catalog is
checked into
[`data/french-scooter-feeds.json`](data/french-scooter-feeds.json), using the
[MobilityData registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv)
and [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets?format=gbfs&subtype=scooter)
as discovery sources. Pony is accessed through the National Access Point's proxy,
apart from La Roche-sur-Yon: its dataset, published by La Roche-sur-Yon
Agglomération under the Licence Ouverte 2.0, links Pony's own feed with the key
the address needs, and the catalog uses that address, key included. The key was
published for La Roche-sur-Yon only; it was decided on 13 October 2026 that it
may be used for Pony's other towns too, but no other is in the catalog. The
scooters of Naolib Micromob', the service of Nantes Métropole's Naolib network
at Chantrerie and in Saint-Herblain, come since 25 October 2026 from Nantes
Métropole's own feed, which it publishes under the Licence Ouverte 2.0; they
were read from Pony's with that key before. Its feeds sit on another host of
Ecovelo's, which runs the service, and the catalog names that host. The other
feeds are served directly by their operators. Lime's
feed west of Paris, in eight towns of Saint Germain Boucles de Seine, is listed
only on data.gouv.fr, where Lime publishes it under the Licence Ouverte 2.0.

Production collects each system independently on Netcup, with at most six
systems in flight: Switzerland every minute, but for its rider maps' feeds, the
others every twenty minutes, an operator's app map once a day, or every minute for ten minutes after someone looks at them. Bird's, Spin's and
Bolt's own feeds, whose licences let their data be kept fifteen minutes, are
collected every thirteen minutes while nobody looks: the cache drops their
positions, in memory and in its saved copy, the documents it read them from and
the city totals counting them before they are fifteen minutes old by their
source timestamp, and the Worker keeps an answer holding them no longer. Read
through Entur, MobiData BW, NRW.Mobidrom or the Swiss national platform, the
same operators come under those platforms' licences instead. Map requests read only
the relevant cached systems; one for a system whose data is over a minute old
starts its collection, and, when its positions are over fifteen minutes old and
it collects in under three seconds, waits for it, up to three seconds, answering
as soon as the first such system is in. The local direct-feed fallback selects by viewport
and allows four concurrent French systems. Individual scooter positions remain
usable for at most fifteen minutes from their source timestamp, including when a
refresh fails; missing timestamps and older data are rejected. The operators'
app maps differ in three ways. Since 18 November 2026 each is collected once a
day while nobody looks, between 08:00 and 21:00 in its town (until then every
twenty minutes, or every two hours for those read in slow paced sweeps), and
Lime's many markets and Ryde's groups every three days. A sweep
starts where the request looked and publishes each part of its area as it
finishes it, so the map fills in as it goes. And since 26 October, any feed whose
collection takes over three seconds, timed on each, is not waited for: while it
is collected again, its positions up to 26 hours old (an app map's day
between sweeps and two hours' grace), three hours for Ryde's or a feed that is no
app map, or three days for Lime's, stand faded where they
were last seen, counted nowhere, until the sweep reaches them. The national
platform publishes Voi every eight to nine minutes, about ninety seconds after
the timestamp it carries, so a shorter limit blanks Voi whenever it is a little
late. City totals are aggregated hourly, and those of Bird's, Spin's and Bolt's
own feeds again whenever the oldest data they count is about to turn fifteen
minutes old, two or three times a minute. Each scooter counts under the
nearest town whose bounds hold it; outside Switzerland the towns its own
feed serves come first, so a scooter in east Oslo is Oslo's, though
Lørenskog's centre is nearer. Where a town's municipal boundary is listed in
`data/town-outlines.json`, as in Gush Dan, around Lille, Liège, Oslo, Heilbronn, Düsseldorf and Torino, in the Ruhr,
in west Los Angeles or between Recife and Jaboatão dos Guararapes, a scooter inside it counts under that town first, under the
smaller of two outlines that nest. The outlines are OpenStreetMap's (ODbL),
Kartverket's for Norway (CC BY 4.0), the ONS's for Bournemouth, Christchurch
and Poole (OGL v3.0), the Census Bureau's for American towns (public
domain) and IBGE's municipal mesh for Brazil's, as the Geological Survey of
Brazil's map service serves it, simplified to within 20 m, Israel's to within 10 m; the credits
link the licences and IBGE. JET's Recife area runs past the town line into
Jaboatão, where on 25 October 2026 about 40 of its scooters stood, 39 at one
spot a few dozen metres past it: by the outlines they count under Jaboatão. On the
evening of 15 October 2026, over two polls of every feed, they cut the
scooters counted under the wrong town from about 950 a poll to about 70,
most of those in Rhodes, Gush Dan and Bath, where no outline was added or
the simplified boundary runs through a parking spot.

These endpoints are publicly accessible but do not share one universal license.
In particular, [Dott's API terms](https://ridedott.com/api-licence/) contain
development and commercial/distribution restrictions that need review before
public deployment. See the [investigation and source terms](docs/french-scooter-feeds.md)
for the verified cities, sample counts, excluded feeds, and recheck command.

## RideMovi authenticated rider map

Since 1 November 2026, RideMovi's Dresden scooters are read from its rider map,
covering its published operating polygon with overlapping views of at most
30 nearest scooters. The first full audit found 682 scooters. Since 22
November the same session reads every RideMovi scooter area that held
scooters that day: Aachen, Bochum, Bonn, Dortmund, Essen, Köln, München and
Wuppertal in Germany, Bergen in Norway, and Parma, Piacenza, Vicenza, Lecce,
Alghero and Imperia in Italy, and since 23 November Thessaloniki and Volos in
Greece and Playa de las Américas on Tenerife. The cache keeps the dedicated rider session in a private
file and publishes only scooter positions, battery and range. Untrusted
replies, or a sweep that finds no scooter, fail collection; the token may
require an operator to sign in again when it expires. Since 24 November 2026
the five countries' credits name it, in the `X-Mobility-Data-Source` header,
on the map and in the apps, with a link to RideMovi's site, as they name the
other app maps; until then none did. See
[RideMovi's API, session and coverage audit](docs/ridemovi-app-map.md).

## JET authenticated rider map

Since 22 November 2026, JET's separate Central Asian rider map supplies
available scooters in Tbilisi and nine Uzbek cities, through ten reviewed
collection regions. Enclosing circles are subdivided before the map's
500-vehicle ceiling can truncate a sweep. Since 23 November the scooters
standing in parkings, which the map only counts, are read too, with each
scooter's range: 6,341 scooters that evening where the map listed 4,364.
Bike entries are excluded. The cache retains the private rider session,
device configuration and request-hash key, renews the session, and
publishes positions, battery and range, each scooter's QR-code link, which
JET's apps claim, and its price: one scooter's card for each model, read
hourly, gives the price of all. Go Jet's existing signed-out
regions remain on their own collector, without duplicate JET coverage.
See [coverage, authentication and live verification](docs/jet-rider-app-map.md).

## Dott anonymous app map

Since 24 October 2026, 157 regions not served by the public GBFS feeds use
Dott's signed-out Android map endpoint. This adds about 69,500 available
scooters in Austria (11 regions), Germany (63), Spain (3), Finland (20),
Greece (2), Hungary (5), Italy (16) and Poland (37) in the discovery sweep.
Bochum also returned to the catalog through its public GBFS feed.

The Node cache makes one bounded HTTP/2 synchronization per region, at most
two requests a second, on the usual watched/idle schedule. Only electric
standing scooters with the reviewed region id and coordinates inside its
bounds are published. A timeout, malformed response or stream ending before
synchronization fails the collection and retains the previous snapshot under
the usual expiry rules. No rider account or token is used. Charge, range,
pricing, selected-vehicle details, parking and geofencing are absent from
this map view; unknown charge and range stay unknown. The observation time
is the completed map sync, since the endpoint carries no position timestamp.

Helsinki, Espoo and Vantaa include their municipal weekend-night bans on
both clients, with OpenStreetMap boundaries (ODbL). The signed-out map route
was explicitly authorized by the user on 24 October 2026. Official partner
GBFS access remains preferable; [protocol evidence and contacts](docs/dott-app-map.md)
record the source and the request wording. The country-specific GBFS audits
below describe their original checks; this supplement supersedes their
claims that these Dott regions have no usable source.

## Beam rider app

Since 24 October 2026, Beam's authenticated GraphQL rider map supplies 54
reviewed regions in Australia, Malaysia, South Korea and Türkiye. The Node
cache queries bounded H3 cells with a private rider token and publishes only
standing scooters, with stable ids, positions and percentage charge. Bicycles,
seated scooters, unclassified vehicles and neighboring cities are excluded.
Complete sweeps are required before publication. Beam access and refresh
tokens stay in a mode-0600 file on the cache's persistent volume; no Google
credentials or visitor location are sent to Beam. Zones and parking guidance
are not published yet. See [coverage, session renewal and live verification](docs/beam-app-map.md).
Since the end of December 2026 the same map also supplies Neuron's scooters, in
nine Australian towns ([Neuron](docs/beam-app-map.md#neuron)), under Neuron's
own name. Wollongong's night-ban boundary is OpenStreetMap's (relation 6303077,
ODbL), and the new towns' centres are GeoNames' (CC BY 4.0).

## LUUP rider app

Since 24 October 2026, LUUP's authenticated rider map supplies standing-scooter
counts at ports in 19 Japanese cities. The user signed in with the official
app; the cache's runtime-only Coolify secrets hold the refresh token and Firebase
API key. Neither credentials nor profile data enter the public catalog or API.
Its e-bikes are given with Bikes or Both chosen; seated scooters are excluded.
Each vehicle is represented at its port with a stable ordinal id and unknown charge and range, as with
PubliBike's station counts. Closed ports are excluded, including local opening
hours, with conservative handling of holiday schedules. Complete city reads
are filtered by reviewed LUUP region ids and bounds. See [coverage, credential
renewal and live verification](docs/luup-app-map.md). Zone completeness is not
established, so no LUUP zones are published. Its open ports with a free place
and no vehicle of the kind chosen now are parking spots on the map
(24 December 2026).

## ATOM rider app

Since 24 October 2026, Qick's authenticated ATOM map supplies Örebro,
Linköping, Norrköping, Jönköping, Eskilstuna, Falun and Borlänge in Sweden,
and Kassel, Münster and Göttingen in Germany. These are app-map systems,
separate from the existing public ATOM GBFS feeds. The user authorized
creating the test rider account; credentials stay in the cache's private
volume and the apps' credits link to Qick.

MoVe's separate authorized account adds Fredericton, Moncton and Saint John
in New Brunswick, Canada. Its native response is account-wide, so one
shared read supplies three reviewed city areas. The collector keeps
available electric scooters with charge, excluding hidden/active vehicles
and positions outside those areas. See the [MoVe verification](docs/move-app-map.md).

Zippy's separately authorized ATOM account adds the Club Mykonos area of
Langebaan, South Africa, using the same full-account collection mode.
South Africa is the first African country catalog. The rider session stays
private; the country and provider credits link to Zippy. See the
[coverage and verification](docs/south-african-scooter-feeds.md).

Each Qick request covers a two-kilometre circle. The collector sweeps
overlapping views across reviewed city bounds, preserving battery charge,
deduplicating scooters and excluding hidden or active vehicles. All views
must succeed before a city's snapshot changes. Rate limiting requires
four seconds between reads across all accounts, so concurrent watched
cities can refresh more slowly than once a minute. Since 25 December 2026
each vehicle has the price and range that its card in the operator's app
gives, at Qick, MoVe and Zippy alike. See the
[protocol, coverage and session guide](docs/atom-app-map.md). Other ATOM
brands require their own verified app/account access.

## BinBin guest app map

Since 24 October 2026, BinBin's scooters in 12 Turkish cities come from the map
its official app shows riders who have not signed in, and since 25 October in
Skopje, Sarajevo and Pristina. The user authorized it on 24 October. No rider
account, token or device id is used. Each reply lists the
ten scooters nearest a point, with their distances, so the Node cache sweeps
each of BinBin's 16 service areas until every point of it lies within a reply
that listed every scooter that near it, planning each sweep from the positions
of the last. One client serves every area, at most four requests a second; a
sweep that fails keeps the area's last snapshot under the usual expiry rules.
Only electric scooters inside the area's outline are published, with their
battery charge; the list gives no range, price or position time, so the
observation time is the sweep's start. The outlines are BinBin's public
service areas, in `data/binbin-areas.json`. See [the request, the proof of
completeness and the load](docs/binbin-app-map.md).

## Bolt rider app

Since 25 October 2026, Bolt's authenticated rider map supplies 118 markets
where no open feed shows Bolt, about 111,000 scooters: Germany (22 markets),
Poland (21), Ukraine (13), Latvia (12), Estonia (10), Romania (8), Lithuania
(8), Belgium (5), Portugal (5), Sweden (3), Bulgaria (3), Slovakia (2),
Kazakhstan, Cyprus, Iceland, Moldova, Slovenia and Ireland (1 each). Estonia,
Lithuania, Slovakia, Bulgaria, Moldova, Slovenia and Ireland are new
countries. The user authorized the
rider account; its refresh token and device id stay in a mode-0600 file on
the cache's persistent volume, and the one-hour access token in memory.

One request reads a whole market, on the usual watched/idle schedule, with
all markets sharing one request every half second. Only scooters are kept,
inside the system's bounds and only when the answer holds the market's own
scooter categories, with stable ids, positions and percentage charge unless
Bolt hides it. There is no range, price, rental link or position timestamp;
the observation time is the read. Markets other sources already cover
(MobiData BW's Stuttgart, Karlsruhe and Reutlingen/Tübingen, Bolt's GBFS in
Brussels and Liverpool, Entur's Oslo) are left out; Zürich's and Basel's are
read for the Swiss platform's feeds, which keep their prices and rental links. Town centres new to the catalogs are GeoNames' (CC BY 4.0), credited
with the map. See [the requests, the session, the completeness checks and the
markets left out](docs/bolt-app-map.md).

## Town centres

A town opens on the map where its first feed's area has its centre, which many
catalogs give as the middle of the operator's area or as the point of one zone.
On 25 December 2026 the 1,778 towns found by name in GeoNames were compared with
it: 558 lay over 1 km off, a phone's width at street level. Each of those was
asked once of OpenStreetMap's Nominatim, and the vehicles standing in a phone's
view of each point were counted. `data/town-centres.json` moves the 243 whose
centre shows vehicles enough. On 25 December the 153 where both gazetteers agree
and no fewer stand there: Wien from Erdberg to Stephansplatz, Duisburg by 3 km,
Joinville by 4 km from a place with none in view. On the 26th 69 more, counted by
scooters in a scooter town, where at least half as many stand there as before:
Frankfurt from the west end to the Römer, Bottrop from a place with one bike in
view to 30. A few are set by hand: Tokyo
opens at Shinjuku station, Salvador and Fortaleza at the beach where their
scooters are, Usedom in Heringsdorf. On the 29th 21 more, and Illnau-Effretikon in
`data/swiss-scooter-areas.json`: those the count of towns that open on nothing named
([observability](docs/OBSERVABILITY.md), "Towns that open on nothing") and whose own
vehicles stand together elsewhere. Each opens by hand in the part of town where they
stand: Tbilisi at Rustaveli, with 187 scooters in view, from a hill in Avlabari with
none, Riyadh in Al Olaya, Serra in Laranjeiras, Tuscaloosa at the university,
Montgomery County in Silver Spring, and Perak, a state, in Seri Iskandar. The others
stay: where few or none stand in the centre (Santiago, Seoul, Perth, Mersin,
Coventry's scooters, Klosterneuburg's, where only e-bikes do, and Lille's), where the
vehicles in the town's box are a neighbour's (Cascais, Eschborn, Windsor), where the centre
lies outside the town's own area, where the town opens in its centre whatever the
gazetteers' point (Thessaloniki by the White Tower, Budapest in Erzsébetváros),
and where the two differ. The points are OpenStreetMap's (ODbL), or GeoNames'
(CC BY 4.0) in the countries that credit it.

## Address data

Supported city names and aliases are found in the local, reviewed
scooter-city catalog, without asking any service, and are listed first. A
country, state or province typed after a city ("Lindau Deutschland",
"Portland, OR") says which one is meant, but not within a name: Staten Island
is no place in Iceland. Other places, in the parts of the world where the
catalog has countries (Europe, North America and West Asia), come
from the Address Autocomplete API of
[Geoapify](https://www.geoapify.com/) when the Worker secret `GEOAPIFY_API_KEY`
is set.
Geoapify answers from OpenStreetMap data (ODbL, credited with
`© OpenStreetMap contributors`) and other open sources it names in each answer.
Its free plan allows commercial use with visible Geoapify and OpenStreetMap
attribution, which the app displays (`Search · Geoapify`), and 3,000 requests a
day. The Worker sends the typed text, the language the app is shown in, and,
once the map shows a city or less, the map centre, rounded to about a
kilometre, as a location bias. Without one, places in the country of the
device's time zone come first, a country the browser or the iPhone sends
instead of a centre, and places in Switzerland where none is sent.
With a map centre it asks first for places within 50 km of it, and for places
anywhere, still the nearest first, only when none of those is what was typed
(Geoapify's near misses, as Zürichstrasse for "Zürich HB", do not count).
When all 20 it gives within 50 km are more than 5 km away, it asks for places
within 5 km too, which come first: over Zürich HB, those for "Bahnhof" begin
with Lottstetten's Bahnhofstraße, 28 km away over the German border, and hold
nothing in Zürich. Of those within 5 km and those within 50 km, the addresses
and shops that only their street names as typed are listed as that street, once,
before the rest of it: not Bahnhofstrasse 80, Swarovski at 78 and Bahnhofstrasse
78, but Bahnhofstrasse, and further on not Lottstetten's Bahnhofstraße 7, 2 and
8, but its Bahnhofstraße. A place on it named as typed, as a "Bahnhof Buffet",
keeps its row, and nothing is folded for text with a number, an address.
Without one it asks at the same time for places in that country and for places
anywhere, and lists that country's first: asked anywhere alone, Geoapify finds
Rothschild, Wisconsin, alone for "Rothschild", and the places of Tel Aviv's
Rothschild Boulevard only when asked in Israel; asked in Germany alone, it
finds a street in Dresden and a café for "Times Square", and New York's
square only when asked anywhere.
For text without digits it also asks, at the same time, for the towns of that
name anywhere: towns far from the map, and Fribourg for "Freiburg" next to
Freiburg im Breisgau. They are waited for as long as places are, or for 1.5
seconds. A city of the catalog typed in full asks for these towns alone. An
address typed with a city of the catalog ("Bahnhofstrasse 10, Biel") is looked
for without the city's name within 15 km of the city's centre, wherever the map
is, and anywhere near that centre when nothing is found there; a US or
Canadian address may end with its state or province and postcode
("1100 Congress Ave, Austin, TX 78701"). It leaves out places outside the
parts of the world the catalog covers, and asks for up to 20 places each time;
the app shows 5. Towns whose names are or start with what was typed come
first; those over 30 km from the map centre, unless they are cities of the
catalog, come after the streets and landmarks within 30 km of it named just as
typed ("The" and other articles aside): over Tel Aviv, "Rothschild" is the
boulevard before Rothschild, Wisconsin; "Rothschild Wisconsin" is the town.
A state or a country typed after a name says where the places of that name
are: over Portland, "Austin TX" is Austin, Texas, then a quarter named Austin
in Mesquite, Texas, whose second line names its state too ("Mesquite, TX").
A town the services name in another script than the app's, as "קרית אונו",
is written as the catalog writes it, "Kiryat Ono", or by the name of the
locality or quarter in Latin letters where they give one.

When Geoapify fails (the day's requests used up, the key refused, the service
down or slower than five seconds), or without `GEOAPIFY_API_KEY`, as in a copy
of this repository run without one, the same search goes to
[Photon](https://photon.komoot.io/), komoot's public geocoder on OpenStreetMap
data, within the part of the world around the map centre, or anywhere without
one, leaving out what is outside the catalog's parts of the world. When
Geoapify finds nothing there, as for "دبي مول" (the Dubai Mall in Arabic) away
from Dubai or "Bahnhofstrase 10", Photon is asked anywhere, still near the map
centre, with what is left of the search's ten seconds; not when a city of the
catalog starts with the text, which is shown at once, nor after Geoapify's near
misses. If Photon cannot answer then, the search has failed, which the app says
and offers to try again, and the Worker logs `photon_failure`: it does not say
that there is no such place.

The Worker has the scooter cache ask Photon, from our server's address
(`POST /api/photon`, `server/photonRelay.ts`), with the token it reads scooters
with, and asks Photon itself when the cache fails or takes over three seconds
(`photon_fallback` in the log, with the reason), but not when Photon answers that
there were too many searches. The typed text goes to the cache in the request's
body, as our server's proxy logs URLs, and the cache neither logs nor keeps it.
Until 22 December 2026 the Worker asked Photon itself, whose server refused the
connection (`HTTP 521`) of some of the addresses that all of Cloudflare's
customers share. That morning 16 of 27 searches that needed Photon failed, 16 of
the 20 answered in Frankfurt and none of the 7 in Hamburg. It refused none of 22
calls from our server, and asked again at once it refused again.

Photon's use is free within reasonable limits and may be throttled;
`PHOTON_API_URL` points the search at a Photon of our own instead of the cache,
with the public one standing in when ours fails (see DEPLOY.md). The `X-Geocoding-Data-Source`
response header names where the answer came from: `Verified scooter city
catalog` when the catalog has a city of the name, then the services that
answered (`Geoapify`, `Photon`), then `OpenStreetMap`, as in
`Verified scooter city catalog, Geoapify, OpenStreetMap`. The app
rate-limits searches.

## Map tiles

- The web map is drawn in the browser from [OpenFreeMap](https://openfreemap.org/)
  vector tiles in the OpenMapTiles schema, which hold OpenStreetMap data. They
  need no API key and are used only for interactive views, with visible
  attribution (`© OpenStreetMap contributors`, `OpenFreeMap © OpenMapTiles`),
  browser caching, and a valid referrer.
- Day and night, calm and detailed are drawn from the same tiles in the app's
  own colours (`src/lib/quietGround.ts`), so changing the appearance requests nothing.
- Tiles are cut up to zoom 14; closer in, the same data is drawn larger.
- If the tile host cannot be reached the map shows its plain ground colour and
  tries again; there is no second tile source.
- The service worker does not bulk-download or create offline tile archives.
- The iOS app uses Apple Maps.

## Walking routes

- On the web, Directions draws the way on foot on the map. It is asked of
  [Valhalla](https://github.com/valhalla/valhalla) on the
  [FOSSGIS routing servers](https://routing.openstreetmap.de/about.html), which
  route on OpenStreetMap data, through `/api/walk`: the browser never contacts
  them, and the server sends neither the visitor's IP address nor any cookie.
- Their [terms](https://www.fossgis.de/arbeitsgruppen/osm-server/nutzungsbedingungen/)
  ask for at most one request a second, a valid User-Agent and Referer, the
  attribution and a "fix the map" link, and no heavy use. The proxy sends
  `scootradar/2.0 (scootradar.com; hello@scootradar.com)` and the site as the
  referrer (a copy names itself, from its `SITE_NAME`, `SITE_URL` and
  `CONTACT_EMAIL`: `src/lib/serviceIdentity.ts`), counts all visitors together (`WALK_UPSTREAM_RATE_LIMITER`) and each
  visitor (`WALK_API_RATE_LIMITER`), and refuses walks over 10 km in a straight
  line, which open Google Maps instead. The credits list FOSSGIS and link to
  <https://www.openstreetmap.org/fixthemap>.
- The address is `WALK_ROUTE_API_URL` in `wrangler.jsonc`, as FOSSGIS asks, so
  that a Valhalla of our own can take over (`https://` only). A walk asks again
  at most every 15 seconds and ten times, when the walker leaves the way or the
  scooter moves; routes with a ferry are refused.
- The iOS app routes with Apple Maps (MapKit).

## Scooter parking in France, Germany and Italy

The reviewed regional GBFS systems also supply `station_information`,
`station_status` and `geofencing_zones` where published. Actual virtual parking
bays are shown from zoom 16, filtered to the selected providers. Parking never
adds to scooter counts or disappears because of a battery filter. Selecting a
bay identifies the operator, explains published mandatory-parking rules and
opens directions. The operator app remains the final check for ending a ride.

- GBFS 2.3 `vehicle_type_id` and GBFS 3 `vehicle_type_ids`, localized names,
  polygon holes, ordered rules, global defaults and active dates are supported.
- Only scooter-compatible virtual/infrastructure stations are used. Lime's
  synthetic whole-city stations in Lille and west of Paris are excluded. Lime's Lille parking instead
  comes from the official MEL inventory of mandatory e-scooter bays, paginated
  and cached hourly. Bike-only and non-parking records are excluded. This
  municipal inventory does not publish live return availability. Missing spots
  do not imply unrestricted parking.
- `is_returning=false` removes a bay. Virtual stations do not require installed
  docking hardware: Pony publishes `is_installed=false` alongside
  `is_returning=true` throughout its virtual parking feeds.
- Hoppy lists no station, but its global rules forbid ending a ride and its small
  zones allow it. Since 24 December 2026 each of those zones, at most 300 m from
  corner to corner, is a spot at its middle, where a ride must end
  (`parkingZones` in the catalogs): 2,565 in its 16 towns. A zone within one that
  forbids ending a ride is left out, and so is one with a speed limit. That
  evening 9 in 10 of Hoppy's scooters stood within 30 m of a spot.
- RideMovi's map lists parking places in eight towns of Germany, Greece and
  Italy, read once a day with its areas (below): those in a no-parking area are
  where a ride must end there.
- Static station/rule metadata is cached for an hour; return status is refreshed
  with each scooter collection. A parking failure does not fail scooter collection.
  The API marks retained parking stale and stops exposing it after five minutes.
- Map requests read the persistent snapshot, and ask for a collection of the
  systems they cover. Country/city overviews omit
  parking geometry and individual bays to keep low-zoom payloads small.

References: [GBFS station information and geofencing](https://github.com/MobilityData/gbfs/blob/master/gbfs.md),
[Dott France's published GBFS feeds](https://transport.data.gouv.fr/datasets/tier-dott-gbfs-france?locale=fr).

Lille source and attribution: [Métropole Européenne de Lille — mandatory shared
e-scooter and e-bike parking](https://www.data.gouv.fr/datasets/espaces-de-stationnement-des-trottinettes-electriques-et-velos-a-assistance-electrique-en-libre-service).


## Ride and parking zones

A preview, on unless turned off (Settings → Map → Ride and parking zones, on
the website and in the iOS app, or `/map?zones=0`), draws from zoom 14 the zones that the Swiss national systems,
Hopp's towns and the regional GBFS systems publish in `geofencing_zones`:

- No riding (`ride_through_allowed=false`, or a limit of 0 km/h), no parking
  (`ride_allowed=false`, or GBFS 3 `ride_end_allowed=false`) and slow zones (a
  limit of 18 km/h or less, so the UK's 10 mph zones count). Zones whose rules
  allow everything else, such as operating areas, the 19 km/h Dott sets over a
  whole city and zones that ask for parking at a station, are not drawn.
- A zone is read by its first rule for a scooter type, or for every type; zones
  for bikes only, and zones outside their `start` and `end`, are left out.
- A no-riding area of more than 45 km² is what lies beyond its operator's own
  service area (Voi's in Germany and Norway, Lime's around Zürich, Seattle and
  Tel Aviv, Bolt's around Oslo, Zeus's around Freiburg), and forbids that
  operator's scooters alone. Since 25 December 2026 it is left out where another
  feed's scooters are asked for too: until then it lay over a tenth or more of
  the view in 23 of 100 towns drawn from a week's requests, over all of Hilden,
  as if nobody might ride there. Where one feed has all the scooters its edge
  stays. The apps get it so as well, as the server leaves it out.
- Smaller edges, and the no-parking ones, are told by where the scooters stand
  (`server/zoneEdges.ts`, since 26 December 2026), as the feeds name nothing that
  tells them from a park. Each time a feed's zones are read, a no-riding or
  no-parking area of 1 km² or more is its operator's own edge when at most 2 % of
  its scooters stand in it, ten of the others' or more and ten times as many as its
  own do, and those at least three quarters as close together as around it. In a
  place kept clear of everyone's they are few: Zürich's airport has 0.6 a km² and
  its surroundings 6, the Rhine in Köln 4 and its banks 68. An area of more than
  45 km² is one when at most a fifth of its operator's scooters and three times as
  many of the others' stand in it: where rides end at marked places alone in a whole
  town, as Dott's in Milton Keynes, over nine in ten of its own do. That day 49 of
  26,418 areas were edges, with 10,800 of the others' scooters in them: GCOO's
  "No riding" over central Washington, Lime's over Bat Yam, and "No parking" over all
  of Opfikon, Uster and Herzliya, Chicago's Loop and the west and east of Berlin.
  They are left out as the larger ones are. A feed with fewer than 20 scooters, as at
  night where they are out of use, tells nothing new; an edge found before stays one.
- With one operator alone shown the website asks for its zones by name
  (`provider=`), and gets its edges too; the apps ask for every operator's.
- The zones of a feed nobody can ride with now are not read: one that lists nothing
  in the town, as Bird's in Biel and Schaffhausen, is in its winter break, or whose
  operator has left.
- Each zone is drawn whole: a parking spot a feed lists before the no-parking
  zone around it is not cut out of that zone, and the operator's app has the
  final word.
- On the map each kind's zones are merged into one shape, whichever operators
  publish them and with a city's own zones of that kind (below), so the same
  rule over a street is drawn once, within one edge, as in the apps; no
  parking's and slow zones' edges give way within no riding's zones and along
  their edge. Only the providers shown are merged, so one provider shown shows
  its own. A city's rules outside their hours, drawn dimmer, and those with
  hours, hatched the other way, are merged apart.
- The cache reads a system's zones only once a view with the layer on reaches
  its area, keeps them an hour and lets them go after six hours without such a
  view. Shapes are simplified to 2 m; one answer carries at most 60,000 points,
  slow zones left out first, then no-parking zones.
- GCOO publishes no GBFS feed, but since 29 October 2026 its zones in Los
  Angeles, Arlington and Alexandria come from its app's public area file
  (`region.gbike.io/us/all_polygons.json.gz`): its no-ride and slow zones, which
  give no speed, and its no-parking areas, holes included, credited to GCOO. The
  file is read once an hour for the three towns, and each zone goes to the town
  whose box it reaches into whose centre is nearest, so that a zone in both
  Virginia boxes is drawn once (see the
  [coverage audit](docs/american-scooter-feeds.md#gcoo) for the counts).
- RideMovi publishes no GBFS feed either. Since 24 December 2026 its no-riding
  and no-parking areas come from its rider map, in the replies that list its
  scooters, once a day (see
  [Areas and parking places](docs/ridemovi-app-map.md#areas-and-parking-places)).
- Whoosh publishes none either. Since 25 December 2026 the forbidden areas of its
  rider map, where it says a scooter stops, are drawn as no riding, from the list
  its sweeps read each hour (see
  [Forbidden areas](docs/whoosh-app-map.md#forbidden-areas)).

Streets where a city or its police forbids riding, in `data/rule-zones.json`,
are drawn as no riding's zones are, from zoom 14 whether the layer is on or
not, hatched the other way for their hours and dimmer outside them; the legend
gives the hours, its swatch hatched the same way, and names who forbids it,
linked to where they say so. The iOS app has them as built
(ProviderCatalog.generated.swift), and so does the Android app (catalog.json).
So far Seoul's three kickboard-free streets, 12:00 to 23:00 every day: Hongdae's Red Road (sections R1 to R6) and
Banpo's academy street since 16 May 2025
([Seoul and the Seoul police](https://news.seoul.go.kr/traffic/archives/514266)),
and Daechi-dong's academy street since 30 September 2026
([Gangnam-gu](https://www.gangnam.go.kr/board/B_000031/1075336/view.do?mid=ID01_0313)).
Each was traced from its authority's map, [Seoul's](https://mediahub.seoul.go.kr/archives/2014422)
and the one in Gangnam's notice, laid over OpenFreeMap's roads: Hongdae's and
Daechi-dong's lines follow the line drawn, Banpo's are the roads under it,
© OpenStreetMap contributors under the ODbL. The legend credits it after the
authority, "Seoul, lines © OpenStreetMap", since the iOS app's Apple map
credits no OpenStreetMap. Map rules otherwise don't rest on OpenStreetMap:
these lines are the user's exception (1 November 2026), and it covers this
layer only: streets where a city forbids riding, and since 3 November 2026
streets where it asks scooters to ride slowly and areas where it forbids
riding, each traced on OpenStreetMap where the city names it but publishes no
shape. Where and when each rule holds still comes from its authority alone,
and so does a slow street's speed, kept in data/rule-zones.json and, since
3 November 2026, named in the zones' legend on the website and in both apps
("Slow: 6 km/h", Linköping's). The pages are under KOGL Type 4
(credit, no commercial use, no changes): only where and when the rule holds is
taken from them, not their maps or words. Yeonsinnae's and Wirye's streets,
which the press reports from 30 September 2026, wait for an official page.

Antalya's Yaşar Sobutay Bulvarı, the Lara tourist road, is closed to e-scooters,
Roadpet and Ginger vehicles in every public area within Kemerağzı and Kundu, at
all hours, since UKOME decision 2025/09-708 of 30 September 2025; decision
2026/06-374 of 30 June 2026 added three- and four-wheeled mopeds
([UKOME decisions](https://www.antalya.bel.tr/tr/ukome-kararlari?ukome-yil=2026&ukome-ay=6)).
No map was published. UKOME's own decisions name the road "Lara Turizm Yolu
(Yaşar Sobutay Bulvarı)", once "Tesisler Caddesi", and place parcels and
hotels on it, from Concorde and Kundu Bazaar in Kemerağzı to Titanic Mardan
Palace and Trendy Lara in Kundu. The land registry's parcel map (TKGM) puts those
parcels 7 to 35 m from OpenStreetMap's two carriageways there. The lines are
those carriageways, © OpenStreetMap contributors under the ODbL, from the edge
of Kemerağzı (OpenStreetMap's boundary, within about 25 m of the registry's) to
Trendy Lara: about 6.5 km, credited "Antalya UKOME, lines © OpenStreetMap". The
0.9 km on to Kumköy, which no decision names, is left out, and so is Güzeloba,
where the same boulevard is open to scooters. Turkey's credits add "Antalya's
no-ride boulevard traced on OpenStreetMap, ODbL" and the OpenStreetMap link.

Chicago's shared scooters "cannot be operated on the Lakefront Trail, The 606
(Bloomingdale Trail), or the Chicago Riverwalk", at any hour
([CDOT](https://www.chicago.gov/city/en/depts/cdot/supp_info/escooter-share-pilot-project.html),
2 November 2026). CDOT publishes no map of them, and its data portal holds only
the pilots' areas of 2019 and 2020. The lines are OpenStreetMap's ways of those
names, © OpenStreetMap contributors under the ODbL: the Lakefront Trail from
Ardmore Avenue to 71st Street, its bike and its walking trail where it has two,
with the Navy Pier Flyover that carries it over the river and without its
connectors (58 km of lines, 1,252 points); the Bloomingdale Trail from Ridgeway
to Ashland Avenue; and the Chicago Riverwalk on the Main Branch's south bank,
from Lake Shore Drive to Lake Street, without its steps or the other riverwalks
along the river. They are credited "Chicago DOT, lines © OpenStreetMap", and the
United States' credits add "Chicago's no-ride trails and Tampa's no-ride
streets traced on OpenStreetMap, ODbL". Sheridan Road from Devon to Bryn Mawr Avenue, a no-scooter zone since
July 2026 by the Sun-Times, is not on CDOT's page and is not drawn. A rule zone
counts as over a view only where a piece of its lines is, not wherever its
bounds are: the Lakefront Trail's bounds cover the Loop.

Edmonton's shared e-scooters and e-bikes may neither ride nor park "on Whyte
(82) Avenue between 112 Street and 97 Street"
([City of Edmonton](https://www.edmonton.ca/transportation/cycling_walking/bike-electric-scooter-sharing),
2 November 2026), which publishes no map of it. The lines are OpenStreetMap's
carriageways of Whyte Avenue NW and 82 Avenue NW between 112 Street NW and 97
Street NW, © OpenStreetMap contributors under the ODbL: about 2.7 km, one
carriageway or two. The single one is joined to one of the two it splits into at
Gateway Boulevard, as three lines meeting there made the bands' union fail.
They are credited "City of Edmonton, lines © OpenStreetMap", and Canada's
credits add "Edmonton's no-ride stretch of Whyte Avenue traced on
OpenStreetMap, ODbL". Its slow zones and Mill Woods' corrals are not drawn.

Calgary's shared e-scooters and e-bikes slow to 15 km/h "on 4 Street S.W. in
Mission, 9 Avenue S.E. in Inglewood, 8 Avenue S.W. in the downtown core and
along 10 Street N.W. and Kensington Road in Kensington"
([City of Calgary](https://www.calgary.ca/bike-walk-roll/electric-scooters.html),
read 3 November 2026), which publishes no map of them and gives no ends but
the communities, whose outlines OpenStreetMap has. The lines are
OpenStreetMap's, © OpenStreetMap contributors under the ODbL: 4 Street SW
along Mission, the edge it shares with Cliff Bungalow, from 17 Avenue SW to
the Elbow River (about 1 km); 9 Avenue SE within Inglewood (2.9 km of
carriageway, from the Elbow River east, its industrial stretch included); 8
Avenue SW within the Downtown Commercial Core, Stephen Avenue among it (1.4
km); and 10 Street NW from Memorial Drive to Riley Park (0.6 km), the stretch
the City's Main Streets programme gives that main street
([City of Calgary](https://www.calgary.ca/PDA/pd/Documents/main-streets/what-weve-learned/10StNW.pdf)),
as Kensington is no community. Kensington Road, which nothing bounds, is
not drawn. They are credited "City of Calgary, lines © OpenStreetMap", and
Canada's credits name them beside Edmonton's. Neither operator publishes a
slow zone there to compare: Bird's GBFS has only no-parking zones in those
places, and Lime none.

No one in Calgary may "use or operate any … e-bike, e-scooter or a similar
e-transport vehicle" while "in the 7th Avenue transit corridor"
([Transit Bylaw 4M81](https://publicaccess.calgary.ca/lldm01/livelink.exe?func=ccpa.general&msgID=PyAccATqyZ&msgAction=Download),
14(14), read 3 November 2026), "the street, sidewalks, stations and platforms
on 7th Avenue South" between "the western boundary of 4th Street East" and
"the eastern boundary of 11th Street West" (2(n)). The City's 2021 permit
rules for shared e-scooters make it a no-riding and no-parking zone, "all the
sidewalks along 7 Avenue Transit Corridor between 4 Street east and 11 Street
west" included
([City of Calgary](https://www.calgary.ca/content/dam/www/transportation/tp/documents/cycling/cycling-strategy/electric-scooter-program-framework-appendices.pdf),
25 March 2021). It is drawn as a no-ride street on OpenStreetMap's way of the
transit mall, 7 Avenue S, read the same day, from the eastern carriageway of
11 Street SW to 4 Street SE (2.5 km), credited "City of Calgary, lines ©
OpenStreetMap", and Canada's credits name it with the slow streets. Two of the
City's other rules are not drawn. Its page says "E-Scooters are not permitted
on busier roadways like Macleod Trail" and, "as per Bylaw 26M96", that they
"are not allowed to ride on busy roadways such as Macleod Trail, or busy
sidewalks": Macleod Trail is an example, and the Traffic Bylaw's rule is that
"a person shall not operate an e-scooter along any section of road where the
roadway has lane markings unless within an exclusive bicycle lane" (44(3.2)),
on any such road, its sidewalks still open, so no stretch of it is bounded.
And it asks riders to "stay off the pedestrian path and walk only zone along
the Bow River pathway", which neither the page nor the Parks and Pathways
Bylaw 11M2019 bounds.

Tampa's "shared micromobility vehicles shall not be ridden in the following
locations: Tampa Riverwalk, Bayshore Boulevard, 7th Avenue"
([City of Tampa](https://www.tampa.gov/tss-transportation/programs/shared-micromobility-program),
updated 7 May 2025), which publishes no map of them. The lines are
OpenStreetMap's, © OpenStreetMap contributors under the ODbL, read on 2
November 2026: the Tampa Riverwalk's footways and cycleways, its steps left
out (about 4.8 km); Bayshore Boulevard's carriageways from Platt Street to
the fence of MacDill Air Force Base, whose roads aren't the City's (about
17 km of carriageway, two for most of the way); and East 7th Avenue from
Nebraska Avenue to 22nd Street (1.6 km). The City's notice of April 2024 has
"7th Ave. (Ybor City)" and neither gives the avenue's ends, so they are Ybor
City's as the City bounds its Ybor City CRA, "22nd Street on the east,
Nebraska Avenue on the west"
([City of Tampa](https://www.tampa.gov/CRAs/ybor-city/history)); Spin's
no-ride zone on it, in its GBFS, runs from about Nuccio Parkway to just past
22nd Street. They are credited "City of Tampa, lines © OpenStreetMap", and
the United States' credits name them beside Chicago's trails.
Hyde Park Village and Armature Works, in the April 2024 notice but not on the
programme page, are not drawn.

Brighton & Hove's hired e-scooters may not be ridden in its "24-hour no-go
locations", among them "Cranbourne St, Brighton", "The Undercliff (Marina to
Saltdean)", "Hove Promenade" and "Kensington Gardens"
([Brighton & Hove City Council](https://www.brighton-hove.gov.uk/travel-and-road-safety/travel-transport-and-road-safety/beryl-e-scooters-trial),
read 2 November 2026), which publishes no map of them. Those four are drawn,
on OpenStreetMap's ways of those names, © OpenStreetMap contributors under the
ODbL: Cranbourne Street and Kensington Gardens, two short pedestrian streets;
the Undercliff Walk from the Marina to Saltdean (about 5.4 km); and the ways
OpenStreetMap names Hove Promenade, from Hove Lagoon to Medina Terrace (about
1.8 km). The promenade on east of Medina Terrace, by Hove Lawns, is unnamed
there and not drawn. The list also bars "all skate parks and bike pump
tracks" (read 3 November 2026). They are drawn as no-ride areas on
OpenStreetMap's outlines, read the same day: the four outdoor skateparks the
council's [skateparks page](https://www.brighton-hove.gov.uk/libraries-leisure-and-arts/sport-and-activity/skateparks-brighton-hove)
names, at The Level, Hollingdean, Woodingdean and Saltdean Oval, and a
concrete skate area of about 60 m² in Woodingdean Central Park, which
OpenStreetMap maps as one but the council's list doesn't name. The Hove
wheeled sports area by Hove Lagoon, its skate plaza and the city's one bike
pump track, opened in September 2024, is a point alone in OpenStreetMap, whose
outline there is still the old Hove Lagoon skatepark, closed that month
([Brighton and Hove News](https://www.brightonandhovenews.org/2024/09/13/new-skatepark-pump-track-and-roller-area-now-open/)),
so neither is drawn. Nor are BYC's indoor skatepark, "upstairs at Brighton
Youth Centre", which OpenStreetMap places outside the building, Hollingdean's
old ramps, which it marks abandoned, or a playground in Knoll Recreation
Ground, Hove, which it tags for skateboarding but maps as a playground, not a
skate park, and the council doesn't name. They
are all credited "Brighton & Hove City Council, lines © OpenStreetMap", and
the United Kingdom's credits add "Brighton & Hove's no-ride streets and skate
parks traced on OpenStreetMap, ODbL" and the OpenStreetMap link. The rest of
the list is not drawn: the lower promenade and the Madeira Drive Boardwalk,
which OpenStreetMap names only in part or not at all, The Lanes, Churchill
Square, The Level's crosswalks, Falmer and Stanmer north of The Keep, the A259
from Black Rock to Saltdean, whose east end isn't given, and the timed and
temporary zones, whose hours aren't. Beryl's
GBFS for Brighton outlines 19 zones by name (Boardwalks, Lower Promenade,
Brighton Marina & Undercliff…) with no rules, so the zone layer draws none of
them.

Warsaw's roads authority, the Zarząd Dróg Miejskich, has no power to set
binding rules for e-scooters, so it agrees them with the companies that rent
them, Bolt, Dott and Lime: since 2021 no riding or parking in "Stare Miasto,
Ogród Krasińskich, Łazienki Królewskie" and 12 km/h on Krakowskie
Przedmieście and Nowy Świat "when they are a pedestrian street", Chmielna's
pedestrian stretch and the Vistula boulevards where they have no separate
cycle path; and since 22 May 2026 no riding in Park Sowińskiego and Lasek na
Kole and 12 km/h on "ul. Złota, Zgoda, Bracka, Plac Centralny, most pieszo
rowerowy"
([ZDM](https://zdm.waw.pl/aktualnosci/warszawa-wprowadza-nowe-zasady-dla-e-hulajnog-na-wynajem/),
22 May 2026), with no map. They are drawn on OpenStreetMap's shapes, ©
OpenStreetMap contributors under the ODbL, read on 3 November 2026: the
parks' and the wood's outlines (Łazienki's and Lasek na Kole's in two parts
each, either side of Agrykola and of a path); for the Old Town, the outline
of the Historic Centre of Warsaw, its World Heritage site (24.7 ha), less 10 m
either side of the cycle and foot paths along the Wisłostrada at its edge,
and not the wider district OpenStreetMap names Stare Miasto, which takes in
the Wisłostrada and the boulevard below it; Plac Centralny's outline, a slow
area; the pedestrian and living-street ways of Chmielna, from Marszałkowska to
Nowy Świat, of Zgoda, and of Złota and Bracka, which are roads of 30 to 50
km/h beyond them; and the deck of the Kładka Magdaleny Abakanowicz, Warsaw's
foot and cycle bridge over the Vistula. They are credited "Warsaw ZDM, lines ©
OpenStreetMap", and Poland's credits add "Warsaw's no-ride areas and slow
streets traced on OpenStreetMap, ODbL". Krakowskie Przedmieście and Nowy
Świat are not drawn, as ZDM doesn't give the hours they are pedestrianised,
nor the boulevards, whose stretches it doesn't name.

Linköping's agreement with the companies that rent e-scooters there has them
keep their scooters to 6 km/h on "Hantverkaregatan, Borgmästaregatan,
Bokhållaregatan, Hospitalsgränd, Stora Badstugatan, Torggatan och
Tanneforsgatan samt centrala delar av Nygatan, Ågatan, Platensgatan,
Klostergatan och Repslagaregatan" and on "Stora torget, Hospitalstorget, Lilla
torget och Farbror Melins torg"
([Linköpings kommun](https://www.linkoping.se/stadsplanering-och-trafik/cykla-och-ga/elsparkcyklar),
updated 17 June 2026), with no map. The seven streets are drawn on
OpenStreetMap's ways of those names, © OpenStreetMap contributors under the
ODbL, read on 3 November 2026: short pedestrian streets in the centre, 80 to
170 m each, all of each name's ways; the four squares on OpenStreetMap's
outlines of them, as slow areas. The central parts of the other five streets
are not drawn, as the page doesn't say where they start and end. They are
credited "Linköpings kommun, lines © OpenStreetMap".

Gävle's hired scooters slow to "den godkända hastighetsgränsen" in low-speed
zones that include "Drottninggatan, delar av Nygatan och Centralplan"
([Gävle kommun](https://www.gavle.se/bygga-trafik-och-miljo/cykla-i-gavle/hyr-elsparkcykel-och-elcykel-i-gavle/),
updated 11 September 2026), with no map and no speed. Drottninggatan is drawn
on OpenStreetMap's pedestrian ways of it, from Vågskrivargatan to Centralplan
(about 750 m), not the 30 km/h block on to Drottningbron nor the 50 km/h
street of that name east of the railway; Centralplan on its ways, the living
street before the station, 7 km/h for cars, and a parking aisle. The parts of Nygatan, which the
page doesn't name, are not drawn. They are credited "Gävle kommun, lines ©
OpenStreetMap", and Sweden's credits add "Linköping's and Gävle's slow streets
traced on OpenStreetMap, ODbL" and the OpenStreetMap link. Our map has no
operator zones in either town to compare them with.

The zones cities set for shared e-scooters, in `data/city-zones.json`, are
drawn the same way, from zoom 14 whether the layer is on or not, each kind as
the operators' (no riding, no parking, slow), the places to park in green and
Nagoya's pavements as teal lines; the legend names the city, linked to where it
says so. The web loads a city's zones, `data/city-zones/<id>.json`, only once a
view reaches it; the iOS app has them as built (CityZones.generated.json, in the
app), all but Nagoya's pavements,
which `scripts/generate-provider-catalog.mjs` leaves out of both apps'
catalogs, and Berlin's, Hamburg's and Dallas's, too many to build in, and San Francisco's of a few days: the iOS app
downloads those from the website's `/zones/v1/` once a view reaches the city
([city zone downloads](docs/city-zone-downloads.md)); the website draws them
as it does the others. `scripts/update-city-zones.mjs` reads
them again. Aachen, Alexandria, Basel, Berlin, Bordeaux, Braunschweig, the City of London,
Cleveland, Hamburg, Helsinki, München, Münster, Reykjavík, Rīga, Rostock, St. Albert,
San Francisco, Santa Monica, Stockholm, Tampa, Taupō, Turku, Vancouver, Vantaa, Washington, Wien and
Zürich state a licence or terms for their layers, Washington for two of its three; since 28 October 2026 a
city's public zone layers are drawn regardless, credited to the city, and since 1 November 2026 a public
zone map the city itself points to, as Stavanger's on Nivel's platform, Long Beach's, Nashville's,
Baltimore's, Milwaukee's, Salt Lake City's and San Antonio's on Populus's and Nashville's PDF of its corrals.
Since 10 November 2026 a city's terms do not hold its layers back either, where they allow only personal
or non-commercial use or ask for its written permission first: Austin's, Augsburg's, Budapest's, Denver's,
Düsseldorf's, Kassel's, Kraków's, Le Chesnay-Rocquencourt's, Leeds's, Lisboa's, Mülheim an der Ruhr's,
Nürnberg's, Orlando's, Phoenix's, Plymouth's, Roma's, Stuttgart's, the University of Florida's and Vilnius's
are drawn so, credited to the city, the university or JUDU, Vilnius's transport agency.
A Populus map counts when the city's page links it or the trip dashboard beside it, as Nashville's
does; what a policy gives the operators alone (drop zones, caps, fees) and a zone in force only at some
hours or on some days are not drawn. Such a map may go without notice: nothing watches for it,
and a city whose map stops answering keeps the zones last read from it, each city's entry here giving
its source and the date it was read. On 23 December 2026 all were read again: 23 cities' had changed, and
three did not answer, Aachen's, Hamburg's and Wien's.

- **Aachen** (read 31 October 2026): the Stadt Aachen's 23 parking areas
  for e-scooters set up (`status` eingerichtet, and Reitwm, an unexplained
  value whose 7 areas lie in holes of the no-parking zones as the others do),
  named by their address (`adresse`), and its 6 no-parking zones, 72 shapes
  on the map, the layers `abstellflaechen_fuer_e_tretroller` and
  `abstellverbotszonen_fuer_e-tretroller` of its open data WFS
  (`geoserver.aachen.de/opendata/e_scooter`), which its
  [geoportal](https://geoportal.aachen.de/extern/) draws as "Abstellflächen
  und Verbotszonen". The centre's zone, of 67 parts, takes in the city inside
  the Alleenring with a hole at each parking area, so a scooter there is left
  only in one; one parking area, Augustinerbach 12, lies within it. Its 29
  provisional areas (vorläufig) are not drawn, nor the 30 m buffers round
  the first ones. The WFS's terms are the Datenlizenz Deutschland –
  Namensnennung 2.0, credited "Stadt Aachen" with the year the data was
  fetched, as the legend does: "Stadt Aachen (2026), DL-DE BY 2.0". The legend
  links the city's
  [Sharing page](https://www.aachen.de/in-aachen-leben/mobilitaet-verkehr/mobilitaetsangebote/sharing/):
  parking areas are set up in the centre and the districts, and its council's
  report of June 2025 (FB 68/0182/WP18) sets the virtual no-parking zones so
  that scooters are parked in them.
- **Alexandria** (read 30 October 2026): the City of Alexandria's 63 corral
  areas, 13 no-ride zones and 6 slow zones, from its open data under CC0
  ([Corral Areas](https://www.arcgis.com/home/item.html?id=08767b36d91742919d94100b2c8258c7),
  [Micromobile Restrictions](https://www.arcgis.com/home/item.html?id=0a02f6c5b3fc42009ce6420730a12326),
  both updated 7 April 2026). The no-ride zones are pedestrian-only places and
  synthetic athletic fields (`RSTNCAT` "No Ride Zone", 0 mph); the slow zones
  (`RSTNCAT` "Slow Zone, No Parking", 6 mph) are drawn as no-parking zones too.
  The legend links the City's
  [Dockless Mobility page](https://www.alexandriava.gov/DocklessMobility): the
  slow zone of Robinson Landing, made permanent, was extended over the Old Town
  waterfront, the pedestrian blocks of King Street and Founders Park.
- **Antwerpen** (read 23 December 2026): the Stad Antwerpen's zones for shared
  e-steps, layers of its geodata service shown on its open data portal: 38
  no-go zones (36, some of two parts; cemeteries, tunnels), 331 no-parking
  zones (parks, the city centre) and 45 low-speed zones (44; the Meir and
  other busy streets), the layers "deelmobiliteit NOGO-zones", "NOPARK-zones"
  and "LOW_SPEED-zones" of `portal_publiek11/MapServer`, revised in August 2022 and republished on 17 September 2026; and its 211
  drop zones for e-steps (`modus` "Step" or "scooter en step"), where shared
  vehicles are preferably left, of the 519 in `portal_publiek13/MapServer`'s
  `deelmobiliteit_drop_zones`, kept daily. They state only "Copyright: Stad Antwerpen" and are
  drawn under the rule of 28 October 2026, credited to the city. The zones'
  names are mostly ids (`GISID_323`), so they are named after the city; the
  drop zones by theirs ("Dropzone Meir 1"). antwerpen.be answers scripts 403,
  so the legend links the portal's
  [NOGO-zones](https://portaal-stadantwerpen.opendata.arcgis.com/datasets/55c2b107304e43bca2c63b9aa516adcf_1068),
  whose description says what each layer is. Left out: the drop zones for
  mopeds (Felyx), cargo bikes (Cargoroo) and bikes (Donkey Republic).
- **Arlington County** (read 23 December 2026): the County's 128 installed
  shared mobility device corrals, for scooters and bicycles, each drawn as a
  disc 5 m round its point, from layer 2 of its `Open_Data/od_Transportation_Layers`
  feature service, which its
  [corrals map](https://arlgis.maps.arcgis.com/apps/instant/basic/index.html?appid=f525cf9c5bce4cbb9c360b2daecdf31c)
  draws ("Last Revision Date: 3/12/2025", synced in October 2026). Left out:
  the corrals proposed, approved, not approved or removed, for good or for a
  while, as the 9 "Temporarily removed" the County's map shows apart. Its GIS
  data is "provided as a public resource", © Arlington County and not in the
  public domain; it is credited "Arlington County". The legend links the
  County's
  [page](https://www.arlingtonva.us/Government/Programs/Transportation/Scooters-and-Dockless-Bikeshare),
  which answers scripts 403: more than 100 corrals give riders safe places to
  park e-scooters and e-bikes upright and out of the way.
- **Arlington National Cemetery** (read 29 October 2026): no city's, but a
  federal rule's. No one may ride "a bicycle or similar conveyance" in an Army
  National Military Cemetery without a pass to visit a grave
  ([32 CFR 553.33(c)(8)](https://www.ecfr.gov/current/title-32/section-553.33)),
  while Bird's zones and GCOO's let scooters ride through it, parking only
  barred. It is one no-riding zone, the cemetery's outline from
  [OpenStreetMap](https://www.openstreetmap.org/relation/2475077) (© OpenStreetMap
  contributors, ODbL), and the legend credits the rule and OpenStreetMap. The
  outline's one hole, about 60 m across, is bleachers within the cemetery, so
  the zone has none.
- **Atlanta** (read 23 December 2026): the City of Atlanta's 32 installed
  micromobility corrals, 16 the City's and 16 Midtown Alliance's, each drawn as
  a disc 5 m round its point, from its `Micromobility_Corrals` feature service
  (`InstallationStatus` "Complete"), which its Department of Transportation's
  [Micromobility Corrals and Racks Map](https://www.arcgis.com/home/item.html?id=bc4a33a056b84971b97b0de992d33b63)
  draws. Left out: the 14 not yet installed. The layer states no licence; it is
  drawn under the rule of 28 October 2026, credited "City of Atlanta".
  ATLDOT's [page](https://atldot.atlantaga.gov/services-2/bikes-and-scooters/)
  doesn't name the corrals, so the legend links the map. Also left out: the
  downtown no-parking and slow zone (`Shared_Micromobility_No_Parking_Slow_Zone`,
  May 2026), which no City page describes; Bird's own no-parking zone there,
  of the same outline, is drawn as Bird's.
- **Augsburg** (read 11 November 2026): the Stadt Augsburg's 37 parking
  places for e-scooters (`SYMBOL` "E-Scooter Stellplatz", of the 218 places
  to park in layer 16, "Parken", of its geoportal's map service
  `Geoportal_Projekte/Verkehr_Mobilität`, loaded 14 September 2026), points
  each drawn as a disc of 5 m and named by their street, less "Stellplatz"
  or "Standort". The layer answers no query or find, so they are read by
  identify over an envelope round the city, as Bergen's are. The legend links
  the city's
  [e-scooter page](https://www.augsburg.de/buergerservice-rathaus/verkehr/fair-im-verkehr/e-scooter)
  (updated 26 May 2026): in the city centre a hired e-scooter may be parked
  only within the specially marked places, or its rental runs on, and the
  [Stadtplan](https://geoportal.augsburg.de/WebDaten/synserver?project=stadtplan&client=auto&view=parken)
  shows them. The centre itself is not published as a shape, nor drawn. The
  geoportal's terms require the city's prior written permission for any use;
  drawn credited "Stadt Augsburg", under the rule of 10 November 2026.
- **Austin** (read 10 November 2026): the City of Austin's 25 parking boxes
  and corrals (`Status` "Complete"), each a disc 5 m round its point, named
  for its address, and 16 of the 17 areas of its micromobility regulations:
  3 no-parking areas, where no ride may end (the medical area, the School for
  the Blind, and Red River Street at Cesar Chavez), 3 slow zones (8 mph near
  the Waller Creek Trail, 5 mph round Republic Square and at Q2 Stadium) and
  10 no-riding areas (St. Edward's University, the State Capitol's grounds,
  the UT Pickle Research Campus, Austin Community College, Walnut Creek
  Metropolitan Park, the North Star Greenbelt, the Domain, two private
  properties, and Republic Square's park, where riders dismount and walk),
  from the feature services `Shared_Mobility_Operations_Micromobility_Regulations`
  (last edited 16 September 2021) and
  `Shared_Mobility_Operations_Parking_Boxes_and_Corrals` (2 November 2022).
  Both are layers of the City's
  [Shared Mobility Operations map](https://austin.maps.arcgis.com/apps/webappviewer/index.html?id=7680eb73d6504c92b62ea31073ae9340),
  whose web map (5 August 2024) shows "shared mobility infrastructure and
  regulations currently in place", and which the City's
  [Shared Mobility](https://www.austintexas.gov/sharedmobility) page links:
  there are areas where scooters are not allowed; park in parking boxes,
  marked spaces for dockless devices, and off bridges. The Director Rules
  for dockless operations (filed 8 August 2025) keep the operators' riders
  out of parks, campuses and State land unless agreed and let the Director
  set geofences. Lime's public zone file for Austin (10 November 2026) holds
  most of the areas by name, some milder (Austin Community College's, Walnut
  Creek's, North Star's and the Domain's as no-parking only, Republic Square
  at 10 mph), and not the residential apartments, Red River at Cesar Chavez,
  the Waller Creek Trail or Q2 Stadium. Left out: the 15 boxes pending
  installation; the sidewalk between Congress Avenue and Trinity Street, where
  the operators may not deploy, its only rule; and the 21 no-lock areas near
  waterways, each a point on a bridge, which a disc 5 m round it would not
  cover. The Domain is in two parts, one a sliver of 9 m². The layers state
  no licence, and the City's legal notice grants use of its files for
  personal use only; drawn credited "City of Austin", under the rule of
  10 November 2026. The legend links the City's page.
- **Baltimore** (read 30 October 2026): the Baltimore City Department of
  Transportation's 71 scooter corrals, "locations of corrals for the shared
  scooter program", each a disc 5 m round its point, from its `Scooter_Corrals`
  feature service (`ScooterCorrals_20240530`, "Last updated 2024"), all of
  which its
  [Bike Racks and Scooter Parking Map](https://www.arcgis.com/home/item.html?id=b14d91d49b584dfdb1c6ca3713a30231),
  updated in August 2026, shows alike: its `Has_Scoote` field, "Yes" for 45, is
  not explained, so all are drawn. The layer states no licence; it is drawn
  under the rule of 28 October 2026, credited to the Department. And since
  1 November 2026 (read that day) its 6 no-riding zones (Fort McHenry, Rash
  Field Park, and round Oriole Park at Camden Yards and M&T Bank Stadium), 40
  no-parking zones (13 garages, the campuses of Johns Hopkins and Loyola, the
  two stadiums, the waterfront) and the Inner Harbor promenade, slowed to
  8 mph in 22 parts, the shapes of the Department's policies on
  [Populus's public policy map](https://app.populus.ai/baltimore/public/policies),
  which its
  [Dockless Vehicles](https://www.baltimorecity.gov/transportation/our-work/bike-baltimore/dockless-vehicles)
  page (updated 20 May 2026) links as the "Baltimore City Policy API"; its
  permit rules define the zones "as defined in the Department's MDS Policy
  API". Not drawn: Populus's 60 corrals, those of the City's own map, the
  stadiums' preferred parking (no City text says riders are sent there), the
  non-deployment zones (operator drop-offs alone), deployment districts, caps,
  fees and its 5-day limit. The legend links the page.
- **Basel** (read 30 October 2026): the Kanton Basel-Stadt's 33
  no-parking zones (`Parkverbotszone`), where a shared vehicle's rental may
  not end, and 21 zones it may not be ridden through (`Sperrzone`), from the
  Amt für Mobilität's open data
  ([dataset 100332](https://data.bs.ch/explore/dataset/100332/), CC BY 4.0,
  "Geodaten Kanton Basel-Stadt"; its "+ OpenStreetMap" is the canton's
  permission for OpenStreetMap to take its CC BY data in), its GeoJSON export,
  last changed 29 January 2025. The legend links the canton's
  [Shared Mobility page](https://www.bs.ch/bvd/mobilitaet/shared-mobility),
  whose map shows the same zones, and whose usage rules of 1 September 2025
  have the providers build them into their apps within a week. The providers
  may set more zones of their own, which these are not. The zones' names,
  codes such as `PV_Bahnhof_Sued`, are left out.
- **Bergen** (read 23 December 2026): Bergen kommune's 185 parking places, 153
  no-parking zones, 76 slow zones and 375 no-riding zones, the layers its
  [e-scooter map](https://www.bergenskart.no/portal/apps/sites/#/bergenskart/app/64eef270a9834ac089dca4d4b217208e)
  draws from `Elsparkesykkel_i_Bergen__kart_/MapServer` on
  `kart.bergen.kommune.no/arcgis/rest/services/Bymiljoetaten/`
  ("Parkeringsplass for elsparkesykkel", "Parkering forbudt", "Saktesone",
  "Sone med kjøreforbud"), found by their names. The four services it drew
  from before, one a layer, ask for a token since November 2026. Their query
  answers no shapes, so they are read with identify, as the map reads a zone
  clicked. The legend links the city's
  [rules](https://www.bergen.kommune.no/innbyggerhjelpen/vann-vei-og-trafikk/vei-transport-og-parkering/sykkel/elsparkesykler-i-bergen):
  in the inner city centre a scooter is left only on a marked place, and a
  ride cannot end in a no-parking zone. The regulation's three zones
  (`Reguleringssone`) are not drawn: they set how many scooters each operator
  may place, not where to ride or park. The parking places at Festplassen and
  Torgallmenningen nord, which lay within no-riding zones, are gone from the
  layer, and none lies within one any more (23 December 2026).
- **Berlin** (read 30 October 2026; the iOS app downloads them, and the
  website draws them since 30 October 2026): the Land Berlin's 2,529 no-parking zones for rental micromobility
  (2,594 parts), parks, playgrounds, cemeteries and places the districts
  report, which the operators keep free under their special-use permits since
  1 September 2022, and its 637 parking places, Jelbi points and stations and
  other marked areas, where riders should preferably leave them, each the
  circle of 10 m the Senate draws round it to find a scooter in it, from the
  Geoportal Berlin's WFS (`parkverbot_mikromob:parkverbot_mikromobilitaet`,
  `abstell_mikromob:ortung_mikromob`) as GeoJSON, of its open data
  ([Parkverbotszonen für Mietfahrzeuge der Mikromobilität](https://gdi.berlin.de/view/parkverbot_mikromob),
  DL-DE Zero 2.0, revised quarterly, last on 1 October 2026). The licence asks
  for no credit, so the legend names only the Land Berlin, in a line on a
  narrow phone, and links the Senate's [e-scooter page](https://www.berlin.de/sen/uvk/mobilitaet-und-verkehr/verkehrsplanung/elektromobilitaet/elektro-tretroller/):
  an e-scooter may not be ridden or parked in a park. The no-parking zones are
  simplified to within 2 m, which takes their 82,432 points to 58,256. Each
  parking place takes its name from the layer: a Jelbi point's or station's
  ("Jelbi U Breitenbachplatz") or a street's, but 210 of the 220 marked areas
  have only the placeholder "VRAO", which names none of them (`unnamed`).
- **Boise** (read 29 October 2026): the City of Boise's 43 parking corrals,
  44 no-parking zones, 9 slow zones and 71 no-riding zones, from the
  `Boise_Micromobility` feature service its
  [micromobility map](https://boise.maps.arcgis.com/apps/instant/basic/index.html?appid=178b5eb1b16b48989624aa28ae6a4506)
  draws (zones last edited 22 May 2026, corrals 10 June 2026). The legend
  links the City's
  [rules](https://www.cityofboise.org/departments/finance/how-to-use-e-scooters-and-e-bikes/):
  obey the geofenced no-ride and slow zones its map shows, and end a trip
  downtown or on Boise State's campus at a mandatory parking pin. The corrals
  are points, drawn as discs 5 m round them; the 23 marked not installed are
  left out. The layer names none, and only types them: each is named for its
  type ("Sidewalk corral"), and the one without, Boise State's on its campus
  (object 63, rechecked 30 October 2026), just "Corral". Left out too: the two mandatory parking zones (Downtown and BSU),
  which ScootRadar has no kind for, the pins being Lime's; and the no-operation
  layer's ring of 5,259 km² round the whole service area, over Meridian, Eagle
  and Nampa, which marks where Lime's service area ends, as Lime's own zones
  do, and which is no rule of the City's there. Lime's own region data has a
  "Grove Center LSZ" over the Grove Plaza: it is the City's slow zone there, the
  same 37 points. Of Lime's 1,405 scooters in Boise at 03:25 MDT on 29 October,
  13 stood in a no-riding zone and 147 in a slow zone. Garden City, whose
  scooters are of Lime's Boise market, publishes its slow zones only as Lime's
  maps in PDF (28 October 2025, on its
  [Greenbelt page](https://gardencityidaho.org/e-vehicles-on-the-greenbelt/)),
  with no shapes to draw.
- **Bordeaux** (read 23 December 2026): Bordeaux Métropole's 557 places for
  shared bikes and e-scooters (`typologie` VT, bikes and e-scooters, and VTS,
  bikes, e-scooters and mopeds), each named for its commune (`nom_commune`),
  from its open data
  [Emplacement freefloating Bordeaux Métropole](https://opendata.bordeaux-metropole.fr/explore/dataset/st_freefloating_s/),
  under the Licence Ouverte, its GeoJSON export, refreshed daily (places
  entered from 25 September 2025). Its 40 places
  for bikes or mopeds alone (V, VS and S) are not drawn. The places are those
  marked on the ground, half of them under 10 m². The legend credits
  "Bordeaux Métropole, Licence Ouverte" and links the Métropole's
  [free-floating page](https://sedeplacer.bordeaux-metropole.fr/a-velo/loffre-free-floating-bordeaux-metropole):
  from 1 November 2025 to 1 November 2029, Pony and Dott rent e-scooters in 24
  of its communes, where one is parked in a place set for it, shown in the
  app and marked on the ground. Those communes are not drawn as a zone where a
  scooter is left only in one, the layer holding the places alone. One place
  is in Talence, which the service leaves out.
- **Boulder** (read 29 October 2026): Lime's 42 no-parking zones, 8 slow
  zones and 51 no-riding zones, credited to Lime, from the public
  [zone file](https://assets.lime.bike/zones_attributes/Boulder_1150_exclude_new_type.json)
  its rider app draws them from (version 1150, last changed 18 October 2026),
  drawn with the user's leave of 29 October 2026, as GCOO's file was: the City
  of Boulder's own layer of them, `trans/LimeScooterLocations` on
  gis.bouldercolorado.gov, answers scripts only with a Cloudflare challenge.
  Each zone is an encoded polyline, to within about a metre; Lime's names are
  kept without their codes ("[Boulder][NOZ - Policy][CU Williams Village]" is
  CU Williams Village). The legend links the City's
  [rules](https://bouldercolorado.gov/services/shared-e-scooters-and-e-bikes):
  Lime's scooters, standing and seated (LimeGliders) alike, are geofenced, their
  speed limited in places and stopped in no-go zones, and a ride in the
  Mandatory Parking Zone, most of central Boulder, ends at a Lime parking
  corral. Left out: Lime's five mandatory parking zones, that one among them,
  the corrals not being in the file, so that nothing would show where to park;
  the service area; and two no-operation zones of 88 and 90 km² east and west of the city,
  where Lime's service area ends, as Boise's. The slow zones' speeds are not
  shown: two of the eight give one speed in the zone and another in the
  banner the app shows (10 mph against 5 mph, and against 13 km/h).
- **Braunschweig** (read 23 December 2026, the same zones): the Stadt Braunschweig's 29
  parking places for e-scooters in force
  ([Abstellflächen für E-Scooter](https://opendata.braunschweig.de/dataset/abstellfl%C3%A4chen-f%C3%BCr-e-scooter),
  published 2 March 2026), its 54 no-parking zones and the old town within the
  Oker, the Okerumflut, where since 26 October 2022 a hired scooter is parked
  only on one of the marked places (`PVZ - Geschäftsgebiet - A1`,
  "Stationsbasiertes System innerhalb der Okerumflut", drawn as racks or
  marked places only, only on the website; its holes, the pedestrian zone
  among them, are left open),
  from [E-Tretroller | Parkverbotszonen](https://opendata.braunschweig.de/dataset/e-tretroller-parkverbotszonen)
  (files of 25 November 2025), both CC BY 4.0 and credited "Stadt Braunschweig,
  CC BY 4.0". Each is a zip of GeoJSON files, one zone a file. The places set
  until a day, as An der Martinikirche until 28 October 2026, are not drawn,
  and the abbreviations the names begin with (AZ, PVZ) are left off. The
  portal's [terms](https://opendata.braunschweig.de/page/nutzungsbedingungen-kontakt-lizenzen)
  ask a service that uses its data to tell the editors where it is found. The
  legend links the city's
  [press release of 26 October 2022](https://www.braunschweig.de/politik_verwaltung/ob/textarchiv/textarchiv-2022/790_E_Scooter_stationsbasiertes-System_2610.pdf).
- **Budapest** (read 23 December 2026): Budapest Közút's 1,172 active
  micromobility points (Mobi-pontok, `lcm` 1, all marked finished), each drawn
  as a disc of 5 m and named by its place (`php`, "Baross tér 4."), and its 9
  micromobility zones, named by their kind (`nhv`, a coded value: 2 inner
  city, 6 transition and 1 outer centre zones), where a shared scooter is
  placed only at a point (racks or marked places only, drawn only on the
  website), layers 0 and 1 of `mobi_gdb` ("Mikromobilitási pontok és
  zónák", updated 31 August 2026) on Budapest Közút's ArcGIS, which the
  [live map](https://budapestkozut.maps.arcgis.com/apps/instant/media/index.html?appid=cafaa886160944518721301aa847a6e1)
  on BKK's Mobi-pont page draws. The legend links the Fővárosi Közgyűlés's
  [decree 3/2013 (III. 8.)](https://njt.jog.gov.hu/jogszabaly/2013-3-SP-5Y4191)
  on the use of the capital's public spaces, whose § 33/G, as in force from
  1 September 2026, sets the rule in all three zones its annex 7 maps, the
  outer centre zone too, and lets a device float freely elsewhere; the points
  outside the zones are drawn as well. The decree governs the capital's own
  public spaces; the districts' streets are not told apart. The layers state no
  licence, and BKK's
  [legal notice](https://bkk.hu/jogi-tudnivalok/jogi-nyilatkozat/) allows
  only non-commercial personal use without its written consent; drawn under
  the rule of 10 November 2026, credited "Budapest Közút".
- **City of London** (read 23 December 2026): the City of London
  Corporation's 45 parking places for hire scooters and bikes, each set by a
  traffic management order (2022/21, 2024/1, 2025/13 and 2025/17) and named
  for its street, from the layer "Scooters and Cycle Hire Parking Places" of
  its `INSPIRE/MapServer` on mapping.cityoflondon.gov.uk, revised on 28 April
  2025. They are its open data,
  [Parking Places (Scooters/Cycle Hire)](https://www.data.gov.uk/dataset/fe236d1a-e071-40cc-91d4-ba93e0c7ec07/parking-places-scooters-cycle-hire),
  under the Open Government Licence v3.0 (contains public sector information
  licensed under the Open Government Licence v3.0), and the legend links that
  record: no City page describing the places was found. Its Santander Cycles
  docking stations are left out.
- **Cleveland** (read 31 October 2026): the City of Cleveland's 95 shared
  mobility hubs, 71 in Cleveland and 24 in Cleveland Heights, South Euclid,
  East Cleveland and University Heights, points each drawn as a disc of 5 m,
  from its open data
  [Cleveland and Cuyahoga County Shared Mobility Hubs](https://data.clevelandohio.gov/datasets/17a75fd5ac72444dad36b23cf6bfb774_0/about)
  (last edited 5 September 2025), under the ODbL, which the portal's terms
  set for all its data. The layer names them only by code (`Reference`, such
  as "SE1"), so each is "Shared mobility hub". The legend credits "City of
  Cleveland, ODbL" and links the City's
  [Shared Mobility page](https://www.clevelandohio.gov/shared-mobility): over
  70 hubs installed in 2025, blue bike racks with a sign, where a scooter is
  best parked. Under its rules of 5 July 2024 (City Record), a shared device in
  Downtown, Ohio City and University Circle is parked at a hub, physical or
  geofenced; that zone is not published, so it is not drawn, nor are the
  geofenced hubs, which the layer does not hold.
- **Columbus** (read 23 December 2026): the City of Columbus's 52 active
  scooter corrals, 47 marked and 5 virtual, installed since April 2023, each
  a disc 5 m round its point, from the layer "Scooter Corrals" of
  `Schemas/PublicService/MapServer` on maps2.columbus.gov, which the Division
  of Parking Services'
  [Mobility and Parking Map](https://experience.arcgis.com/experience/648adcf8a293489b9ec3f5017e7c9d2b)
  draws. The City's open data listed an older copy under CC0 (layer 49, gone);
  this one states no licence, and is drawn under the rule of 28 October 2026,
  credited "City of Columbus". columbus.gov answers scripts 403, so the legend
  links the map.
- **Dallas** (read 1 November 2026; the iOS app downloads them): the City of
  Dallas's 1,471 scooter no-riding zones (2,831 parts, 74,000 points), 445 of
  them its parks, plazas, trails and Fair Park and the rest roads, most of
  them of 35 mph and more, buffered, its 5 no-parking areas (Bishop Arts,
  McKinney Avenue, Lower Greenville, Trinity Groves, Victory Park), its slow
  zones in Deep Ellum and on the Ronald Kirk Pedestrian Bridge, at 10 mph from
  5:00 to 21:00 every day, whenever a scooter is ridden, and its 10 on-street
  scooter and bicycle corrals in Deep Ellum and downtown (`Status` Existing),
  each a disc 5 m round its point, from the feature services
  `Dockless_No_Ride_Zones`, `Dockless_No_Park_Zones`, `Dockless_Slow_Ride_Zones`
  and `Dockless_Designated_Scooter_Parking_Spots` (last edited 2023; the
  application last changed May 2025) of the City's
  [Dallas Shared Dockless Vehicle Program Application](https://dallasgis.maps.arcgis.com/apps/webappviewer/index.html?id=19ba664de1f741c4876dec2fd56b3477),
  which its
  [Dockless Vehicle Program](https://dallascityhall.com/departments/transportation/Pages/dockless-vehicle-program.aspx)
  page links: "Dockless Vehicles may not be ridden on or in: sidewalks,
  trails, parks, plazas, on roads with a speed limit of 35 MPH or higher, and
  in other designated No-Ride Zones … To see where Slow-and No-Ride Zones are
  located, check out the interactive map". The program rules posted on
  17 April 2026 say the same (sections F and G), and Populus's copy of the
  no-riding zones holds 1,473 shapes. Not drawn: the slow zones in force only
  on some days (Bishop Arts Tuesday to Sunday from noon, the Farmers Market on
  weekends, Victory Park Friday to Sunday) and the West End's, which the rules
  don't name; the sidewalk corral sites, a list of the operators' requests;
  and the central deployment zone. Rides start only from 5:00 to 20:45, a
  night ban (`data/rental-curfews.json`), not a zone. The map states no
  licence, only that it is for information; the legend credits the City and
  links the page.
- **Denver** (read 10 November 2026): the City and County of Denver's 106
  corrals, its own (76 "City Corral", 29 "City Corral/MICROMOBILITY BOX" and
  one untyped; installed from 2020 to 2024 where a date is given), points each
  drawn as a disc of 5 m and named for their address, from layer 1,
  DOTIBikeCorrals, of the City's `BikeCorrals_gdb` feature service on ArcGIS
  Online ([Bike Corrals](https://www.arcgis.com/home/item.html?id=f507101d9e864753b484d868cc99a4d2),
  edited 6 March 2026); 103 of them are among the City's corrals in its list
  of all corrals of January 2025 (`All_Corrals_Jan_2025`). Its
  [Micromobility Program](https://denvergov.org/Government/Agencies-Departments-Offices/Agencies-Departments-Offices-Directory/Department-of-Transportation-and-Infrastructure/Programs-Services/Transit/Micromobility-Program)
  page: "The City of Denver has partnered with Veo to create designated
  parking corrals where riders can park bikes or scooters"; Veo has run the
  program alone since May 2026. Not drawn: the 286 corrals permitted to Lime
  and Bird from 2021 to 2025 (layer 0, PrivateBikeCorrals), which no field
  marks as still in place, of which only 183 are in the January 2025 list, and
  whose operators left in May 2026; and the mandatory parking zone downtown,
  where a scooter is parked only in a corral: its layers (MPZ Boundary,
  MPZ_Corrals) ask for a token, the one shape in the open, in the "MPZ Corral
  Planning" web map, is a sketch of March 2025, and the ordinance's first
  zone, at Union Station, is due by 31 December 2026. A few corrals stand in
  pairs a few metres apart, a corral and a micromobility box at one address.
  The layer states no terms; the legend credits the City and links the page.
- **Düsseldorf** (read 23 December 2026): the Landeshauptstadt Düsseldorf's
  391 sharing stations for e-scooters and bikes in use, 377 open (`status`
  aktiv) and 14 temporary (temporaer: four stand-ins, Ausweichstation, for
  stations closed by works, and others at the Messe, the university hospital
  and a sports centre), and the 50 no-parking zones round them, where a hired
  scooter is left only at a station and so drawn as such (racksOnly), about
  14.5 km², the centre's Gebiet A of 6.4 km² among them. They are the layers
  `verkehr:sharingstationen_area` and `verkehr:sharing_parkverbotszone` of
  Düsseldorf Maps' WFS (`maps.duesseldorf.de/services/verkehr`, made anew
  each day, its ids too), read in their grid, ETRS89 / UTM 32N; the stations named less "Sharingstation" and the zones less
  "Parkverbotszone". Left out: 7 stations closed (inaktiv) and one for bikes
  alone. The legend links the city's news of the
  [300th station](https://www.duesseldorf.de/aktuelles/news/detailansicht/newsdetail/300-sharingstation-eroeffnet-1)
  (13 July 2026): round the stations no-parking zones for hired e-scooters and
  bikes are set across the area, about 12 km², the first station opened in
  February 2022 and 600 are planned by 2030; the city's company CMD's
  [Sharingstation page](https://www.cmd.nrw/mobilitaetsangebote/sharingstation):
  outside the stations the operators prevent parking digitally. The record of
  the layers in NRW's geoportal releases the city's geodata for internal use
  only; drawn credited "Landeshauptstadt Düsseldorf", under the rule of
  10 November 2026.
- **Halmstad** (read 1 November 2026): Halmstads kommun's 23 "sparkeringar",
  the places it has laid out where it would rather e-scooters were parked
  (Stora torg, Norre port, Lilla torg, the city library, Resecentrum, the
  university and bus stops), and the 3 areas where a rented e-scooter cannot
  be returned (along the Nissan in the centre, in front of Halmstad Arena and
  at the skatepark), from the layers `tf:elsparkcykel_sparkering` and
  `tf:elsparkcykel_forbudsomr` of the kommune's GeoServer, which its
  [map](https://karta.halmstad.se/?m=ext&x=111646.98712731568&y=6283619.175326102&z=4.823529953950333&l=58,100,9eojsy,sh4kzk)
  draws and its
  [e-scooter page](https://www.halmstad.se/trafikochinfrastruktur/elsparkcyklar.7418.html)
  (updated 17 June 2026) embeds. They are read in the layers' own grid,
  SWEREF 99 13 30, since the service rounds degrees to four places, about
  6 m. One sparkering has no shape and is left out; the Centralstationen,
  which the page also lists as a place a ride cannot end, is not in the
  layer, nor drawn. The bike racks the page lets e-scooters use are not
  drawn, as Västerås's are not. No licence is stated; drawn credited
  "Halmstads kommun", under the rule of 28 October 2026. The legend links
  the kommune's page.
- **Hamburg** (read 30 October 2026; the iOS app downloads them, and the
  website draws them since 30 October 2026): the Freie und Hansestadt Hamburg's 3,043 no-parking zones for
  e-scooters (3,589 parts; one has no shape and is left out, and so are the
  island of Neuwerk's four, off Cuxhaven about 105 km away, which would
  stretch the city's area over all the land between: the WFS is asked only for those within a box
  round the mainland city), where a rental
  can't end, green spaces, schools and sports grounds among them, and its 145
  parking areas, 48 marked on the street and 97 digital ones at stops, each a
  disc 5 m round its point, from the city's WFS (`wfs_hh_escooter` on
  geodienste.hamburg.de) as GeoJSON, of its open data
  ([Abstellflächen und Parkverbotszonen E-Scooter Hamburg](https://metaver.de/trefferanzeige?docuuid=723941D2-768B-4ABB-B657-8C0004AE80DD),
  DL-DE BY 2.0; credit: Freie und Hansestadt Hamburg, Behörde für Verkehr und
  Mobilitätswende). The legend links the city's
  [e-scooter page](https://www.hamburg.de/verkehr/e-mobilitaet/e-scooter-411320):
  a rental can't end in the no-parking zones, shown red in the operators'
  apps, and where it can the city pairs them with marked parking areas. The
  no-parking zones are simplified to within 2 m, which takes their 184,000 or
  so points to 56,736 (Neuwerk's left out, rechecked 30 October 2026).
- **Helsingborg** (read 30 October 2026): central Helsingborg, about 3.9 km²
  from Tågaborg to Söder, where e-scooters park only in a bicycle rack or a
  marked place: the area of Helsingborgs kommun's local traffic rule
  1283 2022:502, in force since 1 September 2022, which lets them park on a
  pavement or cycle track only outside it. The area is one closed line of 33
  points in SWEREF 99 TM, which the rule's page in Transportstyrelsen's
  register,
  [STFS](https://rdt.transportstyrelsen.se/rdt/AF06_View.aspx?UseStfs=1&ForeskriftId=670e14f8-a3d8-447a-ae02-8021396b466a&of=1&ForeskriftIds=670e14f8-a3d8-447a-ae02-8021396b466a&map=1),
  gives its map as GeoJSON; the rule's PDF has it as a picture. Statutes, local
  traffic rules among them, have no copyright in Sweden (upphovsrättslagen
  9 §); drawn credited "Helsingborgs stad", under the rule of 28 October 2026.
  The legend links the rule's page. "Park only in racks or marked places" is a
  kind of the website's alone: neither app draws it yet.
- **Helsinki** (read 30 October 2026): Helsingin kaupunki's 312 e-scooter
  parking places (`tyyppi = 'Sähköpotkulauta'`), from its parking places
  layer `Pysakointipaikat_alue` in the city's open WFS, as GeoJSON
  ([Helsinki Region Infoshare](https://hri.fi/data/en_GB/dataset/helsingin-kantakaupungin-ja-asukaspysakointivyohykkeiden-pysakointipaikat),
  CC BY 4.0, updated daily). The legend links the city's
  [e-scooter page](https://www.hel.fi/fi/kaupunkiymparisto-ja-liikenne/pyoraily/sahkopotkulaudat):
  in the centre, Taka-Töölö, Pasila, Kallio and Kalasatama, and near metro
  and train stations, a rental scooter may be parked only in a marked place,
  painted on the ground and shown in the apps. Its no-parking and no-riding
  areas are published only as PDF maps, so they are not drawn.
- **Järvenpää** (read 30 October 2026): Järvenpään kaupunki's 81 no-riding
  areas (`Ajokielto`), 48 no-parking areas (`Pysäköintikielto`) and 10 areas
  of 10 km/h (`Nopeusrajoitus`), the lasting ones (`Tila = 'Pysyvä'`) of
  layer 26 of the City's public `Sähköpotkulautojen_rajoitusalueet` feature
  service (last edited 28 August 2026); no licence stated. The legend links
  the City's
  [map of the areas](https://experience.arcgis.com/experience/91cba3f79cec46c8a75b36f070ebbe11):
  its micromobility permit terms put them on the City's map service from the
  start of the 2026 season and have the operators enforce them in their apps,
  as the City's
  [answer to the statements on the draft terms](https://jarvenpaa.cloudnc.fi/download/noname/%7Bb2145052-c3b0-4393-8793-156c83927dd8%7D/74751)
  says. Left out: two temporary no-parking areas; 18 speed areas marked not
  yet in use and 4 marked only `rajoitus`; a no-riding sliver of a tenth of a
  square metre; the core centre's 15 km/h, which holds only on weekend and
  holiday nights (23:00–05:00); and the 37 parking places, which the City
  draws as lines.
- **Kassel** (read 11 November 2026): the Stadt Kassel's 1,967 bicycle racks
  where a hired e-scooter may be parked (`E_Scooter` "ja", 2,098 of the 2,128 of
  the layer "Fahrradbügel" of its geoportal's map service
  `Service_Daten/Verkehr_Mobilitaet`, which its map
  [Verkehr und Mobilität in Kassel](https://geoportal.kassel.de/portal/apps/webappviewer/index.html?id=5556ce07901f44c0b94fbfb2783a26fe)
  draws), points each drawn as a disc of 5 m, named by their address (`Ort`),
  or as a rack, Fahrradbügel, where they have none (1,211). The layer's query
  answers the racks' attributes but not their places, even as GeoJSON;
  identify answers both, at most 1,000 at a time, so the envelope round the
  city is asked for again in quarters. The legend links the city's
  [e-scooter page](https://www.kassel.de/buerger/verkehr_und_mobilitaet/mit-dem-e-scooter/miet-e-scooter.php):
  since 1 April 2026 a hired e-scooter outside the Innenstadtring may be
  parked only at a rack or a specially marked place, the places whose
  coordinates the city gives the operators, and within the ring only on its
  27 marked places along it. Those places and the marked ones elsewhere are
  not published, nor drawn. The layer marks the 131 racks within the ring
  "ja" as well, as round the Königsplatz, so those are left out, and the ring
  is drawn as an area where a scooter is parked only at a marked place
  (racksOnly, only on the website). The city publishes no shape of it: it is
  traced on OpenStreetMap (© OpenStreetMap contributors, ODbL) along the
  streets the page names, Steinweg, Frankfurter Straße, Fünffensterstraße,
  Ständeplatz, Scheidemannplatz, Rudolf-Schwander-Straße, Lutherstraße and
  Kurt-Schumacher-Straße, and across the Altmarkt between the last and the
  first, 75 corners kept in the catalog. The layer states no licence and the
  city's [legal notice](https://www.kassel.de/rechtliche-hinweise.php)
  requires its express consent to copy its content; drawn credited "Stadt
  Kassel, Innenstadtring © OpenStreetMap", under the rule of 10 November
  2026.
- **Kraków** (read 11 November 2026): the Zarząd Transportu Publicznego w
  Krakowie's (ZTP's) 342 mobility points (punkty mobilności), each drawn as a
  disc of 5 m and named (`nazwa`), from its layer
  `Punkty_mobilności_warstwa_publiczna` (edited 6 October 2026), and the area
  of the city where a shared scooter is left only at one, its operator moving
  any left outside (`Granice obszaru relokacji hulajnóg`, a GeoJSON item of
  27 June 2024; racks or marked places only, drawn only on the website), both
  on the ZTP's map
  [Punkty Mobilności w Krakowie](https://gmk-2.maps.arcgis.com/apps/instant/basic/index.html?appid=aafbfe9173d14665ad25169767525560),
  which its page
  [Hulajnogi elektryczne](https://ztp.krakow.pl/miasto-15-minutowe/hulajnogi-elektryczne)
  embeds: "tylko tam, w tym obszarze miasta, można zgodnie z prawem
  pozostawiać pojazd po zakończeniu podróży". All 342 points lie within the
  area. The legend links the page. The layers state no licence, and the city
  GIS portal's rules allow only personal, non-commercial use; drawn under the
  rule of 10 November 2026, credited "ZTP Kraków".
- **Lambeth** (read 31 October 2026): Lambeth Council's 342 shared parking
  bays for rental e-scooters and e-bikes and Transport for London's 4 in the
  borough, points each drawn as a disc of 5 m and named for their street, and
  the London Borough of Lambeth's outline, where a rental scooter is left only
  in a bay (racks or marked places only, drawn only on the website), from the
  council's map
  [Lambeth Shared E-scooter and E-bike Parking Bays](https://www.google.com/maps/d/viewer?mid=1FbWV3uJ-tR_bJSPB-JhQzy7gUKmwISw),
  a Google My Maps map linked from its
  [Dockless Cycle Hire](https://www.lambeth.gov.uk/shared-mobility-lambeth/dockless-cycle-hire)
  page, read as KML: "Lambeth uses a bay-only parking system". The legend links
  that page. The map states no licence; the council's
  [terms](https://www.lambeth.gov.uk/about-council/using-website/terms-conditions-disclaimer)
  put its website under its copyright and the Open Government Licence. The
  outline's 3,996 points are 855 within half a metre. The other boroughs in
  London's rental trial publish no bays as data (docs/coverage-gaps.md).
- **Le Chesnay-Rocquencourt** (read 11 November 2026): the town's 40 places
  for its Dott e-scooters and e-bikes, points each drawn as a disc of 5 m and
  named by their address, from its map
  [Emplacement des trottinettes DOTT](https://www.lechesnay-rocquencourt.fr/676/cartographie/emplacement-des-trottinettes-dott.htm),
  drawn on the town's site by Artifica's map widget (ICE). The script reads
  the widget's key from the page's own settings each time, never keeping it,
  and asks the widget's API for the markers of its folder (format
  `artifica`). Two places share a point on the avenue Dutartre, by Parly 2;
  both are drawn. The legend links the town's
  [Mobilité électrique](https://www.lechesnay-rocquencourt.fr/220/cadre-de-vie/se-deplacer/velos-et-trottinettes/mobilite-electrique.htm)
  page: a ride ends with the scooter parked "sur une place de stationnement
  réservée à cet effet". Its five 10 km/h zones are described only in words,
  and not drawn. Its
  [legal notice](https://www.lechesnay-rocquencourt.fr/20/mentions-legales.htm)
  forbids reproducing the site without the town's permission and asks any
  reuse to carry "© 2025 Mairie du Chesnay-Rocquencourt - Tous droits
  réservés"; drawn under the rule of 10 November 2026, credited "Mairie du
  Chesnay-Rocquencourt".
- **Leeds** (read 10 November 2026): Leeds City Council's 82 live LNER Beryl
  bays, points each drawn as a disc of 5 m and named as the council names
  them, and the scheme's operating area, 34 km², where a scooter is left only
  in a bay (racks or marked places only, drawn only on the website), from the
  layers `Leeds_City_Bikes_Sites` (status "Live"; edited 6 October 2026) and
  `LCB_Operational_Area` (edited 18 November 2025) of the council's
  [Leeds City Bikes](https://www.arcgis.com/home/item.html?id=9825931b5cee474e8fe0a6cbf72db2b0)
  map on ArcGIS Online. Its
  [LNER Beryl Bikes](https://www.leeds.gov.uk/parking-roads-and-travel/connecting-leeds-and-transforming-travel/cycling/lner-beryl-bikes)
  page, which links no map: "Park – In an LNER Beryl Bay", and "if a bike or
  e-scooter is not returned to a bay the rider will face extra charges". Not
  drawn: the 25 sites not live (drawings complete, ready for install, install
  planned, in planning, suspended), and the map's buffers of 400 m and 100 m
  round the docks, which are for planning. Beryl's own feed has 90 bays live:
  71 of the council's 82 lie within 40 m of one, a few of the same name 60 to
  126 m apart, and Hunslet Library 1.1 km from any. The operating area is
  Beryl's "Leeds Phase 1.1" (34.6 km²) to within 2%. The map states no terms;
  the legend credits the council and links the page.
- **Lisboa** (read 11 November 2026; its shared scooters end in January
  2027): the Câmara Municipal de Lisboa's 1,856 places where a shared scooter
  may be parked, 431 hotspots for micromobility alone
  (`ESTACIONAMENTO_ESTADO` "Dedicado Micromobilidade", all but one virtual)
  and 397 hotspots and 1,028 bike racks shared with it ("Partilhado com
  Micromobilidade"), points each drawn as a disc of 5 m and named by their
  address (`MORADA`), from its layer "Estacionamento para Velocípedes"
  (`Ciclovias/FeatureServer` layer 1, edited 6 November 2026); and its 347
  zones where a shared scooter is neither ridden nor parked (`ZONA_RESTRICAO`
  "Preta": main roads, bus lanes, gardens, squares, interchanges and
  viewpoints), 502 drawn as each part is one, from "Zonas de Restrições à
  Micromobilidade" (`MOB_Micromobilidade/FeatureServer` layer 0, edited
  30 October 2026), both on the Câmara's
  [geodados](https://geodados-cml.hub.arcgis.com/datasets/CML::mob-micromobilidade/explore)
  and listed on Lisboa Aberta. Left out: the 366 racks where shared vehicles
  are banned ("Interdito Micromobilidade") and the temporary zone at Santa
  Apolónia station during the drainage plan's works ("Temporário - Obras
  PGDL"). Parking at a hotspot has been compulsory since the Câmara's
  agreement with the operators of January 2023, and the zones of 2025 are
  kept by geofence
  ([ECO, 26 June 2025](https://eco.sapo.pt/2025/06/26/lisboa-cria-novas-zonas-proibidas-a-trotinetas-e-torna-utilizacao-gratuita-para-alfacinhas-com-passe-navegante/)),
  which the legend links, as lisboa.pt answers scripts 403. The council voted
  on 21 October 2026 to end shared scooters, with 60 days to remove them
  (docs/coverage-gaps.md); the city's zones go when they do. The zones' layer
  states "Reservam-se todos os direitos", the racks' layer CC0 and Lisboa
  Aberta CC BY; drawn under the rule of 10 November 2026, credited "Câmara
  Municipal de Lisboa".
- **Long Beach** (read 1 November 2026): the City of Long Beach's 21
  no-parking areas, where a parked scooter costs its operator $0.50, 25
  no-riding zones (the Port, the airport, the campuses of CSULB and LBCC,
  Shoreline Village, the Transit Mall, the Aquarium's entrance and others),
  10 slow zones (5 mph by the Aquarium and the beach path, 6–8 mph in Bluff
  Park) and the beach path, where a ride ends only in a designated corral
  (drawn only on the website), the shapes of the City's policies on
  [Populus's public policy map](https://maps.populus.ai/long_beach/policies),
  which section 3.8 of its
  [program rules](https://longbeach.gov/globalassets/go-active-lb/media-library/documents/programs/micro-mobility-program-e-scooterse-bikes/2026-august-shared-micromobility-program)
  (August 2026) names as where its current geofenced areas are. The map's
  page reads them with a key built into its script, which
  `scripts/update-city-zones.mjs` reads from the script each time and never
  keeps. Not drawn: its parking drop zones ("All Parking Corrals"), which the
  City gives the operators alone, its corrals' capacity and fleet caps, and
  its 48-hour parking limit. A zone the City numbers but does not name is
  named after the city. The map states no terms; the legend credits the City
  and links the rules.
- **Milwaukee** (read 1 November 2026): the City of Milwaukee's no-riding
  zones (51 parts: the Riverwalk, Marquette's and UW-Milwaukee's campuses,
  downtown parking structures, the restricted lakefront), its no-parking zones
  (61 parts: trails, bridges, the Riverwalk; simplified to within 2 m), its
  slow zones at 10 mph (6) and at 5 mph on sidewalks (27), and the 4 areas
  (the Third Ward, the two campuses, South Shore Park) where a ride ends only
  at a corral or a virtual parking pin (drawn only on the website), the shapes
  of the City's policies on
  [Populus's public policy map](https://app.populus.ai/milwaukee/public/policies),
  beside the Populus Open Data Portal its
  [Dockless Scooter Program](https://city.milwaukee.gov/dpw/Infrastructure/Programs/Dockless-Scooter-Program)
  page links. Its permit terms (9.6 and 9.7) have the operators geofence the
  no-riding, slow and no-parking zones and the corral areas the Commissioner of
  Public Works sets; its page: no riding on sidewalks or the Riverwalk. Not
  drawn: the Halloween zones on Brady Street (30 October to 1 November 2026),
  fleet caps, distribution and fees. The City's site answers scripts 403; the
  map states no terms.
- **Minneapolis** (read 30 October 2026): the City of Minneapolis's 206
  zones where a ride may not end (bridges, construction), 8 speed-capped zones
  (8 or 10 mph: the Stone Arch Bridge, the Loring Greenway, the University of
  Minnesota's plazas) and 21 no-riding areas in 23 parts (plazas, parking
  ramps, golf clubs, the university's malls), from layers 2, 1 and 3 of the
  City's public `SBSP_Operations_and_Geofence_Data` feature service (last
  edited 23 October 2026), which states no licence and no City page links.
  The legend links the City's
  [parking rules](https://www.minneapolismn.gov/getting-around/scooters/scooter-rules/scooter-parking-rules/):
  a scooter is locked to a public bike rack, a parking meter hitch or most
  street signs, not a bus stop sign, out of the sidewalk's 4-foot clear zone.
  Left out: the 63 mobility hubs, points where scooters are one service among
  bikes and transit rather than places a ride must end; the University of
  Minnesota's campus; and the equity distribution areas.
- **Mülheim an der Ruhr** (read 11 November 2026): the Stadt Mülheim an der
  Ruhr's 76 e-scooter stations, points each drawn as a disc of 5 m and named
  by their street, from its geoportal page
  [E-Roller-Stationen](https://geo.muelheim-ruhr.de/e-roller-stationen), whose
  OpenLayers map carries them in the page's Drupal settings; its GeoServer's
  layer (`webteam:e_roller_stationen`) answers no WFS and no GetFeatureInfo.
  Each station's id is the number of its own page. The legend links the
  Straßenverkehrsbehörde's
  [e-scooter page](https://cms.muelheim-ruhr.de/rathaus/aemter-und-einrichtungen/ordnungsamt/strassenverkehrsbehoerde/sondernutzung-oeffentlicher/e)
  (as of 9 September 2025): in the city centre, the district centres and some
  other areas an e-scooter may be hired and returned only at the special
  stations. Those areas are not published as shapes, nor drawn. The city's
  [terms of use](https://cms.muelheim-ruhr.de/nutzungsbedingungen) allow its
  online services "ausschließlich für den persönlichen Bedarf"; drawn
  credited "Stadt Mülheim an der Ruhr", under the rule of 10 November 2026.
- **München** (read 23 December 2026): the Landeshauptstadt München's 439
  parking areas for shared e-scooters, 791 no-parking zones, where a rental
  can't end, and 55 no-riding zones (63 parts), the Mobilitätsreferat's
  layers for e-scooter sharing (`ruhver_mim_abstellfl_ts`,
  `ruhver_mim_abstellverbot_ts`, `ruhver_mim_fahrverbot_ts`) in the city's
  open WFS, as GeoJSON, of its open data
  ([no-parking zones](https://opendata.muenchen.de/dataset/opendata_ruhver_mim_abstellverbot_poly),
  DL-DE BY 2.0). The legend links the city's
  [e-scooter sharing page](https://muenchenunterwegs.de/angebote/elektrotretroller-sharing):
  since 5 August 2022 a rental in the old town ends only in a marked parking
  area, and its geoportal shows the parking areas and zones.
  The no-parking zones, drawn to the centimetre, are simplified to within 2 m
  rather than half a metre, which leaves out some two fifths of their points.
  Left out: the parking areas suspended by building works and those standing
  in for them, each until a set day, and the no-parking zones of building
  sites and events, also until a set day.
- **Münster** (read 23 December 2026): the Stadt Münster's 432 parking zones
  for e-scooters and 713 no-parking zones round them, where a rental can't
  end, from its WFS (`ms:parkzonen_emobility`, `ms:sperrzonen_emobility`) as
  GeoJSON, of its open data
  ([Abstellflächen und Parkverbotszonen E-Scooter Münster](https://opendata.stadt-muenster.de/dataset/abstellfl%C3%A4chen-und-parkverbotszonen-e-scooter-m%C3%BCnster),
  DL-DE BY 2.0). The legend links the
  Ordnungsamt's [e-scooter page](https://www.stadt-muenster.de/ordnungsamt/elektro-tretroller):
  since 24 April 2023 the public areas round the parking zones, first in the
  city centre and on Weseler Straße, are no-parking zones. The features have
  no ids, so each zone's is a hash of its shape. Left out: three no-parking
  slivers of under a square metre, which simplify to nothing.
- **Nagoya** (read 23 December 2026, the same lines as in October): the pavements where an e-scooter in its
  6 km/h mode may ride, 1,801 lines, about 1,508 km: rule 81 (普通自転車歩道通行可)
  of the Aichi police's traffic rules, from the open data
  [「交通規制情報」](https://www.jartic.or.jp/service/opendata/) of the Japan Road
  Traffic Information Center (JARTIC), the file of 1 December 2026
  (`typeD_aichi.zip`, one CSV of the whole prefecture in its spec 拡張版標準フォーマット
  k_2.1; an older file goes when the next one comes, so its address in
  `data/city-zones.json` is to be moved on), the rules as of October 2026. Credit: 出典：「交通規制情報」（https://www.jartic.or.jp/service/opendata/）（公益財団法人日本道路交通情報センター）を加工して作成.
  Where the sign 325の3 「普通自転車等及び歩行者等専用」 lets bicycles on the
  pavement, a scooter whose speed lamp flashes and which cannot then go over
  6 km/h may ride there too, on the half nearer the road or the part marked for
  bicycles, slowly, stopping rather than get in a pedestrian's way
  ([道路交通法](https://laws.e-gov.go.jp/law/335AC0000000105) 第17条の2 第1項 and
  第2項; the mode, [施行規則](https://laws.e-gov.go.jp/law/335M50000002060)
  第5条の6の2); elsewhere it rides on the road. The legend links the National
  Police Agency's
  [rules](https://www.npa.go.jp/bureau/traffic/anzen/tokuteikogata.html), its
  hover text saying so and giving the credit. Of the prefecture's 17,572 rule-81
  records, the sections whose point halfway along lies within Nagoya's outline
  on [OpenStreetMap](https://www.openstreetmap.org/relation/4576938) are kept,
  1,804, three of them twice, kept once; 11 sections of a single point in the
  prefecture are left out. Each is simplified to within a metre, 32,028 points
  to 13,587 (773 kB, 103 kB gzipped, loaded only once a view reaches Nagoya).
  The file is converted from the police's older format: its record keys change
  each month, so a line's id is the old key within it and a hash of its points,
  and every one of its rule-81 records is for bicycles at all hours, sparing no
  vehicle, so the update stops on one that is not. What the data cannot show: a
  「特例特定原付を除く」 plate under the sign, which keeps scooters off that
  pavement; which side of the street a line is for, one side (片側, code 2) or
  both (両側, 3), each drawn once along the line given; and whether it is
  complete, which JARTIC does not warrant. The signs on the street take
  precedence, as the legend's hover text says. Only the website draws them.
- **Namur** (read 30 October 2026): the Ville de Namur's zones for its shared
  scooters and e-bikes, Bolt's alone since December 2023: 63 parking places
  signed on the street (PRLP physiques, points, each drawn as a disc of 5 m)
  and 82 virtual ones the operator's app shows (PRLP virtuels), the city
  centre and nine other areas where one may be parked only in such a place
  ("No Parking sauf en PRLP", drawn as "Park only in racks or marked places",
  on the website alone), 42 no-parking zones and 3 no-go zones, where riding
  stops and a ride can't end, from the Ville's open data
  ([Namur - Mobilité - Le libre-partage à Namur](https://data.namur.be/explore/dataset/mozonesbolt/),
  `mozonesbolt`, CC BY 4.0, last changed 16 May 2024) as GeoJSON. Its
  operations area is not drawn, nor zones set for a festival or an event,
  which the data doesn't hold. The legend links the Ville's
  [scooter page](https://www.namur.be/fr/ma-ville/mobilite/mobilite/deplacement/trottinette)
  and its leaflet of October 2026 gives the same rule: in the centre a scooter
  is parked only in a reserved place or a virtual one shown in the app. The
  features have no ids, so each zone's is a hash of its shape; a signed
  place is named by its number and street ("3. Rue d'Arquet - P Malin"), the
  others after the city.
- **Nashville** (read 1 November 2026): Metro Nashville's 131 corrals
  downtown for scooters, or bikes and scooters, on the street or in the
  sidewalk's furnishing zone, points each drawn as a disc of 5 m, read from
  the [Downtown Corral Installations Map](https://www.nashville.gov/sites/default/files/2025-03/NDOT_DowntownCorralInstallations_03172025.pdf)
  (17 March 2025, Metro GIS) its
  [Shared Bike and Scooter Program](https://www.nashville.gov/departments/transportation/transportation-licensing/shared-bike-and-scooter-program)
  page links: a PDF exported from ArcGIS Pro whose page holds the map's frame
  in Web Mercator and its corners' latitude and longitude, so each corral's
  symbol, in the layer "Corral Location", is read at its centre to within
  about a metre (checked against the Ryman's block and Broadway on its own
  basemap); the 7 for bikes alone are not drawn. And its 489 no-riding zones,
  485 of them its parks, cemeteries and community grounds, 134 places
  (simplified to within 2 m: at half a metre they would be 21,000 points),
  and 4 downtown and in Midtown (Vanderbilt
  University and its Medical Center, the Music City Center, the Ryman and
  Fifth Third Bank Plaza), and its 2 slow zones (8 mph on Lower Broadway and
  Second Avenue), the shapes of Metro's policies on
  [Populus's public policy map](https://app.populus.ai/nashville/public/policies),
  beside the Interactive Nashville Shared Mobility Tracker the page links, read
  as Long Beach's are. Its no-parking zones are those same areas, so are not
  drawn twice, nor are its fleet caps or its rule for e-bikes; its curfew,
  midnight to 5:00, is a night ban (`data/rental-curfews.json`). Neither the
  PDF nor the map states terms; the legend credits Metro Nashville and links
  the page.
- **New York** (read 23 December 2026): NYC DOT's 573 parking corrals for
  shared e-scooters in the East Bronx (307) and Eastern Queens (266), on the
  sidewalk or the roadbed, its open data
  [Shared E-Scooter Parking Corrals](https://data.cityofnewyork.us/Transportation/Shared-E-Scooter-Parking-Corrals/hjz2-y62k)
  (updated every six months), read as GeoJSON and named by their streets. The
  City's open data has no licence: Local Law 11 of 2012 has it published
  without a licence or any restriction on its use, and the City may ask that
  its source be named, so the legend credits the DOT. The features have no
  ids, so each corral's is a hash of its shape. The legend links the
  program's [FAQ](https://nycdotscootershare.info/faq): a shared e-scooter is
  parked upright in the sidewalk's furniture zone, or, in a mandatory corral
  zone, inside a corral to end the trip. Left out: the mandatory corral zones,
  which ScootRadar has no kind for and the open data does not hold.
- **Norfolk** (read 31 October 2026): the City of Norfolk's 23 micromobility
  corrals downtown, each named for its place, from the layer "Existing"
  (last edited 17 March 2026) of the City's
  [Norfolk's Bike Network & Facilities Map](https://www.arcgis.com/home/item.html?id=1f7431fded254a419d1cbf0c25ce3c60)
  on its ArcGIS Online site. Its proposed corrals, a layer of their own, are
  not drawn. Neither the layer nor the City's site or open data states a
  licence. The legend links the City's
  [Micro-Mobility Program](https://www.norfolk.gov/5527/Micro-Mobility-Program)
  page: end a ride in a designated parking corral or at a bike rack, or if none
  is free on the sidewalk close to the curb.
- **Norrköping** (read 23 December 2026): Norrköpings kommun's 57 parking
  places for e-scooters, 30 areas where a scooter may not be returned
  (`NoParking (Återlämning förbjuden)`), 15 slow zones (`Slow
  (hastighetsbegränsning max 6 km/h)`) and 11 `NoGo` areas, where riding and
  parking are both forbidden, drawn as no-riding zones: the themes "P-plats
  elsparkcyklar" and "Elsparkcyklar, begränsningar" of the municipality's
  [map](https://kartor.norrkoping.se/spatialmap), from its WMS
  (`kartor.norrkoping.se/wms?SERVICENAME=kartor`, layers
  `tk_p_elsparkcykel_p_elsparkscykel_i0`,
  `dou_markuppl_elspark_begr_markuppl_elspark_begr_aterlamning_i1` and
  `…_hastighet_i0`, renamed since October, whose slow and `NoGo` areas differ only by colour). The legend links the
  municipality's
  [page](https://norrkoping.se/boende-trafik-och-miljo/resa-och-parkera/elsparkcyklar):
  park in a bicycle stand or at the marked e-scooter places in the inner city.
  Its land-use guideline,
  [Markupplåtelse på allmän platsmark](https://norrkoping.se/download/18.5ff942e1184b3f255e218bdc/1770911999429/Markuppl%C3%A5telse%20p%C3%A5%20allm%C3%A4n%20platsmark.pdf)
  (12 February 2026, "Friflytande mobilitetstjänster"), has the operators
  geofence scooters to 6 km/h in places and keep them from being returned in
  the areas this map shows. The layers are not queryable: the WMS answers
  only pictures, in SWEREF 99 16 30 (EPSG:3010). Drawn as SVG, each zone is a
  path in the picture's pixels, read back from each pixel's centre to the grid
  and so to latitude and longitude: to within 0.5 m for the parking places,
  which the map draws only from 0.7 m a pixel, and 2.75 m for the other zones,
  in tiles that overlap by 50 m. Twelve of the 14 slow zones are no-return
  areas too.
- **Nürnberg** (read 11 November 2026): the Stadt Nürnberg's areas where a
  hired e-scooter is taken and left only at a marked collection place
  (Sammelparkplatz), so drawn as such (racksOnly): the old town, Bereich A
  (1.7 km², since 1 May 2024), and the city within the Bundesstraßenring,
  Bereich B (24 km², since 19 November 2024), which takes in A, so only B is
  drawn, lest the old town be drawn twice. They are map 271, "E-Scooter-Zonen", of the city's
  GeoMaps service, which its
  [e-scooter page](https://www.nuernberg.de/internet/verkehrsplanung/escooter.html)
  embeds, asked for as the page asks (by POST to
  `microservices.nuernberg.de/geomaps/api/map/readMultiple`), Esri rings in
  ETRS89 / UTM 32N. The legend links that page: the rest of the public space
  within the ring is a no-parking zone, where the rental runs on, and outside
  the ring scooters are left freely. Its 300 or so collection places are not
  published: none of the service's maps 1 to 1,999 holds them (map 206 holds
  the city's Mobilstationen), so none is drawn. The city's
  [legal notice](https://haftungshinweis.nuernberg.de) allows copies only for
  private, non-commercial use; drawn credited "Stadt Nürnberg", under the
  rule of 10 November 2026.
- **Omaha** (read 30 October 2026): the City of Omaha's automatic enforcement
  zones for scooters, where neither riding nor parking is allowed, drawn as 25
  no-riding zones: the 16 the
  [layer](https://www.arcgis.com/home/item.html?id=4bcc2608d3be41a0bff9aa924ec29c05)
  labels "No Parking or Riding Allowed" (MECA, the Old Market, the Leahy Mall
  redevelopment, Creighton's and UNO's campuses, the Federal Courthouse,
  Aksarben, Soma Townhomes and the Capitol District), Creighton's in 8 parts.
  The layer, on the City's ArcGIS Online account, was last edited on 10 May
  2024 and no City page links it; Lime's public zone file for Omaha holds the
  same zones by name, marked "Auto Enforcement", so they are in force. Its six
  unlabelled shapes are left out: two over the Henry Doorly Zoo, which the
  City's College World Series layer names, two slivers of about 1 m² and two
  near Aksarben. The legend links the City's
  [New Mobility Hub](https://new-mobility-hub-omaha.hub.arcgis.com/): a scooter
  that enters a No Ride Zone is shut off and must be walked out. Council Bluffs'
  site answers scripts only with a challenge, and no layer of its own was
  found.
- **Orlando** (read 10 November 2026): the City of Orlando's 34 designated
  parking areas downtown (marked pavement boxes, signed two-wheeled parking
  spaces and racks), points each drawn as a disc of 5 m and named for their
  address, from the KMZ the map on its
  [Bike Share / Scooter Share Program](https://www.orlando.gov/Initiatives/Bike-Share-Scooter-Share-Program)
  page serves (drawn 9 December 2020, last modified 6 January 2025), read with
  the format kmz; all 34 lie in or within 9 m of the designated staging areas
  the City published on Populus in November 2024, so are still in force. And
  its 69 no-parking zones (garages, hospitals, stations, parks, golf courses,
  the airport and Universal Studios among them), its 25 no-riding zones (Lake
  Eola, the SunRail and LYNX stations, Greenwood Cemetery, the two airports
  and others) and Lake Nona's docked service area, 56 km², where a scooter is
  left only at a hub (racks or marked places only, drawn only on the website),
  the shapes of the City's policies "Ordinance Req: No Park Zones" (published
  13 July 2026), "Ordinance Req: No Ride Zones" (14 August 2025) and "Lake
  Nona Docked Service Area" (9 April 2025) on
  [Populus's public policy map](https://app.populus.ai/orlando/public/policies),
  beside the dashboard the page links, read as Long Beach's are. Not drawn:
  the Orange Avenue no-ride and no-park zone and the other pedestrian streets
  of Friday to Sunday nights (20:00 to 04:00) and the special events' zones,
  in force only at some hours or on some days, and the staging areas, fleet
  caps, rebalancing and fees, which the City sets for the operators alone.
  Lake Nona's area keeps a thin hole of about 3,500 m² its drawing left.
  Neither the KMZ nor the map states terms; the legend credits the City and
  links the page.
- **Oslo** (read 23 December 2026): Oslo kommune's 12 areas to park, 12
  no-parking areas, 3 slow areas and 3 of its 4 no-riding areas, in 266, 368,
  134 and 77 parts, from `geodata.bymoslo.no/arcgis/rest/services/geodata/Reguleringer_Mikromobilitet/MapServer`,
  the service Bymiljøetaten's
  [map](https://experience.arcgis.com/experience/e77cffa7119144f3bf9cb57c294cbcef)
  draws, read by query. The map says rental operators must geofence its zones
  (§ 7c of the city's regulation on renting small electric vehicles); the
  legend links the city's
  [rental page](https://www.oslo.kommune.no/gate-transport-og-parkering/sykkel/leie-av-elsparkesykler-og-elsykler/),
  which links the map. Only zones of every day (`days` "Alle dager") are
  drawn, so the school yards, no-riding on weekdays only, are left out; Marka,
  the forest round the city, where riding is forbidden every day, is drawn,
  4,500 of the city's 12,300 points.
- **Ottawa** (read 30 October 2026): the City of Ottawa's 22 designated
  parking places and 6 at transit stations that the apps show, each drawn as a
  disc 5 m round its point, 8 slow ride zones and 38 no-ride areas, from the
  `E_Scooter` feature service its map of shared e-scooter areas draws (last
  edited 8 May 2026; "content provided for informational purposes only"). The
  legend links the City's
  [rules](https://ottawa.ca/en/city-hall/creating-equal-inclusive-and-diverse-city/accessibility-city/transportation/e-scooters):
  a shared scooter is parked upright in a signed designated space or an area
  its provider's app permits, and providers geofence no-ride, no-park and slow
  zones. Left out: the one no-ride area Bird Canada is excepted from; the 330
  no-ride roads over 50 km/h (197) and pathways (133), lines with no width to
  draw as zones; and the deployment area and the two operators' operating
  zones. ottawa.ca answers scripts with an Incapsula challenge, so the layers
  were matched to the map through its ArcGIS web map
  (`15297f33d8a14933b341825e2c81b253`, last changed 16 July 2026).
- **Øygarden** (read 30 October 2026): Øygarden kommune's 10 no-riding zones
  (`køyreforbod`), 4 no-parking zones (`parkeringsforbod`) and the slow zone of
  Straume's centre (`saktesone`), all in Straume on Sotra, from the kommune's
  public `Geogjerder og Soneinndeling ØK` feature service (layer 2,
  `Geogjerder_Straume`, last edited 4 September 2026), which states no
  licence. The legend links the kommune's
  [permit announcement](https://www.oygarden.kommune.no/_f/p1/i062c6fc5-7989-4580-acb2-4892041ce073/kunngjeringstekst.pdf)
  (December 2025): from 1 March 2026 to 29 February 2028 the rental operators
  must geofence its zones, which its overview map, the map link here, shows.
  Left out: the operating area; and the six `parkeringssone` points of 4 to
  19 m², which the announcement calls suggested places to set scooters out,
  as it sets no fixed parking zones while Straume's centre is being built.
  The slow zone's speed is not given.
- **Phoenix** (read 10 November 2026): the City of Phoenix's 389 places
  downtown where scooters may be parked and 108 of its 110 no-ride zones,
  from layers 0 ("Permitted Parking") and 1 ("No-Ride Zones") of the
  `STR_eScooters` service on its map server, outside its open data. The
  places are points, each a disc 5 m round it, named "Permitted parking"; the
  layer, without dates, calls them where the pilot's scooters (from September
  2019) could be parked, and 368 lie in the pilot's downtown area, the rest
  at its edges. They are
  still used: on 10 November 2026, 73 of the 164 Spin scooters in that area
  stood within 10 m of one, against 2 to 14 for the same places moved 25 to
  80 m. The 103 corrals that the City's
  [Shared Micromobility Program](https://www.phoenix.gov/administration/departments/streets/requests-services/active-transportation/shared-micromobility-program.html)
  page says were installed in the 13 square miles added to the north (the
  Phoenix Art Museum, the Heard Museum, Steele Indian School Park) are not in
  the layer, nor drawn: the page shows them, with "all current designated
  parking locations", on a Google Earth project that cannot be downloaded.
  Of the no-ride zones, 28 are named, downtown (City Hall, the courts, the
  County complex, Chase Field, Footprint Center, the Convention Center,
  Civic Space Park, the downtown buildings of ASU and the University of
  Arizona), and 82 were added on 3 June 2026 with the program's two new
  boundaries. Spin's open data and Lime's public zone file of 10 November 2026
  hold 77 of the 110 as no-riding zones; the other 33, all added in June and
  most in the service area beyond downtown, are in neither, and are drawn as
  the City's. Left out: two slivers of 10 m² and less (objects 169 and 177);
  layer 2's boundaries, the pilot's area and the program's service area; and
  the downtown core where Spin's and Lime's data let a ride end only at a
  designated spot, which none of the City's boundaries matches (each covers
  about 70% of the pilot's area). The page asks riders to park
  upright, in designated areas. The service states no licence, and the City's
  copyright notice allows its site's materials only for personal,
  non-commercial use; drawn credited "City of Phoenix", under the rule of
  10 November 2026. The legend links the City's page.
- **Plymouth** (read 10 November 2026): Plymouth City Council's 69 Beryl
  docking stations, where its e-bikes and, since July 2026, its e-scooters are
  taken and left, points each drawn as a disc of 5 m and named as the council
  names them, and Beryl's two service areas, the city's (15 km²) and
  Derriford's (1.5 km²), where a scooter is left only at a station (racks or
  marked places only, drawn only on the website), from the layers
  `Joined Beryl Data2` (edited 27 August 2025) and `250807_Beryl_Service_Area`
  (7 August 2025) of the council's
  [Connect Plymouth - Beryl Bikes](https://experience.arcgis.com/experience/4b0d1770cba14c3dad5fa4dce4969181)
  map on ArcGIS Online, which Connect Plymouth's
  [Electric Bike and Scooter Hire](https://connectplymouth.org/electric-bike-and-scooter-hire)
  page links: "Finish your ride and dock your e-bike or e-scooter". The layers
  are more than a year old but current: each station lies within 35 m of one
  Beryl's own feed has live, which adds only Millfields Trust, and the areas
  are Beryl's to within 5%. The map states no terms; the legend credits the
  council and links the page.
- **Porto** (read 23 December 2026): the Câmara Municipal do Porto's 230
  sharing points (pontos de partilha), 2,941 spots, from Porto Digital's
  [FIWARE broker](https://broker.fiware.urbanplatform.portodigital.pt/v2/entities?type=OnStreetParking&q=dataProvider==cmp&options=keyValues&limit=1000),
  each a point, drawn as a disc 5 m round it. Shared scooters are left there,
  and the operators are fined for those left elsewhere
  ([echoboomer, 6 December 2022](https://echoboomer.pt/policia-municipal-porto-multou-trotinetes-mal-estacionadas)).
  The broker's scooters themselves are not used: they have not moved since
  8 October 2026.
- **Poznań** (read 31 October 2026): the Zarząd Dróg Miejskich w Poznaniu's
  (the city roads authority's) 270 Hop & Go points, each drawn as a disc of
  5 m, and the zone of the paid parking zones, where since 1 April 2024 a
  shared scooter is left only at one (racks or marked places only, drawn only on
  the website), from the authority's map
  [Punkty mikromobilności Hop & Go](https://www.google.com/maps/d/viewer?mid=10_etpKeXbrF4JTxC-NUQZsePqz-fvdo),
  a Google My Maps map on its
  [Zasady parkowania](https://zdm.poznan.pl/zasady-parkowania-zasady-parkowania)
  page, read as KML. The four points marked inactive (`Nieaktywny` 1) are not
  drawn; two points with no such mark, about 15 m from Piotrowo's points of
  the same numbers, are. The map states no licence, and the authority's site
  sets no terms. The legend credits it by its own short name, ZDM Poznań.
- **Raleigh** (read 2 November 2026): the City of Raleigh's no-riding zone
  over Pullen Park (from April 2024 to February 2029) and its no-parking zone
  there, and Glenwood South's mandatory parking zone, since 14 September 2026,
  drawn as no parking: the 100 m round its 13 finished corrals, the corrals
  cut out, as "the app will not let you end the trip" there outside one
  ([City of Raleigh](https://raleighnc.gov/transportation/news/mandatory-parking-zones-shared-bikes-and-scooters)).
  They are the shapes of the City's policies on
  [Populus's public policy map](https://app.populus.ai/raleigh/public/policies),
  beside the trip map its
  [E-Scooter Program](https://raleighnc.gov/transportation/services/e-scooter-program)
  page links ("Where are people riding scooters in Raleigh? Have a look!"), as
  Nashville's and Milwaukee's are. The City's picture of its mandatory zones
  also covers downtown, the Warehouse District and the east side, which
  Populus doesn't hold, so they are not drawn; nor is its corral layer on
  ArcGIS, which marks built and planned corrals alike. Not drawn either: the
  night hours (6 a.m. to 11 p.m., in the rental curfews), the event zones,
  the equity zone, caps and fees. The map states no terms.
- **Reykjavík** (read 23 December 2026): Reykjavíkurborg's 9 parking places
  for shared vehicles (`Skilasvaedi_deilifarartaekja`, `TEGUND` 1), points
  each drawn as a disc of 5 m, and from its e-scooter geofencing layer
  (`Escooter_geofencing`) 70 no-parking areas (`TYPE` 1) and 48 slow ones
  (`TYPE` 2: pedestrian streets, school grounds and the like), from the
  city's map services (`lukrgatt.reykjavik.is`, `OpinGognSamgongur`). The city
  redrew the layer on its platform Vianova since October, when it had 157
  no-parking areas, the water protection areas outside the town among them;
  `HEIMILD`, which said what each area is, now says "Vianova", so they are
  named after the city. The no-parking
  areas, the largest water protection areas of over 1,000 points, are
  simplified to within 2 m. Its data is "©Reykjavíkurborg - LUKR", with no
  restriction on use once its authorship is credited: the legend credits
  Reykjavíkurborg and links its
  [rules for dockless rentals](https://reykjavik.is/sites/default/files/2026-02/Verklagsreglur_um_st%C3%B6%C3%B0valausar_hj%C3%B3laleigur_2026.pdf),
  in force since 4 February 2026: 10 km/h at most in the slow zones, no
  parking in the areas it sets, and the places it sets for parking. Left out:
  the layers' notes (`ATHUGASEMDIR`), one of which holds an e-mail address.
- **Rīga** (read 31 October 2026): the Rīgas dome's 90 parking areas for
  e-scooters and 32 parking points, each drawn as a disc of 5 m, named by their
  address (`adrese`); its historic centre (`Vēsturiskā centra daļa`), where a
  scooter is parked only at one of them (racks or marked places only, drawn
  only on the website); its 353 other no-parking places (crossings, bridges,
  tunnels, cycle paths, pavements under 1.5 m) and its slow zone, the
  dataset
  [Elektroskrejriteņu izmantošanas nosacījumi](https://data.gov.lv/dati/dataset/elektroskrejritenu-izmantosanas-nosacijumi)
  on data.gov.lv, CC BY 4.0, read as KML. 89 of the 121 parking points mark
  parking areas the other layer draws as shapes, and are left out
  (`pointsOutside`); nine parking areas of under 0.1 m² are dropped. The
  legend credits "Rīgas dome, CC BY 4.0" and links the city's
  [binding regulations](https://www.vestnesis.lv/ta/id/350955) No.
  RD-24-261-sn, in force since 1 May 2024: a shared scooter is not left in a
  no-parking zone, but at a parking place the city's map shows, nor ridden
  faster than a speed zone's limit.
- **Roma** (read 11 November 2026): Roma Servizi per la Mobilità's 13
  parking areas for sharing bikes and scooters, each set by a determination
  of the city (`Nome`, "DD 2956"), most in Prati and round it, two in
  Trastevere and one by Villa Torlonia, points each drawn as a disc of 5 m and
  named by their address (`Indirizzo`), from its layer
  `Monopattini_coordinate_nuove` (edited April 2026), which its map
  [Aree di sosta dedicate a biciclette e monopattini sharing](https://rsm.maps.arcgis.com/apps/instant/sidebar/index.html?appid=8beb5f57b71b45c8b658490890cba618)
  draws. Under the new Codice della Strada a scooter is not parked on the
  pavement but in the areas set aside for it, as the company's
  [page on it](https://romamobilita.it/muoversi-a-roma/nuovo-codice-della-strada-cosa-cambia-per-luso-dei-monopattini-elettrici/),
  which the legend links, says. The no-parking macro-areas of the call for new
  operators are not drawn by the city yet, so there is nothing more; the
  current operators run on permits extended until the new ones are chosen
  (docs/coverage-gaps.md). The layer states no licence, and the company's
  [legal notes](https://romamobilita.it/azienda/note-legali/) forbid
  reproducing its material for profit; drawn under the rule of 10 November
  2026, credited "Roma Servizi per la Mobilità".
- **Rostock** (read 31 October 2026): the Hanse- und Universitätsstadt
  Rostock's 15 marked parking places for e-scooters, points each drawn as a
  disc of 5 m and named by their street, from its open data
  [Abstellflächen für E-Tretroller](https://www.opendata-hro.de/dataset/abstellflaechen_e_tretroller)
  (CC0, file of 30 June 2026; first marked 2023–26). One, on the
  Henrik-Ibsen-Straße, is a pictogram only. The legend credits the city as
  Stadt Rostock, as its full name takes three lines at 320 px, and links its
  [e-scooter page](https://rathaus.rostock.de/de/leih_e_scooter/323713): under
  its voluntary agreements with the operators a ride may not end in the
  no-parking zones, as parks, the Warnow's banks and the pedestrian zones, and
  the city is making parking places at their edges and at public transport
  stops. The zones themselves are PDF maps of July 2021 and are not drawn
  ([coverage gaps](docs/coverage-gaps.md)).
- **Sacramento** (read 30 October 2026): the City of Sacramento's 45 drop
  zones (`RackType` `Dropzone`), points each drawn as a disc of 5 m, from the
  Department of Public Works' public
  [Verified Bike Racks Public Layer](https://www.arcgis.com/home/item.html?id=72bf99301c40483eafa02b028401264f)
  (1,718 points, last edited 26 August 2026), which states no licence; the
  City's [web policies](https://www.cityofsacramento.gov/city-government/web-policies)
  forbid no reuse. The legend links the City's
  [Motorized Scooter Safety & Law](https://www.cityofsacramento.gov/public-works/mobility-and-sustainability/transportation-planning/active_transportation/e-bike-and-scooter-guidelines/motorized-scooter-safety-and-law)
  page: park a shared scooter upright in a designated drop zone or at a public
  bike rack. Since 15 January 2022 a shared scooter is locked to a bike rack,
  or to itself in a drop zone
  ([Sacramento City Express](https://sacramentocityexpress.com/2022/01/18/new-parking-and-locking-requirements-roll-out-for-shared-scooters-bicycles-in-sacramento),
  the City's news site). The layer's other racks, corrals among them, are not
  drawn, as Baltimore's and Västerås's bike racks are not: only the places the
  City sets aside for shared vehicles are.
- **Salt Lake City** (read 23 December 2026): Salt Lake City's 19 no-riding
  zones (Temple Square, the Capitol, City Creek, Emigration Canyon and
  others), 43 no-parking zones, 4 slow zones at 8 mph at all hours (the
  Gateway, Library Square, Liberty Park, Washington Square), and downtown,
  since August 2026, its 3 mandatory parking areas (drawn only on the website)
  and their 281 corrals, about 15 m across, where alone a ride ends there, the
  shapes of the City's policies on
  [Populus's public policy map](https://app.populus.ai/salt_lake_city/public/policies),
  beside the public data map its
  [Shared Mobility](https://www.slc.gov/transportation/sharedmobility/) page
  (updated 19 August 2026) links. Its page lists where a scooter is not
  parked; the City's policy manager told KSL on 17 September 2026 that riders
  "just can't end their trip" downtown outside a corral. Not drawn: 122
  proposed corrals ("SLC Proposed Corrals"), the preferred parking spots
  downtown and on University Street (no City text says riders are sent
  there), the University of Utah's zones, which bind operators other than
  Spin, caps and the equity zone. A zone the City numbers but does not name
  is named after the city. The map states no terms.
- **San Antonio** (read 1 November 2026): the City of San Antonio's 47
  no-parking areas, 31 on the River Walk, 9 on San Pedro Creek and 7 parks and
  plazas (Hemisfair, Market Square), the shapes of the City's policies on
  [Populus's public policy map](https://app.populus.ai/san_antonio/public/policies)
  (in force since March 2025), beside the Micromobility Public Dashboard its
  [Dockless Vehicles](https://www.sa.gov/Directory/Departments/DTOPS/Permits-Policies/Dockless-Vehicles)
  page links. City Code section 19-661 bars parking on trails, creek ways,
  plazas and parks, the River Walk among them; the operator has an hour to
  move a scooter left there. sa.gov answers scripts 403. Not drawn: the
  operators' cap. The map states no terms.
- **San Francisco** (read 31 October 2026): SFMTA's five no-parking zones
  for shared scooters, from its
  [Scooter Share Geofencing Specifications October 2025 Update – Parking Restrictions](https://www.sfmta.com/media/43308/download)
  (15 September 2025, in force from 1 October 2025): on the Port's land west
  of Taylor Street, along The Embarcadero from Taylor Street to Howard Street,
  at Pier 40 and at Bayfront Park, and in and around Chinatown. They are
  geographies of SFMTA's MDS Geography API, read from DataSF's
  [SFMTA - Mobility Data Specification](https://data.sf.gov/d/h5q5-vfti),
  under the ODC Public Domain Dedication and License, and named by `name`,
  its "PS " taken off. Along The Embarcadero a scooter may still be parked
  at the bike racks of seven places the memo names (Pier 43, Pier 41, Pier 31,
  Pier 27, Pier 9, Pier ½ and Ferry Plaza), which the data does not hold. Not
  drawn: the Embarcadero's zone of November 2022 and Pier 40's of September
  2024, which the memo's zones replaced but which have no `retire_date`, and
  the zones set for APEC's week (November 2023) and for events (February
  2025), ended. The legend credits SFMTA, as the dataset does, and links the
  memo.
- **San Francisco on its highest tides** (read 27 December 2026): the two areas
  by the Port where shared scooters are neither ridden nor parked from 18 to 24
  January and from 17 to 21 February 2027, from SFMTA's
  [emergency memorandum on geofencing](https://www.sfmta.com/media/50535/download?inline)
  of 20 November 2026, under the City's El Niño flood emergency. They are
  "Super El Nino 2026 Port Geofence - 1" and "- 2" of the same DataSF dataset,
  under the same licence, and are drawn on those days alone, the days in the
  legend ([how](docs/city-zone-downloads.md#zones-of-certain-days)). Not drawn:
  the memo's first two stretches (22 to 28 November and 20 to 26 December 2026),
  over, and the areas it lets the City close at three days' notice, or behind
  its flood barriers through April 2027, which no data gives. The memo is to be
  read again on 11 January and 10 February 2027 for other dates.
- **Santa Monica** (read 30 October 2026): the City of Santa Monica's 184
  [Shared Mobility Drop Zones](https://www.arcgis.com/home/item.html?id=2c4ef954b4504cc4853246ddf2bcb90c),
  points each drawn as a disc of 5 m, and its 28
  [Mobility Prohibited Riding Areas](https://www.arcgis.com/home/item.html?id=19b767c0962c4161b2e445cacaec2636),
  both licensed under the Open Data Commons Attribution License 1.0 and
  credited "City of Santa Monica, ODC-By 1.0", as the legend does. The City's
  [Administrative Regulations of 7 November 2025](https://www.santamonica.gov/media/SM-AdminGuidelines_Fall2025Update.pdf)
  name both layers: devices are shut off or slowed to 1 mph on the Promenade,
  the Pier and Pier Bridge and in all City parks, and shared e-scooters also on
  the Beach Path, Ocean Front Walk and the rest of the beach zone, where
  e-bikes may ride, so the areas are drawn as no-riding zones; a ride ended in
  a drop zone costs $1 less. The riding areas were last edited on 18 April
  2019; the drop zones match the "175+ designated parking spaces" of the
  City's [shared mobility page](https://www.santamonica.gov/programs/shared-mobility).
- **Seattle** (read 31 October 2026): the City of Seattle's 135 bike and
  scooter corrals in service (`BIKE_FACILITY` `ONSDW-ZONE` on the sidewalk,
  `ONST-ZONE` in the street), points each drawn as a disc of 5 m, from SDOT's
  [Bicycle Racks](https://data-seattlecitygis.opendata.arcgis.com/datasets/SeattleCityGIS::bicycle-racks)
  layer on Seattle GeoData, edited daily; one without a place is not drawn, nor
  are its other racks. A corral's id is its asset key, `COMPKEY`, as the layer's
  object ids are renumbered as it is loaded anew. The City's
  [data policy](https://data.seattle.gov/stories/s/Data-Policy/6ukr-wvup/):
  "Unless otherwise indicated, data on this site does not require specific
  attribution." The legend credits the City and links SDOT's
  [Bike Racks & Parking](https://seattle.gov/transportation/projects-and-programs/programs/bike-program/bike-racks)
  page: as of May 2026, 204 bike and scooter corrals downtown, organized
  parking for shared bikes and scooters. The layer holds 136.
- **St. Albert** (read 30 October 2026): the City of St. Albert's 13
  [e-scooter restricted zones](https://www.arcgis.com/home/item.html?id=3613eb82e4054d0ca95be60abce3dbe2)
  (12 places, one of two parts), open data under the City of St. Albert Open
  Data License, "updated weekly" (last edited 27 October 2026), drawn as
  no-ride zones and credited "City of St. Albert, Open Data License". The
  legend links the City's
  [e-scooter questions](https://stalbert.ca/city/eps/rcmp/traffic-safety/e-scooters/faq/):
  the companies geofence the no-go zones on its Open Data Portal, so that a
  scooter stops in them. The Farmers' Market's zone is drawn every day, as the
  layer holds it.
- **Stavanger** (read 23 December 2026): Stavanger kommune's 155 parking
  places for e-scooters, the inner centre ("Indre sentrumssone"), where a
  scooter is parked and a ride ends only at one of them (drawn only on the
  website), 40 no-parking zones (schools, churchyards, parks, the cycle
  highway and the university), 9 zones held to walking speed and 20
  no-riding zones (mostly car parks and sports pitches): all the zones but one of the
  [public map](https://app.nivel.no/public-map/019dd0a0-a677-71c7-9d04-04bfa3555af8)
  its page
  [Utleie av sparkesykler i Stavanger](https://www.stavanger.kommune.no/vei-og-trafikk/stavanger-pa-sykkel/utleie-av-sparkesykler-i-stavanger/)
  (updated 19 June 2026) embeds, served as JSON by Nivel's micromobility
  platform: "I store deler av sentrum er det ikke mulig å parkere og avslutte
  leien av sparkesykkelen … Unntaket er de oppmerkede parkeringsplassene". 3
  zones are both no-parking and slow, drawn as both; the kommune's boundary
  is not drawn, nor are a zone's dates for events (the page says
  the zones reach further during Gladmat, ONS, Nordic Edge and 17 May). The
  map states no terms and has no documentation; the legend credits the
  kommune and links the page.
- **Stockholm** (read 23 December 2026): Stockholms stad's 829 parking places
  for e-scooters, from Trafikkontoret's
  [Elsparkcykelplats](https://dataportalen.stockholm.se/dataportalen/srv/swe/catalog.search#/metadata/LvFeature19742957)
  on its open data portal, under CC0 (made in 2022, updated as needed and
  reviewed each first quarter), read from its WFS as GeoJSON and credited
  "Stockholms stad". Five are points, each drawn as a disc of 5 m; the rings
  are kept to within 20 cm, so that the place at John Ericssonsgatan 14, 70 cm
  wide, is no line. The service makes the layer anew each night, its ids too,
  so each place's id is a hash of its shape. The legend links the city's
  [Elsparkcyklar](https://trafik.stockholm/trafikregler/elsparkcyklar/) page:
  about 700 parking places, and a scooter may be parked in any of the city's
  bicycle racks too, which are not drawn. Its no-parking along all the city's
  quays and at 13 places, Gamla stan, Medborgarplatsen and Odenplan among them,
  is published only as a picture and is not drawn
  ([coverage gaps](docs/coverage-gaps.md)); none of the city's local traffic
  rules (`ltfr:LTFR_FORESKRIFT`) names e-scooters.
- **Stuttgart** (read 23 December 2026): the Landeshauptstadt Stuttgart's 74
  parking areas for e-scooters and its 91 no-parking zones, where a rental
  can't end (round schools, fire stations, the MHP Arena, stations and some
  streets), the layers `A32_ES_ABSTELLFLAECHEN` and
  `A32_ES_ABSTELLVERBOTSZONEN` of its GeoServer's WFS (`GEOLINE_FLEX`), and its
  pedestrian zones (`A66_VFL_FUSSGAENGERZ`, 315 parcels named by their
  street), which its
  [Stadtplan](https://maps.stuttgart.de/stadtplan/) draws under "Mit dem
  E-Scooter unterwegs" in the same group, "E-Scooter Abstellverbotszonen", so
  drawn as no-parking zones too: the city's own zones leave out the
  Königstraße. All are read in the layers' grid, ETRS89 / UTM 32N, as the WFS
  rounds degrees to four places, about 11 m; 28 of the pedestrian zones'
  parcels, each under 4 m², simplify to nothing. One parking area,
  Seeblickweg_digital, is a digital one on trial ("zur Probe"). The legend
  links the city's
  [FAQs E-Scooter](https://www.stuttgart.de/leben/mobilitaet/elektromobilitaet/e-scooter/faqs-e-scooter)
  (as of 30 October 2025): the city has set zones where a rental cannot end,
  as green spaces and pedestrian zones, and parking areas where one is
  returned. Its
  [geodata terms](https://www.stuttgart.de/geodaten-nutzungsbedingungen)
  (5 February 2024) say the layers are not open data, free for
  non-commercial use, and send commercial use to the Stadtmessungsamt; drawn
  credited "Landeshauptstadt Stuttgart", under the rule of 10 November 2026.
- **Tampa** (read 31 October 2026): the City of Tampa's 67 multi-use hubs
  and 92 public bike racks downtown and round it, points each drawn as a disc
  of 5 m, from its GeoHub's
  [Micro Mobility Location](https://city-tampa.opendata.arcgis.com/datasets/fe264a7348b14167bbfbcff4653a226b_15/about)
  (published 8 October 2025, its places last edited 21 February 2024), under
  CC0, credited "City of Tampa, CC0". The City's map server
  (`OpenData/Transportation/MapServer/15` on arcgis.tampagov.net) answers only
  the United States, so the layer is read from the GeoHub's own download, the
  same 165 places; tampa.gov's GIS page links the GeoHub. Six marked secure
  are left out: five racks in the City's parking garages and one hub. The
  legend links the City's notice of 1 April 2024: a shared scooter or e-bike
  is parked only at a docking station, marked or virtual corrals, public bike
  racks, scooter racks and charging stations, or the company may charge up to
  $5. The virtual corrals are in the operators' apps alone, so not drawn, and
  its no-riding streets (the Riverwalk, Bayshore Boulevard, 7th Avenue in Ybor
  City) are published only as text.
- **Taupō** (read 30 October 2026): the Taupō District Council's
  [Rental E-Scooter Operational Areas](https://www.arcgis.com/home/item.html?id=36092a0943214783afc27bef88cc5430),
  licensed CC BY 4.0 and credited "Taupō District Council (CC BY 4.0)", as the
  legend does: the four no-parking areas and the town centre's 15 km/h
  reduced speed area. The operations area, where the scooters may go at all,
  is not drawn, and no area sets a curfew. The layer was last edited on 13
  December 2022; the council says it may amend the areas from time to time.
  No operator's scooters in Taupō are on the map: Beam's feed is closed.
- **Trondheim** (read 31 October 2026): Trondheim kommune's 16 parking
  zones, 66 no-parking zones, 62 slow zones (6 km/h, one 12 km/h) and 11
  no-riding zones, the layer `samferdsel:elsparkesykkelsoner` its
  [map of e-scooter zones](https://geoinnsyn.no/?application=trondheim&project=Elsparkesykkelsoner)
  draws, from the city's WFS (`kart.trondheim.kommune.no/geoserver`), read as
  GeoJSON. 55 zones are both no-parking and slow (`sonetype`
  "parkeringsforbud/saktesone"), drawn as both. Not drawn: the three zones
  named for the parts of the city where the operators' fleets are capped
  (`midtbyen` and `tiller-heimda-byasen`), one of them a small area by Øya
  with a speed of 0. The layer states no licence and the city's site sets no
  terms: the legend credits Trondheim kommune and links its
  [page on e-scooters](https://www.trondheim.kommune.no/tema/klima-miljo-og-naring/tillatelser-og-bevillinger/elsparkesykler-i-trondheim/),
  which gives Tier-Dott, Voi and Ryde permits for the seasons of 2025 and
  2026, 15 March to 1 December, and links the map of regulated zones.
- **Turku** (read 23 December 2026): Turun kaupunki's 128 parking places for
  e-scooters (`Skuutti_pysakointipaikka`: 113 painted boxes, 9 racks and 6
  in bicycle parking, named by `Sijainti`), points each drawn as a disc of 5 m,
  its 152 no-parking areas, 24 speed-limited areas (10 or 15 km/h) and 158
  no-riding areas, from the city's OGC API
  (`turku.asiointi.fi/TrimbleOGCApi`, collections `GIS:Skuutti_*`), the
  layers of its [service map](https://palvelukartta.turku.fi/fi/mobility/scooters).
  The city's [map terms](https://www.turku.fi/tietoa-turusta/kartat-ja-paikkatieto)
  let anyone use its interfaces freely and publish its open map data with the
  credit "© Turun kaupunki, käyttölupa CC BY 4.0": the legend credits
  "Turun kaupunki, CC BY 4.0" and links its
  [e-scooter page](https://www.turku.fi/liikenne-kadut-ja-kunnossapito/sahkopotkulaudat),
  which asks riders to park preferably in the marked places, never in a
  no-parking area, and says the no-riding areas are kept up to date on the
  service map. The areas' seven stray points, each inside an area of its own
  kind, are left out (`polygonsOnly`); some areas lie in Kaarina, which the
  layers cover too. The weekend night ban and night speed limits are the
  city's for the whole city, not areas, and are not drawn.
- **University of Florida** (read 23 December 2026): UF's 59 parking areas
  for rental e-scooters on its Gainesville campus; the campus, in three
  parts, where a rental e-scooter is parked only in one of them; its slow
  zone over the historic core and the Reitz Union; and its 6 dismount zones,
  drawn as no-riding zones (the Journalism School, Turlington Plaza and
  Marston Library, the Pharmacy and Health Science Center breezeway, the
  Reitz Union, the Plaza of the Americas and University Auditorium), from
  the feature services `eScooter_view` (60 points, last edited 18 August
  2025) and `eScooter_Zones_view` (19 November 2024) on UF's ArcGIS Online.
  The parking areas are points, each a disc 5 m round it, named without the
  number each begins with ("1. Park & Ride #2"); the one marked closed, the
  Racquet Club's, is left out. Transportation and Parking Services'
  [micromobility page](https://taps.ufl.edu/alternative-transportation/micromobility/)
  embeds UF's
  [Micromobility Map](https://experience.arcgis.com/experience/a4eeb7b798f74973b4e3289d4b93d93d/),
  which draws the campus, the slow zone and the parking areas from these
  layers: riders must park only in the designated areas, or cannot end the
  ride and are charged by the minute, as UF's policy 4-013 (18 July 2024)
  has it too. The map leaves out the dismount zones, of the same layer; on
  10 November 2026 Spin's open data made five of them no-riding zones, all
  but the Journalism School's, and on 22 October Bird's and Spin's data had
  the Plaza of the Americas, University Auditorium, Turlington Plaza and the
  Reitz Union. Not
  drawn: the football game day dismount zone, in force on game days only.
  The slow zone's speed is not given; rentals end at midnight and start at
  6:00, a night ban, not a zone. "Park only in racks or marked places" is a
  kind of the website's alone: neither app draws the campus yet. The layers
  state no licence, and UF's web disclaimer asks for permission to use its
  material; drawn credited "University of Florida", under the rule of
  10 November 2026. The legend links TAPS's page.
- **Vaasa** (read 30 October 2026): Vaasan kaupunki's 229 parking places
  (`Sahkopotkulautojen_pysakointi`) and, from its restriction areas
  (`Rajoitusalueet_sahkopotkulaudat_view`, by `rajoitus`), 66 no-parking
  areas (`pysakointikielto`), 17 no-riding areas (`ajokielto`) and the
  pedestrian centre's 10 km/h area (`nopeusrajoitus`), both last edited
  14 October 2026; no licence stated, and no public map of the City's draws
  them. The legend links the City's
  [news of 10 June 2026](https://www.vaasa.fi/en/news/new-parking-rules-for-electric-scooters/):
  from 15 June scooters may be parked only in designated parking areas in the
  city centre, Palosaari, Vöyrinkaupunki and Hietalahti. The
  [2026 permit terms](https://www.vaasa.fi/app/uploads/2026/03/Mikroliikennelupa-lupaehdot-2026.pdf)
  set the 10 km/h, forbid riding and parking on sports grounds and school and
  day-care yards, and set the season from 20 April to 31 October. That
  restricted parking area (`rajoitetun pysakoinnin alue`), where a ride may
  end only at a parking place, is not drawn: ScootRadar has no kind for it.
- **Vancouver** (read 30 October 2026): the City of Vancouver's 250 shared
  e-scooter stations, each its outline in the street, from its
  `SharedEScooterStation` feature service (last edited 29 October 2026), open
  data under the
  [Open Government Licence – Vancouver](https://opendata.vancouver.ca/pages/licence/):
  "Contains information licensed under the Open Government Licence –
  Vancouver." The legend links the City's
  [page](https://vancouver.ca/streets-transportation/shared-e-scooter-system.aspx),
  which answers scripts 403: the City places parking stations throughout the
  service area, and a Lime ride ends only at one.
- **Vantaa** (read 30 October 2026): Vantaan kaupunki's 76 parking places
  (painted bays, assigned bicycle racks and two places marked only in the
  apps), 29 no-parking zones, 7 low-speed zones at 10 km/h and 5 no-go zones
  round stations, where neither riding nor parking is allowed, drawn as
  no-riding zones: the
  [micromobility permit's geodata](https://hri.fi/data/en_GB/dataset/vantaan-mikroliikenneluvan-paikkatietoaineistot)
  on Helsinki Region Infoshare, licensed CC BY 4.0 and credited "Vantaan
  kaupunki, CC BY 4.0", as the legend does, read from its
  [hub](https://micromobility-cityofvantaa.opendata.arcgis.com/)'s feature
  services (parking places last edited 26 October 2026). The permit, required
  from 1 January 2026, has operators read the zones from that interface. Left
  out: the 12 mandatory parking zones, where a ride may end only at a parking
  place, which ScootRadar has no kind for, and the temporary zones the City
  sets for large events.
- **Västerås** (read 23 December 2026): Västerås stad's 299 places to park
  (parking places and sharing points, `Delningspunkter`), 510 no-parking
  areas, 51 slow zones and 17 no-riding zones, from layer 2 of the City's
  `Elsparkcyklar` feature service, which its
  [e-scooter map](https://gisportal.vasteras.se/portal/apps/webappviewer/index.html?id=27c54fbfdc5c47f8b827dca65914920a)
  draws. The legend links the City's
  [page](https://www.vasteras.se/trafik-och-gator/hallbara-resor/res-med-elsparkcykel.html),
  whose map shows where e-scooters may not be parked and where their speed
  is limited. Each area's `typ` gives its kind: the nine slow zones where
  parking is forbidden too are drawn as both, and the 17 areas where neither
  riding nor parking is allowed as no-riding zones. Left out: Voi's and Ryde's
  29 staging places (`Utställningsplats`), each an operator's own, and one
  no-parking area marked not introduced (`EJ införda`). Eight no-parking areas
  of two or three parts are a zone for each part, numbered, without the 101
  slivers under 5 m² that 34 areas' drawing left. Five keep their holes, each
  ring going round its hole and back: four no-parking areas leave out a block
  each, of 2,200 to 14,600 m², and a slow zone where parking is forbidden too
  leaves out two parking places. The City's summer no-riding zone on the
  Vasagatan pedestrian street (15 June to 16 August) is not in the layer. The
  service accepts edits; ScootRadar only queries it.
- **Vilnius** (read 23 December 2026): JUDU's (the city's transport
  company's) 856 parking places for shared e-scooters and e-bikes marked
  installed (`Būsena` 2, "Įrengta"), points each drawn as a disc of 5 m and
  named by their address (`Adresas`) or, the 449 without one, "Parking
  place"; the 47 parts of its restricted parking zone ("Riboto stovėjimo
  zona", about 33 km², from the Old Town and Naujamiestis to Žirmūnai,
  Antakalnis and Pilaitė), where one is left only at such a place (racks or
  marked places only, drawn only on the website); its 120 no-parking zones
  (squares, bridges, viaducts, parks), named (`Pavadinimas`) or after the
  city; its 58 zones of 12 km/h (the Old Town, bridges and viaducts) and the
  3 streets where riding is banned (Vilniaus, Pilies and Savičiaus gatvės),
  from the layers of JUDU's map
  [Eismo organizavimo žemėlapis](https://sisp.maps.arcgis.com/apps/instant/basic/index.html?appid=78e86d6a6e854ee3a784f1a640201abb)
  (web map "Mikromobilumo taisyklės viešinimui", modified 2 July 2026),
  which its page [Mikrojudumas](https://judu.lt/mikrojudumas/) (updated
  20 May 2026) links, and the legend too. Left out: the places not installed,
  in preparation or only wanted (42, 29 and 98, and 26 of other values),
  and the Old Town core's zone "su apribojimais" (about 2 km², within the
  restricted zone), whose further restriction nothing published explains;
  its 190 places, marked with it, are drawn with the others. Three places
  are named by the LKS-94 coordinates the layer gives for their address. Two
  of the map's layers are titled like tests ("Bandymas"), but they are the
  ones it draws. The web map states "Viešas skelbimas ir pernaudojimas
  negalimas be JUDU sutikimo", the map's app CC BY-NC 4.0; drawn under the
  rule of 10 November 2026, credited "JUDU".
- **Washington** (read 30 October 2026): the District Department of
  Transportation's 259 in-street corrals, 252 no-parking zones (365 parts),
  51 no-riding zones and 7 slow zones. The corrals and the no-parking zones are
  the District's open data under CC BY 4.0
  ([In-Street Micromobility Corrals](https://opendata.dc.gov/datasets/DCGIS::in-street-micromobility-corrals),
  [Shared Mobility No Parking Zones](https://opendata.dc.gov/datasets/DCGIS::shared-mobility-no-parking-zones)),
  layers 0 and 7 of `maps2.dcgis.dc.gov/dcgis/rest/services/DCGIS_DATA/Transportation_Shared_Mobility_WebMercator/MapServer`.
  The no-riding and slow zones are layer 7 of DDOT's own
  `DDOT/Shared_Micromobility` map service, "Shared Mobility No Ride Zones": 58
  zones named for their places (the Capitol's grounds, the memorials, the
  Wharf, American University), no riding where `SPEED` is 0 and slow where it
  is 3 to 6 mph. The open data's "Shared Mobility Speed Limit Zones" is the
  older layer of the same service, 42 zones of January 2023, without American
  University's, the DC Jail's and others. Left out: the 13 mandatory parking
  zones, which ScootRadar has no kind for, and the 2,678 preferred parking
  points, more than one query answers. The legend links DDOT's
  [rules](https://sharedmobilitydc-dcgis.hub.arcgis.com/pages/safety): a
  scooter is parked locked, on the sidewalk, between it and the kerb or at a
  rack or corral, leaving 3 feet clear, and not ridden on the sidewalk in the
  Central Business District.
- **Wien** (read 30 October 2026): the Stadt Wien's 402 parking areas for
  rented e-scooters, the 392 areas within 100 m of them, where a scooter is
  parked only in the parking area, as no-parking zones, 899 no-riding zones (parks, Wiener Wohnen's
  estates, pedestrian zones, markets) and 295 slow ones (walking pace in
  residential streets and pedestrian zones, 20 km/h in shared spaces), the
  Mobilitätsagentur Wien's
  [E-Scooter-Beschränkungszonen Wien](https://www.data.gv.at/katalog/dataset/a454ea84-6b4f-4961-a511-bf47ef6c1bd0)
  (`ogdwien:ESCOOTPARKVERBOGD`), CC BY 4.0, credited "Stadt Wien –
  data.wien.gv.at" as its terms ask, read from its WFS as GeoJSON one type
  (`TYP`) at a time. The WFS sends its longer answers in more empty HTTP/2
  frames than Node's fetch takes, so the script asks for those again over
  HTTP/1.1. The no-parking and no-riding zones, drawn to the centimetre, are
  simplified to within 2 m, which takes them to 16,547 points. The legend
  links the City's
  [rules](https://www.wien.gv.at/verkehr/scooter-roller-regeln): since 19 May
  2023 a rented e-scooter is parked first in a marked parking area, and not
  within 100 m of one elsewhere. Left out: what holds until a day (6 parking
  areas given up on 30 October 2026 and 3 slow zones ended in 2024) or on
  some days only (the Naschmarkt's flea market, on Saturdays), and 5 empty
  parts of no-riding zones.
- **Zürich** (read 31 October 2026): the Stadt Zürich's 31 parking zones, 35
  no-parking zones and 176 no-riding zones for sharing operators, its
  Dienstabteilung Verkehr's
  [Sharing Zonen](https://data.stadt-zuerich.ch/dataset/geo_sharing_zonen),
  CC0 (the city asks for the credit "Quelle: Stadt Zürich"), read from its WFS
  as GeoJSON, one type at a time (`parkierzonen`, `parkverbotszonen`,
  `fahrverbotszonen`). In a no-riding zone an operator holds a scooter to
  4 km/h and a ride cannot end; in a no-parking zone a ride cannot end. The
  legend credits the Stadt Zürich and links the dataset, whose
  [map](https://www.geocat.ch/geonetwork/srv/ger/md.viewer#/full_view/ece5befa-f8e1-4753-8330-88d9cf09e832)
  geocat.ch describes. The zones have no names, so they are named after the
  city.

## Germany and Italy

Reviewed catalogs live in `data/german-scooter-feeds.json` and
`data/italian-scooter-feeds.json`. Germany has 53 verified GBFS feeds across 60 cities:
Dott, Bolt, Hopp, Lime, Voi, Zeus, Yoio and MOIN. Dott made its GBFS private in September 2026; the
catalog keeps the 16 German regions its public listing still names. Italy has 4
feeds: Bird in Roma, Palermo and Napoli, and Elerent in Catania; the other
tested Italian scooter feeds were empty, stale or unavailable. See the [coverage audit](docs/german-italian-scooter-feeds.md).

StadtRAD Hamburg's docked bikes come from the city's open data and not from a GBFS feed, which Deutsche Bahn gives
with a key only: the Urban Data Hub's SensorThings service
[`HH_STA_StadtRad`](https://registry.gdi-de.org/id/de.hh/08d1158c-2b5b-49cb-91c3-0ca9fe22a955) of the Freie und
Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende (BVM), under dl-de/by-2-0, which the map's credits name
with the dataset (`src/lib/stadtradStations.ts`). The city updates it every five minutes; it is read every two at most.

LastenVelo Freiburg's cargo bikes come since 23 December 2026 from MobiData BW's GBFS 3.0 copy
(`api.mobidata-bw.de`, `lastenvelo_fr`), of its [cargo bike dataset](https://mobidata-bw.de/dataset/cargobike) under
dl-de/by-2-0, and esel.ac's bikes in Aachen from the association's own GBFS feed (`esel.ac/gbfs/gbfs.json`), which names
its licence, CC BY 4.0. The map's credits name both.

metropolradruhr's bikes in 24 towns of the Ruhr come since 24 December 2026 from Donkey Republic's own public GBFS 3.0
feed (`stables.donkey.bike`, `donkey_ruhr`), which names CC0-1.0 as its licence. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: metropolradruhr".

Trondheim Bysykkel's stations come since the same day from its GBFS 2.3 feed on Urban Sharing
(`gbfs.urbansharing.com/trondheimbysykkel.no`), under NLOD 2.0 as Oslo Bysykkel's
([its page](https://trondheimbysykkel.no/apne-data/sanntid)), and Vilnius's Cyclocity from JCDecaux's GBFS 3.0
(`api.cyclocity.fr/contracts/vilnius`), under JCDecaux's
[Licence Ouverte](https://developer.jcdecaux.com/files/Open-Licence-fr.pdf). The map's credits name the three.

Sources: [MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
[Dott Germany](https://gbfs.api.ridedott.com/public/v2/countries/de/gbfs.json),
[MobiData BW](https://www.mobidata-bw.de/) and the individual public operator feeds.
MobiData BW supplies the reviewed Bolt, Hopp, Lime and Voi GBFS 3.0 systems,
ten of the fourteen Zeus systems and, since 25 October 2026, Dott's Heidelberg,
Heilbronn, Kaiserslautern and Stuttgart; its Voi feed covers eight Baden-Württemberg
cities, not all of Germany. Zeus's own feeds supply Bamberg, Ludwigsburg,
Regensburg and Schweinfurt. MobiData BW licenses its
[e-scooter dataset](https://mobidata-bw.de/dataset/escootch) under
[dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0), which asks for the
provider, the licence and the dataset to be named, and for changed data to be
marked: the map's credits link "DE: MobiData BW e-scooter data" to the dataset
and "DE: MobiData BW · dl-de/by-2-0, modified" to the licence, and the
`X-Mobility-Data-Source` header of every API answer holding German data names
all three. The header names the countries whose data the answer holds, each
with its whole attribution, and links to this page.

[NRW.Mobidrom](https://www.mobilitaetsdaten.nrw), North Rhine-Westphalia's
mobility data platform, supplies Voi's 12 feeds there, in 18 towns from Köln
to Münster and Paderborn. They answer only with an OAuth token, for the client
the platform's dataset descriptions publish for all users; the scooter cache
keeps its id and secret in its environment, never in this repository, and one
token in memory for every NRW feed. Voi Technology Germany GmbH licenses this
data under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The
map credits it as "Voi Technology Germany GmbH via NRW.Mobidrom, CC BY-SA 4.0,
modified", and the Voi data of North Rhine-Westphalia that our API serves is
offered under CC BY-SA 4.0 as well. Lime's NRW feeds (dl-de/by-2-0) are not
read yet, nor Bolt's (CC BY 4.0), whose scooters come from Bolt's rider map
since 25 October 2026 (below); see the
[coverage audit](docs/german-italian-scooter-feeds.md#voi-in-north-rhine-westphalia-october-2026).

Zeus is moving its towns from `zeus.city` to ATOM Mobility
(`zeus.rideatom.com`), whose feeds publish no licence. MobiData BW's ten Zeus
feeds already republish Zeus's ATOM feeds, so none is read from ATOM. Ten towns
whose `zeus.city` feeds now list only disabled scooters, among them Kempten,
Pforzheim and Rüsselsheim, have no ATOM feed with scooters yet; see the
[audit](docs/german-italian-scooter-feeds.md#zeuss-move-to-atom-mobility-october-2026).

Yoio, added on 13 October 2026, runs on ATOM Mobility. MobiData BW supplies its
Freiburg im Breisgau scooters, in the same
[bundled e-scooter dataset](https://mobidata-bw.de/dataset/escootch) as the
others, which it licenses under the
[Datenlizenz Deutschland Namensnennung 2.0](https://www.govdata.de/dl-de/by-2-0).
Yoio's own feeds on `yoio.rideatom.com` supply Göttingen and Erfurt; they
publish no licence, as Hoppy and Ride Mobility don't. Elerent, added on
14 October 2026, publishes its Catania scooters on `elerent.rideatom.com`,
with no licence either. MOIN, added on 16 December 2026, publishes its
Rostock, Schwerin, Stralsund, Greifswald and Neubrandenburg scooters on
`moin.rideatom.com`, with no licence either; see the
[audit](docs/german-italian-scooter-feeds.md#moin-december-2026). ATOM refuses
bursts of requests, so the scooter cache paces each `rideatom.com` host to
about two requests a second.

Multi-city feeds are fetched once and routed through separate city envelopes.
City totals remain country-specific, with one count per vehicle. Published
geofencing envelopes take precedence over stray vehicle coordinates when setting
routing bounds, except for Zeus, whose zones are a single polygon or span tens
of kilometres: its bounds enclose where its scooters stood. The map never treats these routing envelopes as legal riding
or parking boundaries. Native provider filters use the same generated catalog.
Supported city names and aliases are resolved locally before address search.

## Belgium, Norway and the United Kingdom

Reviewed catalogs live in `data/belgian-scooter-feeds.json`,
`data/norwegian-scooter-feeds.json` and `data/british-scooter-feeds.json`.
Belgium has 12 feeds across 10 cities: Bolt and Dott in Bruxelles, Dott and Pony
in Charleroi and in Liège and Herstal, Voi in Antwerpen and Hoppy in
Blankenberge, Kortrijk, Mechelen, Oostende and Sint-Niklaas. The United Kingdom has 11
feeds across 18 towns: Beryl, Dott and Bolt. Both come from the operators' own
public GBFS feeds, found through
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
[Dott's listings](https://gbfs.api.ridedott.com/public/v2/countries/gb/gbfs.json),
[Beryl's index](https://beryl-gbfs-production.web.app/v2_2/gbfs.json) and, for
Pony, Belgium's national access point
[transportdata.be](https://transportdata.be/dataset/pony_charleroi), which
lists its Charleroi and Liège feeds with the key each URL needs.

Norway's 30 feeds across 24 towns (Voi, Ryde, Bolt and Dott) all come from
[Entur's Mobility API](https://developer.entur.no/docs/open-services/mobility),
Norway's national access point for shared mobility. Requests identify the app
with `ET-Client-Name: scootradar-map`, as Entur requires. Entur's
[terms](https://developer.entur.no/terms-of-service) put all its API responses
under the [Norwegian licence for Open Government data (NLOD) 2.0](https://data.norge.no/nlod/en/2.0):
contains data under the Norwegian licence for Open Government data (NLOD)
distributed by Entur AS. ScootRadar filters that data to available electric
standing scooters.

Beryl publishes its feeds under
[CDLA-Permissive-2.0](https://cdla.dev/permissive-2-0/). Bolt's
[GBFS licence](https://bolt.eu/en/legal/micromobility/security-gbfs-license/)
allows showing its vehicles, with data no older than fifteen minutes.
transportdata.be marks Pony's dataset open, under attribution. Dott, Voi and
Hoppy publish no licence in these feeds. The map's credits list Entur, the
NLOD, Beryl's licence and Pony's dataset. See the
[coverage audit](docs/belgian-norwegian-british-scooter-feeds.md) for the
systems, the gaps and the recheck command. Since 25 October 2026 Bolt's rider
map adds Antwerpen, Liège, Charleroi, Namur and Dinant in Belgium; see
[Bolt rider app](#bolt-rider-app). Since 27 October 2026, Lime's scooters in
Bergen, where no operator publishes a feed, come from its rider map, signed
in, as in Europe (see [the Lime catalog](docs/lime-app-map.md)).

Since 2 December 2026, Santander Cycles' docking stations in London come from
TfL's open [BikePoint API](https://api.tfl.gov.uk/BikePoint), with no key, one
request a collection for all of them (`src/lib/tflBikePoint.ts`), far below the
500 calls a minute its licence allows. TfL licenses it under its
[transport data service terms](https://tfl.gov.uk/corporate/terms-and-conditions/transport-data-service),
read on 3 December 2026: version 2.0 of the Open Government Licence with TfL's
amendments, which allows copying, publishing and use in an app, commercial
included, with two statements: "Powered by TfL Open Data" and "Contains OS
data © Crown copyright and database rights 2016 and Geomni UK Map data © and
database rights [2019]". The map's credits give both, linked to those terms,
since 3 December 2026. They forbid suggesting TfL's endorsement, using its logos
outside its branding guidelines, and scraping the Santander Cycles website,
which ScootRadar doesn't read. The terms say the licence applies from
registration; the cache reads the API without registering, and registering for
a key at TfL's API portal is the user's call.

Since 26 December 2026, Ryde's scooters in Bergen, about 3,750 to rent that
evening, come from Entur's `rydebergen` feed, under the NLOD as Ryde's other
Norwegian towns, with their range, prices, zones and parking places. The feed
answered 404 on 27 October. From 28 October until then they came from the map
Skyss, Vestland's public transport authority, shows in its travel app to riders
who have not signed in, whose
[terms of use](https://www.skyss.no/en/help-and-contact/terms-and-privacy/terms-of-use-for-services/)
say that data it makes available must not be copied or distributed: ScootRadar
no longer reads it. See the [comparison](docs/ryde-app-map.md#bergen-from-entur-since-26-december-2026).

Night bans on renting, in `data/rental-curfews.json`, come from each town's
rules: Lovdata for Norway, except Arendal, whose regulation and city page
disagree, where the hours are those Voi's feed keeps; the council or the
operator for Britain, the
municipal regulation for Matosinhos in Portugal, the Kyiv City Military
Administration's curfew order for Kyiv, and each American city's code,
permit rules or program page. Their areas are municipal
boundaries from Kartverket under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), local authority
districts from the ONS under the
[Open Government Licence v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/)
(contains OS data © Crown copyright and database right 2018) and Portuguese
municipalities from the Direção-Geral do Território's
[CAOP](https://www.dgterritorio.gov.pt/cartografia/cartografia-tematica/caop)
under CC BY 4.0 (Informação geográfica cedida pela Direção-Geral do
Território). Kyiv's is its OpenStreetMap boundary (relation 421866), read
through Nominatim, © OpenStreetMap contributors, under the
[ODbL](https://opendatacommons.org/licenses/odbl/); simplified, it stays under
the ODbL. So does East Lansing's, which leaves out Michigan State's campus
(relation 13708038). The credits list all four. American towns are the Census Bureau's
incorporated places, read from
[TIGERweb](https://tigerweb.geo.census.gov/tigerwebmain/TIGERweb_main.html);
as works of the federal government they are in the public domain and need no
credit.

## Portugal, Spain and Iceland

Reviewed catalogs live in `data/portuguese-scooter-feeds.json`,
`data/spanish-scooter-feeds.json` and `data/icelandic-scooter-feeds.json`.
Portugal has 12 feeds across 11 cities (Bird and Lime), Spain 14 across 16
(Bird, Hopp and Hoppy) and Iceland 16 across 20 (Hopp). All come from the
operators' own public GBFS feeds, found through
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
except Hoppy's, found on ATOM Mobility (`hoppy.rideatom.com`): Puerto del
Carmen, Playa de las Américas, Corralejo, Caleta de Fuste, Torrevieja, and
Altea, L'Albir, L'Alfàs del Pi and La Nucía on the Marina Baixa.

Bird's feeds link a
[data licence](https://web.archive.org/web/20260516143232/https://www.bird.co/gbfs-data-license-agreement/)
that now answers 404; its last copy allows showing Bird's vehicles, credited
to Bird, with data no older than fifteen minutes. Lime's
[GBFS terms](https://www.li.me/legal/public-gbfs-terms) allow public display
only where local law requires it and data no older than ten minutes, as in
France and Germany. Hopp links its privacy policy, not a licence, and Hoppy
publishes none. The map's credits name all four. See the
[coverage audit](docs/portuguese-spanish-icelandic-scooter-feeds.md) for the
systems, the gaps and the recheck command. Since 25 October 2026 Bolt's rider
map adds Lisboa with Oeiras, Porto with Matosinhos, Coimbra, Faro and Santarém
in Portugal, and Reykjavík in Iceland; see [Bolt rider app](#bolt-rider-app).

## Sweden

The reviewed catalog lives in `data/swedish-scooter-feeds.json`: 29 systems.
Two are the operators' own public GBFS feeds, Lime in Uppsala and Hopp in
Kiruna; the other 27 come from app maps (Voi 15, Qick 7, Bolt 3 and Lime's
Göteborg and Malmö). Lime Uppsala is listed in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv);
Hopp Kiruna is not, and answers at the address Hopp uses for its other towns.
Sweden's national access point, [trafficdata.se](https://trafficdata.se),
lists no shared-mobility data.

Two docked bike shares of bikes alone are on the map since 15 December 2026:
Lundahoj in Lund, from JCDecaux's public GBFS 3.0 feed at `api.cyclocity.fr`
under JCDecaux's open licence, as dublinbikes'; and Malmö by bike, which has no
GBFS feed, read from Urban Sharing's rider API at `rider.api.urbansharing.com`,
the list the share's own map reads, which states no licence
(`src/lib/urbanSharingDockGroups.ts`). See [the bikes plan](docs/bikes-catalog-plan.md), "Then: the eight docked shares of 1.5.10".

Lime's [GBFS terms](https://www.li.me/legal/public-gbfs-terms) allow public
display only where local law requires it and data no older than ten minutes,
as in France, Germany and Portugal. Hopp links its privacy policy, not a
licence. The map's credits name both under the GBFS line. See the
[coverage audit](docs/swedish-scooter-feeds.md) for the systems, the gaps and
the recheck command.

Since 25 October 2026 Bolt's rider map adds 3 markets, Stockholm, Malmö and Lund; see
[Bolt rider app](#bolt-rider-app).

## Latvia

The reviewed catalog lives in `data/latvian-scooter-feeds.json`: 1 feed,
Ride Mobility in Rīga. It is the operator's own public GBFS feed, on the ATOM
Mobility platform Hoppy uses too, and is listed in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv).
Latvia's national access point, [transportdata.gov.lv](https://transportdata.gov.lv),
lists no shared-mobility data.

Ride Mobility publishes no licence in its feed, as Voi in Antwerpen and Hoppy
don't. The map's credits name it under the GBFS line. See the
[coverage audit](docs/latvian-scooter-feeds.md) for the system, the gaps and
the recheck command.

Since 25 October 2026 Bolt's rider map adds 12 markets, Rīga and 11 other towns; see
[Bolt rider app](#bolt-rider-app).

## Poland

The reviewed catalog lives in `data/polish-scooter-feeds.json`: 3 feeds across
3 towns. Dott covers Oświęcim; Hopp covers Knurów and Września. Dott left
Sosnowiec on 27 October 2026, and Wołomin, with Kobyłka and Radzymin, on 25
November 2026, and both feeds were retired; Hopp's Złotów feed
was retired on 21 November 2026, its scooters all flat since 3 November
([Polish feeds](docs/polish-scooter-feeds.md)). All are the operators' own
public GBFS feeds. Dott's are named in
[Dott's Polish listing](https://gbfs.api.ridedott.com/public/v2/countries/pl/gbfs.json)
and in [MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv);
Hopp's are not in the registry, and answer at the address Hopp uses for its
other towns. Poland's national access point register,
[dane.gov.pl dataset 1739](https://dane.gov.pl/dataset/1739), lists no scooter
feed.

Dott publishes no licence in these feeds; its
[API terms](https://ridedott.com/api-licence/) restrict distribution, as
noted for France above. Hopp links its privacy policy, not a licence. The
map's credits name both under the GBFS line. See the
[coverage audit](docs/polish-scooter-feeds.md) for the systems, the gaps and
the recheck command.

Since 25 October 2026 Bolt's rider map adds 21 markets in 25 towns, Warszawa, Kraków and Gdańsk among them; see
[Bolt rider app](#bolt-rider-app).

## Hungary

The reviewed catalog lives in `data/hungarian-scooter-feeds.json`: 2 feeds,
Hopp in Pécs and Békéscsaba. They are Hopp's own public GBFS feeds. They are
not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answer at the address Hopp uses for its other towns. Hungary's national
access point, [napportal.kozut.hu](https://napportal.kozut.hu/), lists no
shared-mobility data.

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line. See the [coverage audit](docs/hungarian-scooter-feeds.md) for
the systems, the gaps and the recheck command.

## Greece

The reviewed catalog lives in `data/greek-scooter-feeds.json`: 8 feeds across
11 towns. Hopp runs Faliraki, on Rhodes, Piraeus, Argostoli, on Kefalonia, and
Ioannina. Hoppy, a different operator, runs Rhodes town with Ialysos, Faliraki,
Afantou and Kolymbia, and Kos, Rethymno and Zakynthos. Both are the operators'
own public GBFS feeds, not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv):
Hopp's answer at the address it uses for its other towns, Hoppy's on ATOM
Mobility (`hoppy.rideatom.com`), as in Belgium and Spain. Greece's national
access point, [nap.gov.gr](https://nap.gov.gr/), is a landing page, and its
catalogue timed out.

Hopp links its privacy policy, not a licence, and Hoppy publishes none. The
map's credits name both under the GBFS line. See the
[coverage audit](docs/greek-scooter-feeds.md) for the systems, the town names,
the gaps and the recheck command.

## Cyprus

The reviewed catalog lives in `data/cypriot-scooter-feeds.json`: 2 feeds, Hopp
in Paphos and in Limassol, whose feed Hopp names Hopp Cyprus. They are Hopp's
own public GBFS feeds. They are not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answer at the address Hopp uses for its other towns. Cyprus's national
access point, [traffic4cyprus.org.cy](https://traffic4cyprus.org.cy/), offers
Bolt's 255 e-scooter stations in Nicosia under CC BY 4.0, in DATEX II, with
no vehicles or availability, so the map doesn't use it. Since 25 October 2026
Bolt's rider map shows Nicosia's scooters; see [Bolt rider app](#bolt-rider-app).

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line. See the [coverage audit](docs/cypriot-scooter-feeds.md) for the
systems, the town names, the gaps and the recheck command.

## Finland

The reviewed catalog lives in `data/finnish-scooter-feeds.json`: 1 feed, Hopp
in Mariehamn, on Åland. It is Hopp's own public GBFS feed. It is not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answers at the address Hopp uses for its other towns. Finland's national
access point, [finap.fi](https://finap.fi/), lists Voi's NeTEx files for
Helsinki, Turku, Tampere and Jyväskylä, with zones, prices and hours and no
vehicles, so the map doesn't use them.

HSL city bikes, the docked share of Helsinki and Espoo, is on the map since 15
December 2026, from Fifteen's public GBFS 2.2 feed at `gbfs.theta.fifteen.eu`
under the ODbL, which the map's credits name. Its season runs from 1 April to
31 October, and its catalog entry pauses it in between. See [the bikes plan](docs/bikes-catalog-plan.md), "Then: the eight docked shares of 1.5.10".

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line. See the [coverage audit](docs/finnish-scooter-feeds.md) for the
system, the town name, the gaps and the recheck command.

## Croatia

The reviewed catalog lives in `data/croatian-scooter-feeds.json`: 1 feed, Hoppy
in Rijeka. It is Hoppy's own public GBFS 3.0 feed, on ATOM Mobility's
`hoppy.rideatom.com`, as in Kortrijk, and is not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
whose Croatian entries are nextbike's bike systems. Croatia's national access
point, [promet-info.hr](https://www.promet-info.hr/), run by Hrvatske ceste,
lists road and traffic data, not shared vehicles. The scooter cache paces
`hoppy.rideatom.com` to about two requests a second, as every ATOM host.

Hoppy publishes no licence in its Rijeka feed, as in Kortrijk. The map's
credits name it under the GBFS line. See the
[coverage audit](docs/croatian-scooter-feeds.md) for the system, the town
name, the gaps and the recheck command.

## Ukraine

The reviewed catalog lives in `data/ukrainian-scooter-feeds.json`: 1 feed,
3electra in Kyiv. It is 3electra's own public GBFS 3.0 feed, system 66 on ATOM
Mobility's `zelectra.rideatom.com`, found through
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
which lists no other Ukrainian system. The feed places the scooters 3electra
doesn't show in Lima, Peru; the scooter cache collects Kyiv within its bounds,
so they never reach the map, its totals or its health. A scooter it had in Kyiv
keeps its last place there for ten minutes, then is dropped, so a short hop
doesn't move Kyiv's count. The cache paces
`zelectra.rideatom.com` to about two requests a second, as every ATOM host.

3electra publishes no licence in its feed. The map's credits name it under the
GBFS line. See the [coverage audit](docs/ukrainian-scooter-feeds.md) for the
system, the scooters in Lima, the city name, the curfew, the gaps and the
recheck command.

Since 25 October 2026 Bolt's rider map adds 13 markets, Kyiv, Lviv and Odesa among them; see
[Bolt rider app](#bolt-rider-app).

## United States

The reviewed catalog lives in `data/american-scooter-feeds.json`: 107 feeds
in 88 towns. In Washington, DC, Hopp (Bolt), Lime and Veo; Bird in 24 towns and
Lime in 17 more, from Seattle to Norfolk, their New York feeds each in the
Bronx and Queens; Veo in 39 more, Spin in 29 and Lyft in Chicago and Portland.
Each is the operator's own public GBFS feed: Bolt's system 23 at
`mds.bolt.eu`, which Bolt
runs in Washington under the name Hopp, Veo's at `cluster-prod.veoride.com`,
Bird's at `mds.bird.co`, Lime's at `data.lime.bike`, Spin's at `gbfs.spin.pm`
and Lyft's at `gbfs.lyft.com`. All were found through
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv)
and the addresses the operators use for their other towns.

Three docked bike shares of bikes alone are on the map since 15 December 2026:
Metro Bike Share in Los Angeles and Bublr Bikes in Milwaukee, from BCycle's
public GBFS 1.1 feeds at `gbfs.bcycle.com`, as Indego's, and Tugo in Tucson,
from PBSC's public GBFS 3.0 feed at `tucson.publicbikesystem.net`. None states
a licence. See [the bikes plan](docs/bikes-catalog-plan.md), "Then: the eight docked shares of 1.5.10".
Pacers Bikeshare in Indianapolis, shown under BCycle's name, whose app rents
its bikes, is on the map since 23 December 2026, from the same host and in the
same way.

Bolt's [GBFS licence](https://bolt.eu/en/legal/micromobility/security-gbfs-license/)
allows showing its vehicles, with data no older than fifteen minutes, as in
Europe. Veo and Lyft publish no licence in their feeds. Bird's feeds link the same
[data licence](https://web.archive.org/web/20260516143232/https://www.bird.co/gbfs-data-license-agreement/)
as in Europe, whose last copy allows showing Bird's vehicles, credited to Bird,
with data no older than fifteen minutes. Spin, which Bird owns, links the same
licence from its feeds. Lime's
[GBFS terms](https://www.li.me/legal/public-gbfs-terms) allow public display
only where local law requires it, the same open question as in Europe. The
map's credits name all six under the GBFS line.

Since 24 October 2026, GCOO's fleets in Los Angeles, Alexandria and Arlington
come from its app's signed-out map, read as in South Korea (below), and since
29 October their zones from its public area file (see
[Ride and parking zones](#ride-and-parking-zones)). GCOO publishes no licence
for either; the credits link to gcoo.io. Since 26 October
2026, Lime's scooters in 58 towns where it publishes no feed, from Los Angeles
and Austin to Milwaukee and Tampa, since 28 October in San Marcos and on
UNC Charlotte's campus, and since 29 October in Farmington, Utah, come from
its rider map, signed in, as in Europe (see
[the Lime catalog](docs/lime-app-map.md)). Since 28 October 2026,
Bird's scooters in eight towns where it publishes no feed, from Austin and
Sacramento to Yonkers, come from its rider map, signed in, each operating area
swept whole, one request every 30 seconds for all of them; Bird publishes no
licence for it (see [Bird's rider map](docs/bird-app-map.md)). Fourteen towns ban renting at
night, by their codes, permit rules or program pages, and South Lake Tahoe's
code takes shared scooters off its streets from 1 November through 30 April,
so the map pauses Lime's market there until 1 May. See the
[coverage audit](docs/american-scooter-feeds.md) for the systems, the brand
Hopp, the bounds, the night bans, the gaps and the recheck command.

## Canada

The reviewed catalog lives in `data/canadian-scooter-feeds.json`: 14 feeds,
Bird's 8 at `mds.bird.co` (Calgary, Edmonton, Leduc, Halifax, Hamilton,
Ottawa, Vaughan, Windsor) and Lime's 6 at `data.lime.bike` (Calgary,
Edmonton, Kelowna, Mississauga, Ottawa, Vancouver). Lime's Calgary feed also
holds Airdrie's scooters, and its Edmonton feed those of St. Albert and
Beaumont; each is a town of its own on the map. All but Bird Windsor are in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv);
Windsor answers at the address Bird uses for its other towns.

Bird's feeds point to its 2018 GBFS Data License Agreement, whose PDF answers
404; the archived copy of its licence page allows display. Lime's point to its
[GBFS terms](https://www.li.me/legal/public-gbfs-terms). The map's credits
name both under the GBFS line. Ottawa's winter pause comes from the city's
council report and season page. Since 26 October 2026, Lime's scooters in
13 towns where it publishes no feed, from Laval and Vaughan to Saskatoon and
Waterloo Region, come from its rider map, signed in, as in Europe (see
[the Lime catalog](docs/lime-app-map.md)); Red Deer's and Saskatoon's winter
pauses come from their by-laws. Since 28 October 2026, Bird's scooters in
13 towns where it publishes no feed, from Lethbridge and Kamloops to
Brampton and Mississauga, come from its rider map, signed in, as in the
United States (see [Bird's rider map](docs/bird-app-map.md)). See the
[coverage audit](docs/canadian-scooter-feeds.md) for the systems, the bounds,
the empty feeds, the winter, the night rules, the parking, the gaps and the
recheck command.

## United Arab Emirates

The reviewed catalog lives in `data/emirati-scooter-feeds.json`: 3 Dott feeds
in 2 cities. Dott's `dubai` and `dubai-hills` regions, two fleets with no
scooter in common, both count under Dubai, and its `abu-dhabi` region is Abu
Dhabi. All three are Dott's own public GBFS 2.3 feeds at
`gbfs.api.ridedott.com`, in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv)
and [Dott's Emirati listing](https://gbfs.api.ridedott.com/public/v2/countries/ae/gbfs.json).

Careem BIKE, Dubai's docked e-bikes, is on the map since 15 December 2026, from
PBSC's public GBFS 3.0 feed at `careem.publicbikesystem.net`, which states no
licence. See [the bikes plan](docs/bikes-catalog-plan.md), "Then: the eight docked shares of 1.5.10".

Dott publishes no licence in these feeds; its
[API terms](https://ridedott.com/api-licence/) restrict distribution, as
noted for France above. The map's credits name Dott under the GBFS line. Dubai's
permit and Abu Dhabi's rules come from the RTA's and AD Mobility's own pages;
neither sets hours. Since 26 October 2026, Lime's scooters in Dubai, Abu Dhabi
and Al Ain, where it publishes no feed, come from its rider map, signed in, as
in Europe (see [the Lime catalog](docs/lime-app-map.md)). See the
[coverage audit](docs/emirati-scooter-feeds.md)
for the systems, the bounds, the rules, the gaps and the recheck command.

## Saudi Arabia

The reviewed catalog lives in `data/saudi-scooter-feeds.json`: 2 feeds.
SAHAM's in Riyadh is its own public GBFS 3.0 feed, system 748 on ATOM
Mobility's `saham.rideatom.com`, at the address ATOM gives its other
operators' feeds; it is not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv).
Dott's in Jeddah is Dott's own public GBFS 2.3 feed, in the registry and in
[Dott's Saudi listing](https://gbfs.api.ridedott.com/public/v2/countries/sa/gbfs.json).
The cache paces `saham.rideatom.com` to about two requests a second, as every
ATOM host.

Neither SAHAM nor Dott publishes a licence in its feed; Dott's
[API terms](https://ridedott.com/api-licence/) restrict distribution, as noted
for France above. The map's credits name both under the GBFS line. The
national rules come from the press (Gulf News, October 2024) and set no
hours. See the [coverage audit](docs/saudi-scooter-feeds.md) for the systems,
the rides, the rules, the gaps and the recheck command.

## Israel

The reviewed catalog lives in `data/israeli-scooter-feeds.json`: 3 public
feeds in 15 towns, 13 of them in Gush Dan, around Tel Aviv, then Ashdod and,
for Bird alone, Caesarea. Bird's `israel` feed at `mds.bird.co`, Dott's
`tel-aviv` at `gbfs.api.ridedott.com` and Lime's `tel_aviv` at
`data.lime.bike` are each the operator's own public GBFS feed, all three in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv).
Bird's `tel-aviv` feed, also in the registry, repeats most of `israel`'s
scooters under other ids, so it is left out. Israel's open-data portal,
data.gov.il, has cycle networks and no shared vehicles.

Each feed covers several towns, and their bounds overlap, so each town's
municipal boundary decides which town a scooter counts under. The boundaries
are OpenStreetMap's, read through Nominatim, © OpenStreetMap contributors,
under the [ODbL](https://opendatacommons.org/licenses/odbl/); simplified to
within 10 m in `data/town-outlines.json`, they stay under the ODbL, and the
credits link it.

Bird's feed points to its 2018 GBFS Data License Agreement, whose PDF answers
404; the archived copy of its licence page allows display. Lime's points to
its [GBFS terms](https://www.li.me/legal/public-gbfs-terms). Dott publishes no
licence in its feed; its [API terms](https://ridedott.com/api-licence/)
restrict distribution, as noted for France above. The map's credits name all
three under the GBFS line for Asia. Since 26 October 2026, Lime's scooters in
Ashdod and Eilat, which its `tel_aviv` feed leaves out, come from its rider
map, signed in, as in Europe (see [the Lime catalog](docs/lime-app-map.md)).
See the [coverage audit](docs/israeli-scooter-feeds.md) for the systems, the towns,
the rules, the parking, the gaps and the recheck command.

## New Zealand

The reviewed catalog lives in `data/new-zealand-scooter-feeds.json`: 12 feeds
in 15 towns, from Auckland to Dunedin. Flamingo's 8 feeds at
`data.rideflamingo.com` (GBFS 3.0) and JOLT's `new_plymouth`, `selwyn`,
`napier` and `hutt_valley` at
`prod-api.joltscooters.co.nz` (GBFS 2.3) are each the operator's own public
GBFS feed, all but `napier` in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv).
JOLT's `napier` was added on 1 December 2026, and its `hutt_valley` and
Lincoln, in `selwyn`, on 5 December, once their scooters were seen ridden.

Flamingo's `porirua` feed reaches into Tawa, a suburb of Wellington, so
Wellington City's and Porirua City's council boundaries decide which town a
scooter there counts under; JOLT's `hutt_valley` spans Lower Hutt and Upper
Hutt, whose council boundaries do the same. They are OpenStreetMap's, read through
Nominatim, © OpenStreetMap contributors, under the
[ODbL](https://opendatacommons.org/licenses/odbl/); simplified to within 20 m
in `data/town-outlines.json`, they stay under the ODbL, and the credits link
it.

Flamingo's feeds give the licence CC-BY-4.0, with no link; the map's credits
name "Flamingo · CC BY 4.0". JOLT's give no licence. The map's credits name
both on a GBFS line for New Zealand. See the
[coverage audit](docs/new-zealand-scooter-feeds.md) for the systems, the
towns, the rules, the parking, the gaps and the recheck command.

## Costa Rica

The reviewed catalog lives in `data/costa-rican-scooter-feeds.json`: 1 feed,
Hopp in Tamarindo. It is Hopp's own public GBFS feed, not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answers at the address Hopp uses for its other towns. Its prices are in
US dollars, with no tax added.

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line. See the [coverage audit](docs/costa-rican-scooter-feeds.md) for
the system, the town names, the rules, the gaps and the recheck command.

## Caribbean Netherlands

The reviewed catalog lives in `data/caribbean-netherlands-scooter-feeds.json`:
1 feed, Hopp on Bonaire, whose scooters stand in Kralendijk. It is Hopp's own
public GBFS feed, not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answers at the address Hopp uses for its other towns. Its prices are in
US dollars, with no tax added. Bonaire is listed as the Caribbean Netherlands
(BQ), as ISO 3166 and the time-zone database list it, not under the
Netherlands.

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line. See the
[coverage audit](docs/caribbean-netherlands-scooter-feeds.md) for the system,
the town, the rules, the gaps and the recheck command.

## Turkey

The reviewed catalog lives in `data/turkish-scooter-feeds.json`: 13 systems,
BinBin's service areas in 12 cities, read from its guest app map (see
[BinBin guest app map](#binbin-guest-app-map)). Turkey has no public scooter
feed: none from BinBin, Martı or Hop, none in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and İstanbul's, İzmir's and Konya's open-data portals hold parking and
routes, not scooters.

BinBin publishes no data licence. The map's credits link its site as
"TR/MK/BA/XK: BinBin map", and the API names the source "Turkey: BinBin
anonymous app map".
See the [coverage audit](docs/turkish-scooter-feeds.md) for the systems, the
town names, the gaps and the recheck command, and
[the app investigation](docs/turkish-app-maps.md) for Martı and Hop.

## South Korea

The reviewed catalog lives in `data/south-korean-scooter-feeds.json`: 272
systems in 121 towns, GCOO in 76, Swing in 66, Xingxing in 32, Deer in 31,
Alpaca in 29, Kickgoing in 9, DART's one system in 6, and Beam's 28 regions in 36, read
from Beam's rider map (see [Beam rider app](#beam-rider-app)). No operator
publishes a feed. The other six come from the operators' signed-out app
maps, with no rider account: GCOO's, Kickgoing's and Alpaca's with no
credential, and Kickgoing's with its ally Xingxing's scooters; Swing's with
the one-time code its app computes, from a key compiled into the app, and
with Deer's scooters; DART's
as user 0 with the token "scootradar", though its app shows the map only
after a phone sign-in. The user asked for GCOO's, Kickgoing's and Swing's
maps on 24 October 2026, and for Alpaca's and DART's on 25 October, DART's
knowing its app asks for that sign-in first. Deer's
scooters are on Swing's map, as Swing bought Deer's business in 2024, and
are shown as Deer's since 27 October 2026, as its riders know them. Swing's key is a runtime-only secret of the cache, never in Git; the
IMEI that identifies a Swing scooter is neither stored nor shown, only a keyed
hash of it.

Each collection reads its town whole, on a bounded request plan, and fails
rather than publish part of it. Alpaca's reads the country's clusters first,
then every cell of a fixed grid, within 0.017 degrees of its centre, that
meets a square where they say vehicles stand: 456 cells for its 29 towns on
26 October, once a day while nobody looks. DART's lists its whole fleet
in one reply, so one request a round serves its six towns. Bicycles, e-bikes
and mopeds are left out. Alpaca, Beam, DART, GCOO and Kickgoing give a
battery level, DART and GCOO a range too; Swing gives only a band, for
Deer's scooters too, so their battery stays unknown. None of the signed-out maps gives a position's time.
None of the six operators publishes a licence for this data. Alpaca's rider
terms forbid members to reuse for profit, without consent, what they obtain
through the service (article 27(2)), and DART's the same (article 23(2)),
and also, without written permission, to copy or distribute what DART posts
in its app (article 15(13), item 25); ScootRadar reads both maps signed out
and charges nothing. The map's
credits name them, and link to ridebeam.com, gcoo.io, kickgoing.io and
alpaca.kr. Beam's regions are named after the municipalities they stand
in, Beam's own names kept as aliases. Town outlines are OpenStreetMap
municipalities (ODbL). See the [coverage audit](docs/south-korean-scooter-feeds.md)
for the request plans, the load, the survey, the gaps and the recheck command.

## North Macedonia, Bosnia and Herzegovina and Kosovo

The reviewed catalogs live in `data/north-macedonian-scooter-feeds.json`,
`data/bosnian-scooter-feeds.json` and `data/kosovar-scooter-feeds.json`: one
system each, BinBin's service area in Skopje, Sarajevo and Pristina, read from
its guest app map since 25 October 2026 (see
[BinBin guest app map](#binbin-guest-app-map)). None of the three countries
has a public scooter feed. Kosovo is `XK`, the user-assigned code browsers and
iOS name; its towns, like the others in Europe, give no time zone.

BinBin publishes no data licence. The map's credits link its site as
"TR/MK/BA/XK: BinBin map", and the API names each country's source, as
"Kosovo: BinBin anonymous app map; city centres from GeoNames". The city
centres are GeoNames's, under CC BY 4.0. See the
[coverage audit](docs/north-macedonian-bosnian-kosovar-scooter-feeds.md) for
the systems, the town names, the gaps and the recheck command.

## Bahrain

The reviewed catalog lives in `data/bahraini-scooter-feeds.json`: 1 feed,
Hopp's `bh-bahrain`, whose scooters stand in three places: Manama, the Amwaj
Islands and Zallaq, each an area of the feed. It is Hopp's own public GBFS
feed, not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answers at the address Hopp uses for its other towns. Its prices are in
US dollars, with no tax added.

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line for Asia. See the [coverage audit](docs/bahraini-scooter-feeds.md)
for the system, the towns, the rules, the gaps and the recheck command.

## Dominican Republic

The reviewed catalog lives in `data/dominican-scooter-feeds.json`: 1 feed,
Hopp's `do-punta-cana`, whose scooters stand in Cap Cana. It is Hopp's own
public GBFS feed, not in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv),
and answers at the address Hopp uses for its other towns. Its prices are in
US dollars, with no tax added.

Hopp links its privacy policy, not a licence. The map's credits name it under
the GBFS line for North America. See the
[coverage audit](docs/dominican-scooter-feeds.md) for the system, the town,
the rules, the gaps and the recheck command.

## Brazil

The scooters are JET's and Whoosh's, from their rider maps (above, and [Go Jet](docs/gojet-app-map.md)). Seven docked
bike shares of bikes alone, Tembici's all of them, come from PBSC's public GBFS 3.0
feeds at `<town>.publicbikesystem.net`: Bike Itaú in Rio de Janeiro and São Paulo,
and since 23 December 2026 in Salvador, Recife and Porto Alegre, and Tembici in
Curitiba and Brasília since the same day. None states a licence. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: the large shares of Desk [812]".

## Netherlands

The reviewed catalog lives in `data/dutch-scooter-feeds.json`: 15 feeds of
bikes alone, with no scooter: NS's OV-fiets (`ns_ov_fiets`), from
6 December 2026 four of Donkey Republic's, from 8 December felyx's two
and Check's four and, from 28 December, Lime's, Dott's, Voi's and Bolt's
from CROW's list (below). OV-fiets' is openOV's copy of
OV-fiets' station counts, GBFS 1.0, in
[MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv)
as `ovfiets`, listed there over http; it is read over https from the same
host. It counts the bikes at about 290 railway stations and stops, of which
the 168 with their neighbours' 20 bikes or more make 76 towns of bikes alone.
From 16 December 2026 the cache reads NS's own list first: the Places API's
`/ovfiets` on NS's API portal (`gateway.apiportal.ns.nl`, product Ns-App,
300 requests in 5 minutes), with the subscription key the user took on
15 December (`NS_API_KEY`, a runtime secret of the cache alone), at most once
a minute (`nsOvFiets` in the catalog, `src/lib/nsOvFiets.ts`). It is the same
data, location by location, which openOV's copy is made from, read as openOV
writes it, so a station keeps its id whichever source gave it; it gives no
time and no empty docks. An answer that lists no location is NS having no
data, and openOV's copy is read instead; with both empty the feed fails as it
did before, and the map says OV-fiets isn't sharing data. The portal's terms
ask for NS's servers to be spared, for no NS logo, and for its data not to be
made false; nothing in them is against a commercial site. openOV's copy
stood still from 11:21 UTC on 14 December 2026, and NS's list was empty on
15 and 16 December, so OV-fiets was down until NS listed its locations again at
13:27 UTC on 17 December, 292 of them on the 18th, with openOV's copy fresh
again ([coverage gaps](docs/coverage-gaps.md)).

openOV licenses its copy CC BY-SA 3.0 NL. Since 18 December 2026 the map's
credits name NS as the source, in text and with no NS logo, "NL: OV-fiets · NS",
linking to NS's API portal, and openOV on a line of its own as the fallback,
"NL: OV-fiets fallback · openOV · CC BY-SA 3.0". See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: OV-fiets", for the feed,
the towns and what is left out.

Donkey Republic's own public GBFS 3.0 feeds on `stables.donkey.bike`, as in
the other countries: `donkey_den_haag` (Den Haag, Delft, Rijswijk, Voorburg,
Leidschendam, Zoetermeer), `donkey_gorinchem` (Dordrecht, Gorinchem and five
towns between them; `donkey_dordrecht` and `donkey_qbuzz` list the same bikes
with fewer of their stations), `donkey_katwijk` (Leiden, Gouda, Katwijk,
Oegstgeest, Waddinxveen) and `donkey_am` (Amsterdam, Diemen): about 2,150
bikes at 1,370 stations in 20 towns, 13 of them new. Each station and bike is
in the town PDOK's Locatieserver names for its place (its woonplaats), read
once to draw the boxes. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: Donkey in the
Netherlands".

felyx's e-bikes in Rotterdam, with Schiedam, and Nijmegen come from Cooltra's
public GBFS 3.0 feeds at `maas.zeus.cooltra.com` (felyx is Cooltra's name in
the Netherlands), and Check's in Rotterdam, Tilburg, Breda and Schiedam from
its own at `api.ridecheck.app`, read at most once every 1.2 seconds as the
host asks. Both list mopeds too, which the map leaves out. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: the seven brands of
1.5.8".

Lime's, Dott's, Voi's and Bolt's e-bikes (`lime_nl_crow`, `dott_nl_crow`,
`voi_nl_crow`, `bolt_nl_crow`), for which none of the four has a public feed
in the Netherlands, come from the
[Available Vehicles API](https://docs.dashboarddeelmobiliteit.nl/) of
Dashboard Deelmobiliteit, the municipalities' dashboard at CROW, the
knowledge centre of the Dutch road authorities: one list of every shared
vehicle standing in the country (`https://api.datadeelmobiliteit.nl/vehicles`,
26,106 of them and 4.7 MB on 27 December 2026), made from what the operators
send the municipalities, renewed every 30 seconds. Its page calls it an open
API that needs no key, and names no licence; the credits name CROW, "NL:
Dashboard Deelmobiliteit · CROW". One request serves the four systems, each
keeping its operator's bikes (`crowVehicles` in the catalog,
`src/lib/crowVehicles.ts`). The list gives no battery and no range, and a
bike a new id after each ride. It has no standing scooter: its mopeds, cars
and cargo bikes, and the brands read from their own feeds above, are left
out. See [the bikes plan](docs/bikes-catalog-plan.md), "Then: Lime, Dott, Voi
and Bolt in the Netherlands".

## Luxembourg

The reviewed catalog lives in `data/luxembourgish-scooter-feeds.json`: one
feed of bikes alone, with no scooter, vel'OH! (`veloh_lu_luxembourg`), the
City of Luxembourg's docked e-bikes, on the map since 8 December 2026. It is
JCDecaux's public GBFS 3.0 feed at `api.cyclocity.fr`, as dublinbikes' in
Dublin: the bikes at about 150 stations in and around the city. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: the seven brands of
1.5.8".

## Ireland

The reviewed catalog lives in `data/irish-scooter-feeds.json`. Bolt's and Lime's
vehicles come from their rider maps, dublinbikes' docked bikes from JCDecaux's
public GBFS 3.0 feed at `api.cyclocity.fr`. Since 23 December 2026 Dublin has
two free-floating shares more, on ATOM Mobility's system: Bleeper's bikes and
e-bikes (`bleeper-active.rideatom.com`) and Moby's e-bikes
(`moby-move.rideatom.com`), each a public GBFS 3.0 feed that Dublin City Council
(Smart Dublin) publishes as open data under CC BY 4.0
([BleeperBike](https://data.gov.ie/dataset/bleeperbike),
[Moby Bikes](https://data.gov.ie/dataset/moby-bikes)), which the map's credits
name. See [the bikes plan](docs/bikes-catalog-plan.md), "Then: StadtRAD Hamburg
and the first wave of brands".

## Argentina

The reviewed catalog lives in `data/argentine-scooter-feeds.json`: two feeds of
bikes alone, with no scooter, BA Ecobici's in Buenos Aires
(`ba_ecobici_ar_buenos_aires`) and Mi bici tu bici's in Rosario
(`mibicitubici_ar_rosario`), on the map since 23 December 2026. See the next
section for their feeds and licences.

## Monaco

The reviewed catalog lives in `data/monegasque-scooter-feeds.json`: one feed of
bikes alone, with no scooter, MonaBike's (`monabike_mc_monaco`), on the map
since 23 December 2026. See the next section for its feed.

## The large bike shares of December 2026

On 23 December 2026 the user had the bike shares of 400 bikes or more that the
map lacked added (Desk [812]). Each is a docked share's own public feed, read
with no key; one that refuses is left out. "None stated" means that neither the
feed nor the share's or its town's pages give a licence for it: the share is
named as the source, and its feed is taken out if it asks. See
[the bikes plan](docs/bikes-catalog-plan.md), "Then: the large shares of Desk
[812]", for what each lists. The Brazilian four are under [Brazil](#brazil).

| Share | Feed | Licence |
| --- | --- | --- |
| levélo, Marseille | `gbfs.omega.fifteen.eu` (Fifteen), GBFS 3.0 | [ODbL](https://opendatacommons.org/licenses/odbl/), the Métropole d'Aix-Marseille-Provence on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/velos-a-assistance-electrique-en-libre-service-levelo-sur-marseille); credited and linked |
| BA Ecobici, Buenos Aires | `buenosaires.publicbikesystem.net` (PBSC), GBFS 3.0 | [CC BY 2.5 AR](https://creativecommons.org/licenses/by/2.5/ar/) on the city's [open data portal](https://data.buenosaires.gob.ar/dataset/api-transporte-publico), which offers the same data through its own API with a key; the feed read here states none. The city's Secretaría de Transporte is credited and linked |
| Bizi, Zaragoza | `zaragoza.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated; the city, which opens its [list of the stations](https://datos.gob.es/es/catalogo/l01502973-estaciones-bizi) on condition of being named, is |
| AAR Bike, Konya | `app.linkalock.com` (Linka), GBFS 2.3 | None stated |
| Bilbaobizi, Bilbao | `bilbao.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated; the city is named |
| Kolumbus Bysykkel, around Stavanger | Entur's `kolumbusbysykkel`, GBFS 3.0 | [NLOD 2.0](https://data.norge.no/nlod/en/2.0), as [Norway's other feeds](#belgium-norway-and-the-united-kingdom) |
| BicikeLJ, Ljubljana | `api.cyclocity.fr` (JCDecaux), GBFS 3.0 | [Licence Ouverte 1.0](https://developer.jcdecaux.com/files/Open-Licence-fr.pdf), named by the feed; credited and linked |
| BIKI, Valladolid | `valladolid.publicbikesystem.net` (PBSC), GBFS 3.0 | [CC BY 3.0 ES](https://creativecommons.org/licenses/by/3.0/es/), on the [open data page](https://www.auvasa.es/empresa/datos-abiertos/) of AUVASA, which runs it and asks for "Fuente: AUVASA"; credited and linked |
| àVélo, Québec | `quebec.publicbikesystem.net` (PBSC), GBFS 3.0 | None named; the share's [open data page](https://aveloquebec.ca/donnees-ouvertes/) offers this feed to all. Its RTC is named |
| Mi bici tu bici, Rosario | `www.mibicitubici.gob.ar/opendata`, GBFS 1.0 | None stated by the feed; the same agency gives its [list of stations](https://datosabiertos.rosario.gob.ar/dataset/estaciones-de-bicicletas-publicas) under the ODC-BY. It is named |
| Vilvolt, Épinal | `gbfs.partners.fifteen.eu` (Fifteen), GBFS 3.0 | [ODbL](https://opendatacommons.org/licenses/odbl/) in the feed, Licence Ouverte 2.0 on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/vls-vilvolt-agglomeration-depinal): the stricter is kept to; credited and linked |
| Vélivert, Saint-Étienne | `api.saint-etienne-metropole.fr` (Fifteen), GBFS 2.2 | ODbL in the feed, Licence Ouverte 2.0 on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/flux-temps-reel-velivert): the stricter is kept to; credited and linked |
| C.vélo, Clermont-Ferrand | `clermontferrand.publicbikesystem.net` (PBSC), GBFS 3.0 | Licence Ouverte 2.0 on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/etat-des-stations-de-velos-en-libre-service-c-velo-gbfs-du-syndicat-mixte-des-transports-en-commun-de-lagglomeration-clermontoise-smtc-ac-1), by Clermont Auvergne Métropole; credited and linked |
| BiciCoruña, A Coruña | `acoruna.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated by the feed or the share's pages; the city's portal, whose dataset is another API, refused our read. The Concello da Coruña is named |
| Dbizi, San Sebastián | `sansebastian.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated for the feed. The site's own content is reserved, and the city's yearly file of the stations is CC BY-SA 3.0: neither is used. The Ayuntamiento is named |
| Vélo Tanlib, Niort | `api.gbfs.v3.0.ecovelo.mobi` (Ecovélo), GBFS 3.0 | Licence Ouverte 2.0 on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/stations-velos-en-libre-service-tanlib-flux-en-temps-reel), by the Tanlib network; credited and linked |
| LE vélo STAR, Rennes | `eu.ftp.opendatasoft.com/star`, GBFS 1.0 | ODbL on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/velo-en-libre-service-du-star-au-standard-gbfs), by STAR; credited and linked |
| Vélonecy, Annecy | `gbfs.partners.fifteen.eu` (Fifteen), GBFS 3.0 | ODbL in the feed, Licence Ouverte 2.0 on [transport.data.gouv.fr](https://transport.data.gouv.fr/datasets/stations-velonecy-60-min-gbfs): the stricter is kept to; credited and linked |
| Hamilton Bike Share, Hamilton (Ontario) | `hamilton.socialbicycles.com` (Social Bicycles), GBFS 1.0 | None stated; the city's open data portal refused our read. The share is named. Its server's clock was 34 minutes slow on 23 December 2026, its Date header as its documents: their times are read by ours (`HOSTS_WITH_A_WRONG_CLOCK`, src/lib/scooterFeeds.ts) |
| MBajk, Maribor | `api.cyclocity.fr` (JCDecaux), GBFS 3.0 | Licence Ouverte 1.0, as BicikeLJ's; credited and linked |
| POGOH, Pittsburgh | `pittsburgh.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated for the feed. Bike Share Pittsburgh is named |
| Long Beach Bike Share, Long Beach (California) | `www.longbeachbikeshare.com/opendata` (Social Bicycles), GBFS 1.0 | None stated, on the feed or the site that links it. The share is named. Its server's clock was 33 minutes slow on 27 December 2026 and is read as Hamilton's |
| BCycle, in Salt Lake City and Ogden (GREENbike) and in Boulder, Longmont, Superior and Westminster (Boulder BCycle) | `gbfs.bcycle.com`, GBFS 1.1 | None stated, as Indianapolis's |
| MonaBike, Monaco | `monaco.publicbikesystem.net` (PBSC), GBFS 3.0 | None stated by the feed. Monaco's data portal keeps its own tables of the stations restricted: they are not used. The Compagnie des Autobus de Monaco, which runs it, is named |
