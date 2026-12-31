# Canadian scooter feeds

Verified 14 October 2026. Canada's feeds are Bird's (`mds.bird.co`) and
Lime's (`data.lime.bike`): 14 feeds in 14 towns of four provinces, three of
them, Calgary, Edmonton and Ottawa, with both. Thirteen of the feeds are
in [MobilityData's GBFS registry](https://github.com/MobilityData/gbfs/blob/master/systems.csv);
Bird Windsor is not, and answers at the address Bird uses for its other towns,
with the slug `windsor-on`. Every feed was polled 52 times on 14 October,
Eastern time: from 11:00 to 11:15 every five minutes and on to 13:02 every
quarter of an hour, from 16:16 to 19:33 every five minutes, with two breaks
of 11 and 16 minutes, and three more times from 21:23 to 21:33, five minutes
apart, before the commit. Alberta is two hours behind, British Columbia
three. Every feed URL is https, on the discovery's origin and under its
directory. No account credentials or private
rider APIs are used by those GBFS feeds. The later MoVe, Lime and Bird
supplements below use their authorized rider maps. The catalog is
[`canadian-scooter-feeds.json`](../data/canadian-scooter-feeds.json); what is
left out, and when to look again, is in [Coverage gaps](coverage-gaps.md).

## MoVe supplement — 24 October 2026

MoVe's authenticated ATOM map adds Fredericton, Moncton and Saint John,
New Brunswick. One complete collector read returned 337 available scooters
(73, 146 and 118 respectively), all with battery charge. Ten scooters
changed position by at least 20 metres across thirteen map checks, with
movement in every city. One shared account-wide read supplies three
reviewed city areas. No MoVe scooters in Halifax or Dartmouth were observed;
its store listing is not the live fleet's location. Credentials stay in
the cache's private ATOM volume. See the
[protocol and live evidence](move-app-map.md).

## Lime supplement — 26 October 2026

Lime publishes no feed for seven of its Canadian markets, so its
authenticated rider map supplies them, each market whole after a clean
full-area audit on the evening of 25 October 2026, local time: Laval (502
scooters), Vaughan (415, beside Bird's), Ajax (322), Richmond (191),
Coquitlam (181), Montréal's Parc Jean-Drapeau (147) and Port Moody (118),
every stationary reference found. Montréal doesn't allow shared scooters in
its streets; Lime's ride on Île Sainte-Hélène and Île Notre-Dame, under the
[agreement the Société du parc Jean-Drapeau signed in 2024](https://www.newswire.ca/news-releases/media-advisory-sustainable-mobility-jean-drapeau-park-signs-agreement-with-lime-and-unveils-an-enhanced-electric-scooter-offer-for-summer-2024-877224244.html),
and the map lists them under Montréal, which search also finds as Parc
Jean-Drapeau. Lime's New Westminster and Victoria regions held no scooter:
it rents only e-bikes in both. See
[the Lime guide](lime-app-map.md#every-market-the-map-lists-october-2026).

Its former Neuron towns followed on 27 October 2026, each after a clean
full-area audit that afternoon, local time: Waterloo Region (461 scooters),
Red Deer (246), Saskatoon (199), Regina (177), Blackfalds (12) and Lacombe
(10). Lime's locations page names none of them: reading its map at each
town's centre found their regions. Waterloo Region's one zone covers
Kitchener, Waterloo and Cambridge, so the map lists it once, under the
region's name, and search finds it by each city's. Red Deer's and
Saskatoon's by-laws set their winters ([below](#winter)); no town sets
hours. Lime's Toronto region holds only a dogfooding zone and a feature
test, as Toronto bans shared scooters, and its Oshawa zone held no scooter
near its centre.

## Bird supplement — 28 October 2026

Bird publishes no feed for fourteen of its Canadian towns, so its rider map,
signed in, supplies them: each of Bird's operating areas is swept whole, a
request every 30 seconds for all of Bird's areas, and once a day while
nobody looks ([Bird's rider app](bird-app-map.md)). Swept on 27 October 2026,
from the afternoon in British Columbia and Alberta to the evening in
Ontario: Lethbridge (212 scooters), Kamloops (158), Brampton (135), Oshawa
(117), Mississauga (103, beside Lime's), Vernon (101), Cochrane (69), Spruce
Grove (50), Okotoks (47), Medicine Hat (44), St. Albert (38, beside Lime's),
Penticton (26) and Cranbrook (19). Spruce Grove's area also covers Stony
Plain, so the map lists it once, under Spruce Grove, and search finds it by
Stony Plain too. Cranbrook keeps Alberta's time, as the East Kootenay does.
Pickering followed on 1 November 2026, with 36 scooters in the town's south,
when its area, 29 km across, was first swept whole. Bird's areas in Airdrie
and Chestermere, swept whole that day, held no scooter, and Vancouver's two
and Montréal's none either; its map shows no area in Laval, Red Deer or Regina.
Bird Canada's list of its towns names none of Airdrie, Chestermere, Laval,
Red Deer or Regina. Penticton's and Pickering's seasons end on 31 October, so
their areas pause from 1 November ([Winter](#winter)).

The original GBFS audit follows.

| Operator | Town | Province | Available scooters, last poll (lowest–highest) |
| --- | --- | --- | ---: |
| Bird | Calgary | AB | 947 (909–992) |
| Bird | Edmonton | AB | 809 (787–827) |
| Bird | Leduc | AB | 34 (32–45) |
| Bird | Halifax | NS | 484 (475–492) |
| Bird | Hamilton | ON | 515 (515–557) |
| Bird | Ottawa | ON | 464 (456–495) |
| Bird | Vaughan | ON | 70 (67–74) |
| Bird | Windsor | ON | 218 (177–230) |
| Lime | Calgary | AB | 845 (839–870) |
| Lime | Airdrie | AB | 195 (195–210) |
| Lime | Edmonton | AB | 1,494 (1,447–1,498) |
| Lime | St. Albert | AB | 172 (170–174) |
| Lime | Beaumont | AB | 79 (77–80) |
| Lime | Kelowna | BC | 723 (706–743) |
| Lime | Vancouver | BC | 1,004 (1,004–1,212) |
| Lime | Mississauga | ON | 461 (449–466) |
| Lime | Ottawa | ON | 424 (420–449) |

In the last poll, Bird had 3,541 available scooters and Lime 5,397. Both
renew their ids (Bird at every request, Lime every 10 to 15 minutes), so rides
were counted by position: a scooter with no other within 100 m in the next
poll left; one with none in the previous poll arrived. Every town had rides.
Lime's Edmonton had the most, 462 scooters leaving and 475 arriving; Calgary's
Bird 260 and 317. The four smallest towns were followed one scooter at a
time. Leduc had about 20 departures and as many arrivals, two scooters often
riding together, and St. Albert about ten, among them a scooter that left
with 8,304 m of range and stood 1.5 km away with 5,681 m. Beaumont had two
rides, each a scooter gone and one with 1.3 to 2.6 km less range turning up
0.7 to 1.2 km away, and two charged scooters put out. Vaughan was the
quietest: two departures and three arrivals in the day, one of them a charged
scooter put out. Each of the four has more than 30 available scooters and
riders on them, so all four stay.

## Towns and provinces

Each town is named with its province, "Ottawa, ON", as in the United States,
and its id has it too: `ca:on:Ottawa`. Zoomed out, the map shows a total per
province with scooters, and further out one for Canada, inland in Manitoba's
Interlake near Fisher Branch, about the middle of the band of cities from
Vancouver to Halifax and north of the United States' total. All thirteen
provinces and territories are listed in
[`countries.json`](../data/countries.json), with their names in the app's nine
languages where they differ, from Wikipedia's article titles: Colombie-Britannique,
Nouvelle-Écosse, Terre-Neuve-et-Labrador, Neufundland und Labrador. The German
Wikipedia keeps British Columbia, Nova Scotia and Prince Edward Island in
English, and so does the map. Each province's total stands where its scooters
are, or, with none yet, where its people live: Alberta's near Red Deer,
between Calgary and Edmonton, British Columbia's near Merritt, between
Vancouver and Kelowna, Ontario's at Peterborough, between Hamilton and Ottawa,
Nova Scotia's between Halifax and Truro.

**One feed, several towns.** Lime bought Neuron on 3 July 2026 and took over
its towns into its own feeds: Lime's Calgary feed holds Airdrie's scooters, and
its Edmonton feed those of St. Albert and Beaumont. Each is an area of its own
in the catalog, so it is searched, counted and named apart. Every scooter of
the polls stood inside the municipal boundary of the town it counts under
(OpenStreetMap, read through Nominatim). Bird's Halifax feed covers the whole
regional municipality's pilot, Dartmouth included, and Bird's Windsor feed
reaches Tecumseh: none of the polls had a scooter east of Windsor's boundary,
but the zone covers Tecumseh, and Bird names it as one of its towns.

**Search** finds Halifax as Dartmouth, Halifax Regional Municipality and HRM,
Windsor as Tecumseh, and St. Albert as Saint-Albert or St Albert. A province's
code or name typed after a town, in any of the app's languages, says which one
is meant: "Ottawa ON", "Vancouver Colombie-Britannique", "Halifax
Nouvelle-Écosse". Canada is found as Canada and Kanada.

## Data handling

- **Bounds.** Bird publishes its zones. Each Bird town's bounds are its main
  zone, the one where rides may start and end (Calgary 163 km², Edmonton 274,
  Halifax 110, Hamilton 92, Leduc 34, Ottawa 32, Vaughan 106, Windsor 114),
  plus 1 km on every side. Its smaller zones inside it are parking spots and
  no-ride areas. Outside it are only Bird's two small Ottawa zones at
  45.26° N 75.70° W and 45.35° N 75.83° W, and two zones at York University,
  in Toronto, which Vaughan's bounds mostly take in; no scooter of the polls
  stood in any of them. Lime publishes no zones, so each Lime town's bounds
  are where its scooters stood over every poll, plus 1 km. Of the 486,000
  scooter positions in the 52 polls, available or not, none stood outside its
  town's bounds.
- **Freshness.** Bird's feeds were 4 to 64 seconds old when polled, and
  Lime's were made at the request. Bird stamps each scooter with
  `last_reported`: the median scooter had reported 1 to 3 minutes before the
  feed, and one to two in Hamilton, Ottawa and Windsor more than 15 minutes
  before. Lime's `last_reported` is the same for every scooter of a feed,
  within a minute of the feed's own time, so it says nothing about the
  scooter.
- **Vehicle types.** Every Bird feed declares one electric scooter type and
  one e-bike type, and e-bikes stood in Calgary, Edmonton, Halifax, Vaughan
  and Windsor. Lime declares two scooter types, with 24,140 m and 40,233 m of
  range (15 and 25 miles), and two bicycle types; e-bikes stood in Calgary,
  Edmonton, Kelowna and Mississauga. The map shows the scooters only.
- **Prices:** none. Bird's pricing feed lists no plan, and Lime publishes no
  pricing feed, so the card shows no price; nothing is invented.
- **Battery and range.** Bird gives the charge (`current_fuel_percent`) and a
  range; about a third of its ranges are above the 24,000 m its vehicle type
  says is the most, up to 43,803 m, and are shown as given. Lime gives range
  only, so its scooters show their range and no battery level.
- **Rental links.** Neither publishes a link per scooter, so the card opens
  the operator's app. Bird's `system_information` gives
  `bird://charger-onboarding`, Bird's sign-up for chargers, as its Android
  app's address; the map never opens it, in any country.
- **Time zones.** The app never reads a feed's `timezone`. Bird gives
  `Canada/Central` for Calgary, which is on Mountain time, `Canada/Eastern`
  for Halifax, on Atlantic time, `America/Detroit` for Windsor, and older names
  elsewhere (`Canada/Mountain` for Leduc, `Canada/Eastern` for Vaughan). Each
  town in the catalog says its own: `America/Edmonton`, `America/Vancouver`,
  `America/Toronto` or `America/Halifax`.

## Empty feeds

When Bird has no scooter out in a town, out of season or on a snow day, its
feed lists no vehicle and gives a time of 0 (`"last_updated": 0`), as
Saskatoon, Ajax and Surrey did on 14 October. Such a feed is read as an empty
town: the map shows no scooter there and doesn't say that Bird has stopped
sharing data, and the scooter cache leaves the feed out of its feed states, so
the feed-stopped alert stays quiet. A Bird feed with a time of 0 that lists
any vehicle, or an empty one that is out of date, still fails. The recheck
command below lists an empty Bird feed as failed, its time being out of date;
the weekly catalog check fails only on feeds that are gone. Lime's feeds
keep their time when empty, so an empty Lime town is simply empty. In
Mississauga, Lime keeps e-bikes out over the winter and takes the scooters in,
so its feed then lists e-bikes only and the map shows no scooter there. The
"feed empty" alert counts scooters, so it fires three days later: on 16
December 2026, silenced until 1 May 2027 (docs/coverage-gaps.md).

## Winter

Ottawa, Moncton, Laval, Red Deer and Saskatoon set their seasons by a standing rule. Ottawa's seasonal window in the
catalog runs from 16 November until 30 April, Toronto time, for both Bird and
Lime. Council's report ACS2025-PDB-TP-0002 of 16 April 2025
([eScribe](https://pub-ottawa.escribemeetings.com/filestream.ashx?DocumentId=232935))
set the seasons of 2026 to 2029 at "approximately April 30 to November 15,
weather permitting", and the city's
[reports page](https://ottawa.ca/en/parking-roads-and-travel/e-scooters/e-scooter-pilot-program-reports)
says "The 2026 shared e-scooter season is set to launch in late April and will
run until November 15 (weather permitting)". In that window the map says the
scooters are back in April, in the app's language, and the feeds' alerts are
muted.

Moncton's by-law L-926 on shared micromobility, passed on 17 August 2026
([PDF](https://www.moncton.ca/sites/default/files/document/l-926_shared_micromobility_licencing.pdf)),
says in 7(2) that operators start on a date the chief administrative officer
sets, "not later than April 16", and "shall cease their operations on
November 15". The catalog pauses the Moncton area of MoVe's New Brunswick feed
from 15 November until 16 April, Moncton time, so the map says the scooters
are back in April. The feed also covers Fredericton and Saint John, which set
no season, so it is not paused and its alerts stay on. The by-law sets no
hours.

Laval's by-law L-13007 defines the season as "la période qui s'étend du 15
avril au 15 novembre d'une année"; the city's link to it
([PDF](https://www.laval.ca/wp-content/uploads/2024/12/reglement-l-13007.pdf))
answered 404 on 26 October 2026, and the by-law was read from a search
engine's copy. The catalog pauses Lime's Laval market from 16 November until
15 April, Toronto time, so the map says the scooters are back in April. The
city's 2026 permit form allows scooters "uniquement du 15 avril 2026 au 14
novembre 2026"
([PDF](https://www.laval.ca/wp-content/uploads/2026/04/permis-exploitation-trottinettes-formulaire-2026.pdf)),
a day short of the by-law, and an amending by-law of 2025, L-13130, wasn't
read: check both when the scooters come back in April 2027.

Leduc publishes no season, but Bird took its scooters in on 20 and 21 October
2026: the feed held 26 to 28 available scooters until the afternoon of the
20th, Edmonton time, 17 to 19 from then through the 21st, and none from 20:30
that evening (02:30 UTC on the 22nd, the scooter cache's counts). From then it lists no
vehicle, with `last_updated` 0. So that "feed empty" doesn't report it, the
catalog pauses Leduc from 22 October until 1 May, Edmonton time: the map says
the scooters are back in May, the alerts are muted, and the recheck command
below, as the weekly catalog check, lists the feed as paused. Bird's
[release of 4 May 2022](https://www.businesswire.com/news/home/20220504005452/en/More-Cities-in-Alberta-Adopt-Micromobility-Leduc-Medicine-Hat-and-St.-Albert-Welcome-Bird-Canada-e-Scooters)
had Leduc "kicking off the scooting season in the coming weeks"; the window's
dates are 2026's, so check in late April 2027 when the scooters come back
([coverage gaps](coverage-gaps.md)).

Spruce Grove and Stony Plain publish no season either, and Bird took its
scooters in on 28 October 2026: its rider map's area held 49 until that
evening's sweep, Edmonton time, 2 then, 1 the next morning and none from the
evening of the 29th. So the catalog pauses it from 29 October until 1 May,
Edmonton time, as Leduc, Bird's other town near Edmonton: check in late April
2027 when the scooters come back.

Calgary allows scooters year-round (below), but Bird took its in on 22
November 2026: its feed froze on one scooter at 06:23 that morning, Calgary
time, listed none from that evening, with `last_updated` 0, and froze on one
again on the evening of the 23rd. So that neither reports it, the catalog
pauses Bird's Calgary from 22 November until the streets are clear, Edmonton
time, its alerts muted until 1 May at the latest. Check when Bird's scooters
come back. Lime took its scooters in over December, 37 on the 22nd, 4 on the 27th
and none, in Airdrie either, from the 28th: paused the same way from that day.
Neither the city nor Lime has written that the programme stops for the winter.

Penticton publishes no season either, but the city's
[notice of 23 October 2026](https://www.penticton.ca/city-hall/news-alerts/seasonal-shutdown-citys-e-scooter-and-e-bike-service)
says its "shared e-scooter and e-bike service will conclude its first season
on October 31, 2026", every Bird scooter gone by 2 November. So that "feed
empty" doesn't report it, the catalog pauses Bird's Penticton area from 1
November until 1 April, Vancouver time: the scooters came out on 30 March
2026, and the city's agreement with Bird runs from 1 April 2026 to April 2028
(council report of 20 January 2026). The window's dates are this winter's,
so check in March 2027.

Medicine Hat's bylaws set no dates, but Bird stores its scooters there each
winter and brings them back in April; they left on 1 November in 2024. In
2026 its rider map's area held 36 on 30 October, 24 that evening, 12 from
the morning of 31 October and 1 from the morning of 1 November, Edmonton
time. So the
catalog pauses it from 1 November until 1 April, Edmonton time: check in
late March 2027.

Waterloo Region's [program page](https://www.engagewr.ca/shared-micromobility-program)
gives the season as "between April and October", with no dates. Lime took
its scooters in on 1 November 2026: its rider map held about 470 there in
17 groups that morning, and 16 of the groups read none in the sweeps
from 15:30 to 20:00 that afternoon and evening, Toronto time (the last
group's 17 positions were older). So the catalog pauses Lime's Waterloo
Region market from 1 November until 1 April, Toronto time (the pause is in
`data/lime-app-regions.json`, which writes the catalog's Lime entries):
check in late March 2027.

Cochrane, Cranbrook and Okotoks set no dates (below), and Bird took its
scooters in from all three at once: on 1 November 2026 their rider-map areas
held 54, 23 and 21, and none in the sweeps of the afternoon of 2 November,
Edmonton time. So the catalog pauses each from 2 November until 1 April,
Edmonton time (Cranbrook keeps Alberta's clock): Cranbrook's season began on
1 April in 2026 and Okotoks's runs "from April to October". Cochrane gives no
date for their return, so check all three in late March 2027.

Pickering's [pilot page](https://www.pickering.ca/property-roads-safety/parking-roads-and-driveways/shared-e-scooter-pilot-program/)
says it runs "annually from April through the end of October (weather
permitting)", with rentals from 1 April in 2026, so the catalog pauses Bird's
Pickering area from 1 November until 1 April, Toronto time. Bird still listed
36 scooters there on the afternoon of 1 November: they stay on the map until
they are collected.

Red Deer's Business Licence Bylaw 3609/2018 has operators "Remove E-scooters
from the City between November 1 and March 15 each year" (Schedule J, 2(f),
[consolidated 5 September 2025](https://www.reddeer.ca/media/reddeerca/city-government/bylaws/Business-Licence-Bylaw-3609-2018.pdf)),
and the city's 2026
[licence agreement](https://www.reddeer.ca/media/reddeerca/city-government/plans-and-projects/E-scooter-Licensing-Agreement.pdf)
sets the season "from March 16 to October 31". The catalog pauses Lime's Red
Deer market from 1 November until 16 March, Edmonton time, so the map says
the scooters are back in March. Lime only took over in October 2026: the
city's [program page](https://www.reddeer.ca/escooter), changed 21 October,
says it "has finalized an agreement with Lime e-mobility". Lacombe and
Blackfalds, in the same Lime region, publish no season: their markets are
paused from 29 October 2026, their first day without a scooter, until the
streets are clear.

Saskatoon's Traffic Bylaw 7200 sets each permit's fee by the scooters "able
to operate within the City between April 15 and October 31" (Schedule 19,
[consolidated to 17 December 2025](https://www.saskatoon.ca/sites/default/files/media/documents/7200.pdf)),
and leaves the season to the permit, which isn't published. The catalog
pauses Lime's Saskatoon market from 1 November until 15 April, Regina time,
which keeps standard time all year. In 2026 the scooters came back on 5 May
([city news](https://www.saskatoon.ca/news-releases/shared-e-scooters-return-2026-season)),
so "feed empty" may report the market in late April 2027: move `until` then
if the city announces a later start.

Vaughan, Windsor and Oshawa emptied together in the first days of November
2026, and each stops for the winter (below). In Vaughan, Lime's rider map
held about 375 scooters on 1 November and 300 on 2 November, and Bird's feed
27; both fell in the morning of 3 November, Lime's to none that evening and
Bird's to one, gone by the 5th. The city paused rentals from 1 November 2025
until 1 May 2026, and a search reading its pilot page on 6 November 2026 gave
a pause "as of Nov. 1, 2026", which the page, refusing automated reads, did
not confirm. So the catalog pauses Lime's Vaughan market and Bird's feed from
1 November until 1 May, Toronto time: check in late April 2027, as the pilot
ends in June 2027. Windsor's page gives the season as "between April and
October", the rule Waterloo Region's pause follows, and Bird's feed fell from
220 on 31 October to none by 4 November, so the catalog pauses it from 1
November until 1 April. Oshawa's
[page](https://www.oshawa.ca/escooters) says "As of Nov. 2, Oshawa's
ride-sharing program offered through third-party vendor Bird Canada has
paused for the cold, snowy months. The ride-sharing pilot program will return
in spring 2027"; its rider-map area held 124 on 1 November and none from 4
November. The catalog pauses it from 2 November until 1 April, Toronto time,
when the city's spring notice brought the scooters back: check in late March
2027. Brampton's area followed: Bird's rider map held 103 there on 1
November, 56 on 2 and 3 November, 7 on 5 November and none from the evening
of 6 November. The city sets the season each year (1 April to 16 November in
2025) and gave 2026's, which opened on 1 April, no end, so the catalog pauses
it from 7 November until 1 April, Toronto time, the day the 2026 season
opened: check in late March 2027 for the city's 2027 dates.

Elsewhere the winter stop is announced each year, or is the operator's own.
Since 22 December 2026 the catalog pauses those feeds too, from the first day
each listed no scooter until the streets are clear: Bird's Lethbridge,
Hamilton, St. Albert, Edmonton, Kamloops and Mississauga, and Lime's Blackfalds,
Lacombe, Ajax, Regina, Mississauga and Edmonton (with St. Albert and Beaumont),
and Montréal's Parc Jean-Drapeau until 15 April (each day in [coverage
gaps](coverage-gaps.md#dates-to-check-again), Winter breaks of 2026). Halifax
is not paused, as its council has yet to decide whether scooters come back.
What each town says of its season:

- **Mississauga:** "e-scooters retire for the winter months and return in the
  spring", with no dates; they returned on 22 April 2026
  ([city news, 22 April 2026](https://www.mississauga.ca/city-of-mississauga-news/news/city-e-scooters-program-relaunch-for-the-2026-season/)).
- **Halifax:** paused on 15 December 2025, "weather dependent"
  ([city news, 5 December 2025](https://www.halifax.ca/home/news/winter-pause-shared-micromobility-e-scooter-e-bike-pilot-program)),
  back on 16 March 2026. The pilot ended on 30 November 2026, and the council
  decides early in 2027 whether shared scooters come back ([The
  Laker](https://thelaker.ca/shared-micromobility-pilot-project-concludes-as-shared-e-scooters-and-e-bikes-removed-for-winter/)).
- **Vaughan:** rentals paused from 1 November 2025 "until Spring 2026" and
  were back on 1 May 2026, by the city's pilot page; the pilot runs from June
  2025 to June 2027, with Bird and Lime. Paused from 1 November 2026
  (above).
- **Parc Jean-Drapeau:** the park sets each season on its page. It ended on
  15 November in 2023, 2024 and 2025, and the 2026 calendar runs from 15
  April to 15 November.
- **Ajax:** Lime's contract runs to 31 December 2027 and the by-law, 87-2024,
  sets no season.
- **Regina:** the city's
  [page](https://regina.ca/transportation-roads-parking/walking-cycling/e-scooters)
  says the program "runs seasonally, usually between May and October, weather
  permitting".
- **Waterloo Region:** the Region's
  [program page](https://www.engagewr.ca/shared-micromobility-program) says
  "between April and October" each year, with no dates. Lime took over
  Neuron's agreement, which ran "through to October 2026"
  ([Region and cities, 3 July 2026](https://www.waterloo.ca/news/posts/region-and-cities-will-work-with-lime-on-deployment-of-lime-vehicles/)),
  and the program renews each year until November 2029. Paused from 1
  November 2026 (above).
- **Lacombe** and **Blackfalds** publish no season.
- **Windsor:** the city's page says "between April and October"; its 2023
  report says Bird doesn't run in winter by its own choice, and the 2026
  contract reportedly runs from February to November. Paused from 1 November
  2026 (above).
- **Beaumont:** the scooters were removed on 15 November 2025; the pilot runs
  "until the end of October 2026", and Lime's licence to the end of 2026
  ([town page](https://www.beaumont.ab.ca/recreation-activities/outdoor-spaces/e-scooters/)).
- **Kamloops:** "The program will operate annually from March to November,
  weather and safe riding conditions permitting", the scooters stored by 1
  December ([city FAQ](https://www.kamloops.ca/node/11434)); the city's
  manager told a committee on 11 May 2026 that its agreement with Bird, which
  isn't published, runs until 1 November.
- **Cranbrook:** "2026 Scooter season begins April 1, 2026, and will run
  through the fall of 2026"
  ([city page](https://cranbrook.ca/our-city/city-departments/public-works/e-scooter-pilot-program/));
  the 2024 and 2025 seasons ended on 1 November. Paused from 2 November 2026
  (above).
- **Okotoks:** "A typical e-Scooter season runs from April to October,
  weather permitting", and on 14 October 2026 the town's
  [page](https://www.okotoks.ca/your-community/living-okotoks/shared-e-scooters)
  said the scooters "will soon be removed for the season". Paused from 2
  November 2026 (above).
- **Medicine Hat:** Bird stores its scooters for the winter and brings them
  back in April, by its own choice; they left on 1 November in 2024. The
  bylaws set no dates. Paused from 1 November 2026 (above).
- **Brampton** set its seasons each year: 1 May to 30 November in 2024, 1
  April to 16 November in 2025; the 2026 season opened on 1 April with no
  end date (paused from 7 November 2026, above). **Oshawa**'s ran from April to 1 December in 2023 and 2024, and
  Bird "paused for the cold, snowy months" in 2025 and again from 2 November
  2026 (paused, above).
- **Cochrane** runs "through the warmer months, weather permitting" (paused
  from 2 November 2026, above);
  **Vernon** ran from March to October in 2025, and its contract starts the
  season "as early as March 3"
  ([City of Vernon](https://www.vernon.ca/node/872321)): paused from 19
  November 2026, when Bird took its scooters in, until 15 March; **Lethbridge**'s pilot had an
  "Option for year-round operation"; **Spruce Grove** and **Stony Plain**
  publish no season (paused from 29 October 2026, above).
- **Calgary** offers scooters "year-round"
  ([info sheet](https://www.calgary.ca/content/dam/www/uep/esm/publishingimages/electric-mobility/electric-micromobility-info-sheet.pdf)),
  but Bird took its in on 22 November 2026 (paused, above);
  **Edmonton**, **Hamilton**, **St. Albert**, **Airdrie**, **Kelowna**,
  **Vancouver**, **Richmond**, **Coquitlam** and **Port Moody** publish no
  season.

## Night bans

Pickering is the one covered Canadian town that bans renting at night.
With Parc Jean-Drapeau, whose rule is the park's own, it is a Canadian entry
in [`rental-curfews.json`](../data/rental-curfews.json).

- **Pickering:** "daily hours of operation from 6:00 am to 11:00 pm", and "all
  e-scooters will be remotely deactivated at 10:45 pm each night" until 06:00
  ([pilot page](https://www.pickering.ca/property-roads-safety/parking-roads-and-driveways/shared-e-scooter-pilot-program/),
  read on 1 November 2026). The map says renting is closed from 22:45,
  Toronto time, inside the city's boundary from OpenStreetMap.

- **Parc Jean-Drapeau:** "Les trottinettes électriques peuvent être utilisées
  entre 6 h et 23 h, tous les jours", and not outside the park
  ([park page](https://www.parcjeandrapeau.com/fr/trottinettes-electriques-au-parc-jean-drapeau-montreal/),
  read on 26 October 2026, with the same hours in 2024 and 2025). The ban
  covers both islands, from OpenStreetMap's outline of the park, each piece
  under the square kilometre other towns' outlines keep, so the map says
  renting there is closed from 23:00 until 06:00, Montréal time.

- **Ottawa** rents scooters 24 hours a day since 2025. The 2025 season page
  said: "Making shared e-scooters available to rent 24 hours per day
  throughout the deployment area, with some exceptions such as the ByWard
  Market which will maintain no-ride hours between 11 pm and 5 am". The
  council report above recommended "that the operating hours be extended to
  24/7 moving forward". The city's current
  [rules page](https://ottawa.ca/en/parking-roads-and-travel/e-scooters/e-scooter-rules-and-safety-requirements),
  read with headless Chromium on 14 October 2026, gives no hours. The ByWard
  Market's no-ride hours are a zone rule, not a ban on renting. The 05:00 to
  01:00 hours search engines still show were those of the 2022 pilot.
- **Kelowna:** "They also cannot be ridden downtown after 10:30 pm"
  ([city page](https://www.kelowna.ca/roads-transportation/active-transportation/shared-bikes-and-e-scooters)),
  until 04:00 by the 2021 council report: a downtown zone, not a city-wide ban.
- **Windsor:** no city or Bird document sets night hours; Ottawa's report
  lists Windsor among the cities open 24/7. Bird locked its Windsor scooters
  from 23:00 to 05:00 by its own choice in 2021, and nothing says it still
  does.
- **Richmond:** no ban, but Lime planned in 2021 to collect its fleet each
  night between 21:00 and midnight, leaving a tenth out
  ([council report, 27 July 2021](https://www.richmond.ca/__shared/assets/10_E_Scooter_Pilot_Project_CNCL_09272159179.pdf)),
  so its night counts may be lower.
- **Laval** rented scooters "24 heures par jour, 7 jours par semaine" in 2024
  ([Courrier Laval](https://courrierlaval.com/?p=114191)).
- **Kamloops:** "Devices will be available for a minimum of 16 hours per day,
  with typical operating hours between 6:00 am and 10:00 pm"
  ([city FAQ](https://www.kamloops.ca/node/11434)): a floor, not a ban.
- **Cranbrook** has scooters "available 24/7" (council update of 24 March
  2025), and **Lethbridge** "24-hour operations" (committee slides of 1
  February 2024).
- **St. Albert:** Bird's and Lime's licence conditions keep scooters off the
  Farmers' Market area on Saturdays, a zone, not a ban.
- **Calgary, Edmonton, Hamilton, Halifax, Vancouver, Mississauga, Vaughan,
  Ajax, Coquitlam, Port Moody, Brampton, Oshawa, Medicine Hat, Cochrane,
  Okotoks, Spruce Grove, Vernon and Penticton** publish no night hours.

## Parking

- **Vancouver:** "riders must park at these stations to end their trips"
  ([city page](https://vancouver.ca/streets-transportation/shared-e-scooter-system.aspx)).
  Lime lists Vancouver's 245 stations as plain stations, without the marks
  GBFS has for parking, and publishes no zones, so the catalog says so of the
  feed (`"stationParking": true`): the map shows the stations that take
  returns, 235 on 14 October, as bays where a ride must end. Lime's other
  Canadian feeds list one station each, named after the town, which the map
  leaves out.
- **Halifax:** "You must park your Bird e-scooter or e-bike in a designated
  parking zone." Bird lists 707 bays, 696 of them where its zones say a ride
  must end in one.
- **Ottawa:** "You cannot end your trip outside of a designated parking area"
  ([city page](https://ottawa.ca/en/parking-roads-and-travel/e-scooters/parking-shared-e-scooter)).
  Bird lists 567 bays, all required. Lime publishes none, so the map shows no
  bay for Lime's Ottawa scooters; Lime's app shows its own.
- **Vaughan:** at "designated micromobility parking corrals", bike racks or
  spots in the operator's app. Bird lists 496 bays, all required.
- **Mississauga:** "Rental e-bikes or e-scooters must be returned to
  designated parking stations and parking areas" (a "Mandated Parking Only
  model"), but Lime's feed lists no station there, so the map can show none.
- **Edmonton** is free-floating, except in Mill Woods since 5 August 2026,
  where a ride must end in a designated area; Bird and Lime publish none.
  **Calgary**, **Kelowna**, **St. Albert**, **Beaumont**, **Airdrie** and
  **Leduc** are free-floating; in **Hamilton** a scooter is locked to a bike
  rack.

Bays show from zoom 16, as elsewhere.

## Licences

- **Bird:** its feeds' `license_url` is its 2018 GBFS Data License Agreement,
  a PDF that answers 404, as in Europe; the
  [archived copy](https://web.archive.org/web/20260516143232/https://www.bird.co/gbfs-data-license-agreement/)
  of its licence page allows display.
- **Lime:** its feeds' `license_url` is its
  [GBFS terms](https://www.li.me/legal/public-gbfs-terms), which allow public
  display where local law requires Lime to grant it. Whether a Canadian city
  requires it was not checked. It was decided on 13 October 2026 not to ask
  Lime or Bird for a written licence (see [Coverage gaps](coverage-gaps.md)).
- The map's credits name both under the GBFS line, beside the United States.

## Known gaps

- **Toronto** bans shared scooters, and **Montréal** allows them only on
  Parc Jean-Drapeau's islands (Lime's, above); **London, ON** opted out of
  the provincial pilot.
- **Bird**'s Kelowna, Saskatoon, Ajax and Surrey feeds were empty. Its rider
  map supplies fourteen towns with no feed (above); its Airdrie and
  Chestermere areas held no scooter, swept whole on 1 November 2026.
- **Neuron**'s Canadian feeds answered 404 after Lime bought it. On 6 November
  2026 seven answer again (`mds.neuron-mobility.com/<code>/gbfs/gbfs.json`),
  with two scooters at most: Ottawa (`yow`) 2, Calgary (`yyc`), Edmonton
  (`yeg`), Red Deer (`yqf`) and Saskatoon (`yxe`) 1 each, Lethbridge (`yql`)
  and Regina (`yqr`) none; Waterloo Region's (`ykf`) answers 401. The catalog
  holds none of them. Lime has no public feed yet for its other former Neuron
  towns, which its rider map supplies since 27 October 2026 (Saskatoon,
  Regina, Red Deer, Lacombe, Blackfalds, Waterloo Region). Its Red Deer region
  has no zone in Sylvan Lake.
- **MoVe** runs scooters in Halifax and Dartmouth (and has announced Moncton)
  on ATOM Mobility, `move-mobility.rideatom.com`, but its system id isn't
  public, so no feed was found (18 October 2026).
- Spin's feed host now answers with Bird's, Roll's doesn't answer, Link closed
  at the end of 2023, Hopr's certificate has expired and Zip's host doesn't
  resolve.
- **Bikes only:** BIXI, Bike Share Toronto, Mobi, Hamilton's SoBi, Locomotion,
  Lime Victoria, and Lime in New Westminster, which isn't in British
  Columbia's e-scooter pilot.

## Recheck

```bash
node scripts/check-french-feeds.mjs --countries=CA
```

The [catalog check workflow](../.github/workflows/catalog-check.yml) runs every
Monday and fails when an entry of a country's catalog is gone.
