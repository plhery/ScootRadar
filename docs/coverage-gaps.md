# Coverage gaps

What the map doesn't cover yet, why, and when to check again. Each covered
country's guide has the evidence and the details; this page lists every gap in
one place. Started 12 October 2026. Add to it when an audit leaves something
out, and remove an entry once it's added or settled for good.

## Lime operating areas added since 24 October 2026

The authenticated Lime adapter covers the complete published operating
polygons in Deva, České Budějovice, Querétaro, Naha, Doha, Santiago and Brisbane,
including their disconnected service areas, and since 25 October 2026 in
London, Birmingham, Coventry, Milton Keynes and Salford, in 39 German
markets, from Berlin and Munich to Waiblingen, in ten Italian ones, from
Roma and Milano to Rimini, in six Polish ones, from Warszawa to Wrocław, and
in five Austrian ones, from Wien to Wels, in Göteborg and Malmö, in
København and Odense, in Brno and Ostrava, in 15 Hungarian markets, from
Budapest to Szigetszentmiklós, in seven Romanian ones, from București to
Târgoviște, in Athens, Kifisia, Thessaloniki and Heraklion, in Antwerpen,
in Porto, Faro and Oeiras, and since 26 October 2026 in Tokyo and Yokohama,
in Port Phillip and, since 27 October, Canberra, in Auckland, Christchurch,
Hamilton, Wellington and Palmerston North, in Monterrey and Guadalupe, in
Ajax, Coquitlam, Laval, Montréal's Parc Jean-Drapeau, Port Moody, Richmond
and Vaughan, in 58 American towns, from Los Angeles and Austin to Milwaukee
and Tampa, in Ashdod and Eilat, in Dubai, Abu Dhabi and Al Ain, and since
27 October in Bergen, Viña del Mar, Saskatoon, Regina, Red Deer, Lacombe,
Blackfalds and Waterloo Region, and since 28 October in Feldkirchen bei Graz,
Klosterneuburg, Korneuburg, Chania, Érd, Százhalombatta, Diósd, Ragusa,
Marina di Ragusa, Ishigaki, North Ishigaki, San Marcos, UNC Charlotte,
Kloten, the first Swiss town read from it, and Sion, which no feed covers,
since 29 October in Farmington, Utah, and since 31 October in Zürich, Basel and
Uster while sharedmobility.ch lists no Lime there.
Kortrijk, Mechelen, Lucca, Volos and Keszthely held no Lime scooter near their
centres at midnight on 28 October, nor anywhere in their zones at midday:
dormant regions.
Farmington, Utah, showed 2 scooters in each of three audits and none to check
them against, and was added once a fourth found 5 and one to check. See
[the collection and validation evidence](lime-app-map.md#every-market-the-map-lists-october-2026).

## Found, not added yet

These feeds are public and were live when checked. Nothing blocks them except
the work.

None on 16 December 2026, since MOIN's five towns were added
([MOIN, December 2026](german-italian-scooter-feeds.md#moin-december-2026)).

## When a town or a share goes on the map

The user's rule since 27 December 2026 (Desk [863]):

- **A share of bikes** whose feed is public goes on when its town was asked for 10 times or more in a week, on three
  different days or more: one person looking round makes 100 requests in under an hour. The requests are those of
  `scootradar_town_requests_total` without our own checks (`agent!="unknown"`).
- **A town that isn't on the map** makes no such request, whoever lives there. It gets a look, for what could be shown
  there, when 10 different people opened ScootRadar from it in two weeks. The count is a query over the visits Umami
  holds already: the town Cloudflare gives a visit, and how many different visitors came from it. A visit counts when
  somebody was there, for 10 seconds or with a tap of their own: data centres open the map and leave at once. Nothing
  new is stored about anyone, and only the towns and their totals leave the database. The ScootRadar lane runs it on
  every second Monday from 11 January 2027 (`~/lane-notes/scootradar/towns-not-on-map/run.sh` on the Mac). A yes from
  the user comes before anything goes on. On 27 December 2026 no town reached the line: Naaldwijk's 11 visitors in the
  proposal were a data centre's and two people's.
- **Austin's CapMetro Bikeshare and the shares under the line wait.** The next look at coverage is in April 2027, when
  docked bikes are back from their winter break ("Dates to check again").

## Waiting on a decision

| What | Blocked on |
| --- | --- |
| **Dott official partner access** | The anonymous app map was authorized on 24 October 2026 and now covers 157 additional regions. Official GBFS credentials and redistribution permission can be requested through the [published GBFS contact](https://transportdata.be/fr/dataset/dott), dunya@ridedott.com (listing updated December 2024); support@ridedott.com can route a request to Partner Integrations. See [adapter evidence](dott-app-map.md) |
| **Voi official GBFS access** | The user authorized an authenticated rider-map adapter on 24 October 2026; it adds 72 regions, including 17 in the UK ([evidence](voi-app-map.md)). Official access is asked from nap@voiapp.io, under a [licence](https://www.voi.com/voi-licencing-agreement) that forbids storing the data, which the scooter cache does |
| **Rider sign-ins for six ATOM apps** | IslaRide (Tenerife), wer2 (Doha), Reby (Dakar), IZZY (Tashkent), Silk Road Samarkand and e-moob (Tamarindo) answer their map only to a signed-in rider, and each needs its own phone and SMS sign-in, as MoVe's did. On 25 October 2026 the user chose to leave them for another day. Reby also refused a sign-in from a Swiss IP (error `11-6`), and e-moob's Aruba fleet stays out, since Aruba banned e-scooters from public roads in July 2026. See [the apps](atom-operator-apps.md) |
| **Bird's rider app** | Since 28 October 2026 it supplies the areas where Bird or Spin publishes no feed, signed in, each area swept whole, at one request every 30 seconds for all of them: 37 since 3 November, 23 American ones, from Austin to Yonkers, 8 of them Spin's, and fourteen Canadian ones, from Lethbridge to Mississauga. Its map made up scooters twice on 27 October 2026, both times after about 200 requests, so the request limit, not published, is the constraint: the cache stays near half of it. On 1 and 2 November 2026 a search read the area list at every American town of 15,000 people or more and every Canadian one of 8,000, and swept whole each area a read at its centre couldn't clear: the 15 fleets found ridden went on the map on 3 November, Oklahoma City's, hardly ridden, came off, and 12 others with ten scooters or more barely moved and wait for spring. See [requests, limits and evidence](bird-app-map.md) |
| **Boulder's parking corrals** (Colorado) | The City of Boulder publishes its Lime Groves (parking corrals) and Lime zones in the `trans/LimeScooterLocations` map service on gis.bouldercolorado.gov, which holds proposed Groves beside the active ones. Since at least 29 October 2026 the server has answered scripts with HTTP 403 and a Cloudflare challenge, from Switzerland and from Germany, and no copy of the layer is on ArcGIS Online. The zones are drawn from Lime's public zone file instead, since 29 October 2026, with the user's leave (`DATA_SOURCES.md`); the corrals are not in that file, so the Mandatory Parking Zone, most of central Boulder, where a ride ends at one, is not drawn either. The City's 2023 PDF maps of Downtown and University Hill are pictures only |
| **Metro Bike Share** (Los Angeles) | Los Angeles's docked bike share, on BCycle's system as Indego, publishes GBFS 1.1 with no licence (`gbfs.bcycle.com/bcycle_lametro`): 1,528 bikes at 225 stations on 13 December 2026, from Santa Monica to downtown and North Hollywood. Los Angeles was asked for 231 times in the week to 13 December, and Santa Monica, where 4 of its stations held 58 bikes, 67 times; Culver City has none. The user said yes on 13 December 2026 (Desk [713]): its brand is in the provider catalog from that day, and its feed is on the map since 15 December 2026, once both apps' 1.5.10 carried the brand ([switched on](bikes-catalog-plan.md#then-the-eight-docked-shares-of-1510)) |
| **Docked bike shares whose brands the apps don't know** | Public and live on 13 December 2026, in towns asked for 10 times or more in the week to 13 December, with the requests: Malmö by Bike (Malmö, 85), 812 bikes at 95 of its 98 stations, read only through Urban Sharing's public GraphQL (`core.urbansharing.com`, system `bmo-malmo`), with no GBFS, so it needs a reader; Lundahoj (Lund, 37), JCDecaux's GBFS 3.0 under its open licence (`api.cyclocity.fr/contracts/lund`), 326 bikes at 25 stations; Le Vélo par TBM (Bordeaux, 36), 1,602 bikes, 602 of them electric, at 220 stations, from Bordeaux Métropole's keyless `ci_vcub_p` dataset under the Licence Ouverte, since its GBFS asks for a key, so it needs a reader too; Tugo (Tucson, 40), GBFS 3.0 at `tucson.publicbikesystem.net`, 240 bikes at 40 stations; Bublr (Milwaukee, 23), BCycle's GBFS 1.1 (`gbfs.bcycle.com/bcycle_bublr`), 749 bikes at 165 stations; and Careem BIKE (Dubai, 11), GBFS 3.0 at `careem.publicbikesystem.net`, 1,709 e-bikes at 227 stations, in Dubai only. Helsinki's city bikes (110; Fifteen's GBFS, ODbL) are closed from 1 November to 1 April, and Trondheim Bysykkel (12) listed no bike at its 75 stations, closed for the winter. The user said yes to all seven on 13 December 2026 (Desk [716]): their brands are in the provider catalog from that day, with readers for Malmö's and Bordeaux's station lists, and their feeds, with Metro Bike Share's, are on the map since 15 December 2026, once both apps' 1.5.10 carried the brands ([switched on](bikes-catalog-plan.md#then-the-eight-docked-shares-of-1510)) |
| **Bike brands the apps don't know, 23 December 2026** | Everything public and keyless found in the world that night that is not on the map: 16 brands in towns asked for ten times or more a week (on the map since that day: carvelo in Swiss towns, 1,027, StadtRAD Hamburg, 329, LastenVelo Freiburg, 126, esel.ac in Aachen, 115, BCycle in Indianapolis, Pick-e-Bike in Basel, WhiteBikes in Bratislava, Bleeper and Moby in Dublin, and Trondheim Bysykkel and Cyclocity in Vilnius, both on their winter break; left out for their terms or for bikes kept at companies: Austin, Long Beach, since added, Miami, Utrecht and Detroit), and 24 with at least 400 bikes, levélo in Marseille and Bizi in Zaragoza first. The user said yes to the 16 on 23 December, where the feed is offered openly, and is asked about the 24 (card 812) ([the batch](bikes-brands-batch.md)) |
| **Ryde's rider app** (64 towns in Sweden, Finland, Germany and Norway) | Ryde blocked the account and the address the Mac's [bridge](ryde-bridge.md) read its map with on 14 December 2026, and the user decided on 15 December to leave Ryde off (Desk [726]). Since then the map lists Ryde greyed in those towns, without a count, as no longer shown there ([`unsupported-providers.json`](../data/unsupported-providers.json)), and the towns where it ran alone, from Drammen and Umeå to Oulu, are no longer covered. Its public feeds (Entur's in Norway, Bergen's too since 26 December) are still read. It comes back only if the user signs the bridge in again, which needs a new Ryde account, and the steps of [Stopped since 14 December 2026](ryde-bridge.md#stopped-since-14-december-2026) are taken in reverse. The 1 May 2027 entries for Ryde's rider-map towns below were dropped: their feeds left the catalogs on 14 December, and their silences (`e7c2c394`, and the group silences of 1 December) match nothing until they end. |
| **NRW.Mobidrom** in North Rhine-Westphalia | Voi's 12 systems are on the map since 24 October 2026, read with the shared client login the datasets publish (see [the audit](german-italian-scooter-feeds.md#voi-in-north-rhine-westphalia-october-2026)). Lime's two systems (Essen, Dortmund; dl-de/by-2-0) answer, but NRW.Mobidrom updates them, with Bolt's four (Köln-Bonn, Düsseldorf-Mönchengladbach, Essen-Duisburg, Dortmund-Bochum; CC BY 4.0), about once an hour: at 13:52, 13:55, 14:12, 14:54 and 15:54 that day, while the map shows no position older than 15 minutes. Both operators' scooters there come from their rider maps since 25 October 2026, [Bolt's](bolt-app-map.md) and [Lime's](lime-app-map.md), so their NRW.Mobidrom feeds are not needed |

It was decided on 13 October 2026 not to ask Lime, Bird or Hopp for a written
licence, so their terms block nothing and their feeds stay on the map. For the
record:

- **Lime:** its [GBFS terms](https://www.li.me/legal/public-gbfs-terms) allow
  public display only where local law requires it.
- **Bird:** its licence page answers 404; the
  [archived copy](https://web.archive.org/web/20260516143232/https://www.bird.co/gbfs-data-license-agreement/)
  allows display.
- **Hopp:** its `license_url` points to its privacy policy, so it publishes no
  licence.

## City zone layers not drawn

A city's public zone layers are drawn, credited to the city, since 28 October
2026 (`DATA_SOURCES.md`). Found on 30 October 2026 and not drawn:

- **No longer held on their terms, but not drawn:** since 10 November 2026 a
  city's terms (personal or non-commercial use only, its written permission
  first) no longer hold its zone layers back, and those held for nothing else
  are drawn (DATA_SOURCES.md): Austin, Augsburg, Budapest, Denver, Düsseldorf,
  Kassel, Kraków, Le Chesnay-Rocquencourt, Leeds, Lisboa, Mülheim an der Ruhr,
  Nürnberg, Orlando, Phoenix, Plymouth, Roma, Stuttgart, the University of
  Florida and Vilnius. These stay out for what they hold. Tromsø kommune's
  only zone map is the one put out for consultation in February 2025, which
  caps the fleet at 2,500 where the rule adopted (FOR-2025-09-03-1800) sets
  2,000, so it may not be the zones in force. Kiel's 19 "E-Scooter
  Verbotszonen" are its Kieler Woche's event areas, where scooters may not be
  parked during the festival; its lasting no-parking zones are in the
  operators' apps alone. Oeiras's 200 or so Oeiras Move points, where a shared
  scooter's trip starts and ends, are a metadata record of its geoportal
  (data of April 2023) with no download. Bristol's only layer is the
  council's 212 proposed bays, consulted on until 31 October 2026 (the 55
  installed are not published); the West of England Combined Authority's
  geofence layer is a copy of Dott's, of July 2025. Albuquerque's stations, in
  the City's `STAPProject` layer (last edited 25 September 2025), are the same
  191 sites listed for Spin, Lime and Beam, with siting notes, but nothing
  saying which were built or are in use (Lime built 52); Lime's public zone
  file holds no parking pins (10 November 2026). Denver's 286 corrals
  permitted to the operators in 2021–25, which no field marks as still in
  place, and its downtown zone where a scooter is parked only in a corral, a
  layer that asks for a token, are left out too; so are Phoenix's 103 corrals
  added in the north since the pilot, not in its layer. Bergen kommune's four
  map services for its e-scooter zones answer "Token Required" (11 November
  2026), so the zones read on 29 October are kept until they open again or
  its map moves.
- **Only as PDF maps or map pictures:** Lahti's, from the micromobility licence in force
  since 1 January 2026 (urban environment committee, 16 December 2025, § 158;
  amended 17 February 2026): no-parking areas, the centre, where a scooter is
  parked only in one of about 100 marked places, no-riding areas and 15 km/h
  zones. The decision's annexes are georeferenced PDF maps marked "Ehdotus
  8.12.2025"; its terms say the zones in force are available as geodata, but
  neither the city's open data page nor its WFS holds them (30 October 2026).
  Jyväskylä's, from its micromobility permit conditions in force since 1 May
  2026 (parking places, no-parking and no-riding areas, 10–15 km/h areas),
  are drawn only in the city's [map viewer](https://kartta.jkl.fi/IMS/), all
  but the parking places as pictures; its open WFS (CC BY 4.0) holds none of
  them, and the conditions let the city give them to operators by WFS (§ 15).
  Kyoto Prefecture's ban on riding e-scooters onto the Kamo and Takano
  riverbanks (Kamogawa ordinance) is in scanned PDF maps, and the
  prefecture's [terms](https://www.pref.kyoto.jp/copyright.html) forbid reuse
  without permission; Kyoto City sets no scooter zones of its own.
  Uppsala's night slow area (10 km/h from 23:00 to 05:00) is a PDF annex to
  its permit conditions of 31 March 2026, and Tampere's centre, where a
  scooter is parked only in a marked box or rack (since 12 June 2024), and
  its slow area are PDF annexes to its micromobility permit. Charlotte's
  uptown area without sidewalk riding, and UNC Charlotte's wheels-free
  central campus (from fall 2026), are pictures only. Dresden's red zones,
  where a shared vehicle may not be parked (its sharing guidelines), are a PDF
  map of 22 December 2021 whose note allows electronic processing only with
  the city's written permission. Lübeck's 35 sharing stations in the old town
  and at the main station, outside which a ride there may not end, are site
  plans in a council report's PDF annex (VO/2025/14043, March 2025); the wider
  no-parking zones are a voluntary agreement between the operators, the city's
  transport company and the city. Mainz's 25 parking areas in the Altstadt and
  the Neustadt, outside which a hired scooter there may not be parked since
  1 March 2026 (a voluntary agreement for now), and its no-parking zones are
  two PDF maps with its press release of 27 February 2026. Stockholm's
  no-parking along all the city's quays and at 13 places, Gamla stan,
  Medborgarplatsen and Odenplan among them, is a picture on its
  [e-scooter page](https://trafik.stockholm/trafikregler/elsparkcyklar/)
  (2024); its 834 parking places are drawn since 31 October 2026. Rostock's
  no-parking zones (parks, the Warnow's banks, the pedestrian zones) are three
  PDF maps of July 2021; its 15 parking places are drawn since 31 October
  2026. Bielefeld's no-parking area is one PDF map of March 2025 (and a
  picture of it) on its [e-scooter page](https://www.bielefeld.de/e-scooter).
  Bern's zones where a scooter is neither ridden nor parked, and its busy
  squares where one is parked only under a parking concept, are JPEG annexes
  to its permit conditions of 3 July 2020; the city said in September 2023
  that they still cover large parts of the centre, and neither its open data
  nor its geoportal holds them. Nottingham's operational zones are one JPG map
  of March 2025 on Transport Nottingham's
  [trial page](https://www.transportnottingham.com/article/electric-scooter-rental-trial/);
  its about 300 mandatory parking places are in the operator's app alone.
  Kos's 30 parking points for e-scooters, where alone an operator's are left,
  are a table of approximate coordinates in its regulation of 24 June 2026
  ([ΑΔΑ Ψ6Ω1ΩΛΕ-Χ0Υ](https://diavgeia.gov.gr/doc/Ψ6Ω1ΩΛΕ-Χ0Υ)), in force
  once published in the Government Gazette, and its maps are pictures.
  Auckland's about 30 e-parking zones along Queen Street, where a scooter
  must be parked since 12 August 2024, are a picture on Auckland Transport's
  [page](https://haveyoursay.at.govt.nz/scooter-parking). Dubai's districts
  where e-scooters may ride are a picture on the
  [RTA's page](https://www.rta.ae/wps/portal/rta/ae/home/about-rta/escooter);
  its KML of cycle tracks holds no scooter rule, and the RTA's terms ask its
  consent for any use of its site's content. Hannover's zones where a scooter
  is not parked and no ride ends, set by a voluntary agreement with the
  operators (6 January 2023), are one scanned page, Anlage 1 of 16 April 2026,
  on its [e-scooter page](https://www.hannover.de/Service/Presse-Medien/Hannover.de/Aktuelles/Service-2019/E-Scooter-in-Hannover);
  its open data and geoportal hosts do not resolve. Napoli's historic centre,
  where a shared scooter is left only in an area set for it (its 2023 call
  for operators, art. 4 c. 7), is a PDF plan of 12 May 2020. Wuppertal's 11
  marked parking bays for e-scooters (report VO/1104/24, September 2024) are
  photos and maps in a PDF annex; its site and geoportal answer scripts with
  a Cloudflare challenge. Heidelberg's inner zone, where a shared scooter is
  parked only at a station under its concept of 14 November 2024, is in the
  council's PDF papers; its page's links to the zone map point at a file
  server inside the city's network, and its open data holds no zone layer.
  Chelmsford's no-ride, slow, no-parking and mandatory parking zones are a
  picture on [Essex Highways' trial page](https://essexhighways.org/e-scooters),
  of May 2025, before Voi took over the trial. Raleigh's mandatory parking
  zones, in force since September 2026 within 100 m of each finished corral
  (55% of those planned), are a picture on its
  [news page](https://raleighnc.gov/transportation/news/mandatory-parking-zones-shared-bikes-and-scooters);
  its corral layer on ArcGIS (`Micromobility_ArtCorrals_Public`, 58 corrals
  "current as of 3/3/2026") plans built and future corrals alike with nothing
  to tell them apart, states no licence and is not in its open data, and its
  no-riding and no-parking layer was drawn for its call for operators.
  Populus's map, beside the trip dashboard its page links, holds only Pullen
  Park and Glenwood South's mandatory zone, its corrals cut out: both drawn
  since 2 November 2026 (DATA_SOURCES.md), the other mandatory zones not.
  Fayetteville, Arkansas's only map is of its service area (2022), and the
  University of Arkansas's slow zones and corrals are PDFs (March 2023).
  Opfikon's parking, slow, no-parking and no-riding zones, beside Zürich
  Airport, under its rules for e-scooter sharing in force since 1 January
  2025, are a picture in a [PDF](https://www.opfikon.ch/_doc/7259647) of
  21 September 2026, and its site's terms ask for written consent before
  any of it is reproduced.
- **Not trusted:** Holon's 438 parking points, 214 of them marked done
  (`status1` מבוצעת), are in a layer anyone may edit.
- **Behind a block:** Köln's layers answer scripts with an anti-bot page,
  Tel Aviv-Yafo's only from Israel, Scottsdale's with a Cloudflare challenge,
  and Louisville's ask for a token. İstanbul's municipality's sites (its open
  data and maps, UKOME's decisions) don't answer from outside Turkey, and
  Southampton's site and open data answer scripts with an Incapsula
  challenge. San José's site and its open data answer
  scripts with 403, and Spokane's WheelShare page with an Incapsula
  challenge; neither city's ArcGIS Hub holds a scooter layer. Milwaukee's
  site and open data portal answer 403 from outside the United States
  (Cloudflare 1009), so the terms of its two corral layers (205 corrals
  installed in 2023–24, 59 in 2025; no licence stated) can't be read.
  Christchurch's and Wellington's councils' sites answer scripts with 403,
  and neither city's open data nor GIS holds a scooter zone layer (31 October
  2026). Tampa's map server answers only the United States, but its
  GeoHub's download of the same layer serves anywhere: its hubs and public
  bike racks are drawn since 31 October 2026, all but the six it marks
  secure. Its no-riding streets, the Riverwalk, Bayshore Boulevard and 7th
  Avenue in Ybor City, are text alone, and are drawn from OpenStreetMap's
  ways since 2 November 2026 (DATA_SOURCES.md); Hyde Park Village and
  Armature Works, named in April 2024 but not on the programme page, are
  not. Its virtual corrals are only in the operators' apps. Durham's and
  Newark's sites answer scripts with a Cloudflare challenge (Newark's open
  data, 1009, from outside the United States), and neither's GIS holds a
  scooter layer. Palmerston North's permit maps of August 2021 (its slow
  zones in the city centre and Memorial Park and the no-riding area at
  Victoria Esplanade) are an ArcGIS layer that asks for a login, and Dunedin's
  council site answers scripts with a Cloudflare challenge while its GIS
  holds no scooter layer. Ramat Gan's municipal GIS server doesn't answer
  scripts from Europe and its site serves an empty page; its ArcGIS Online
  account and data.gov.il hold no scooter layer. San Diego's scooter corral
  and geofence layers (`ScooterCorral_Public` on
  webmaps.sandiego.gov) time out, and Tempe's program pages answer scripts
  with 403 (Akamai); Tempe's open data has only Bird's zones, harvested from
  its GBFS. Marseille's sites answer scripts with a page asking for JavaScript and
  cookies; its scooter bays, set under its 2023 call for operators, reach
  them through Vianova's platform, and its open data holds only fleet and
  trip counts (31 October 2026).
- **Found, not added yet:** Malmö's centre, where a hired scooter is
  parked only in a mobility hub (since January 2024), and its 268 hubs are
  layers of the city's Stadsatlas WMS, linked from its
  [e-scooter page](https://malmo.se/Bo-och-leva/Stadsmiljo-och-trafik/Trafik/For-dig-som-cyklar/Elsparkcyklar.html),
  with no dataset and no terms; the city sells its map products. UT Austin's
  21 scooter parking areas and its 5 mph zones are a Google My Maps without
  date or terms, which lacks the walk-only core of the campus (from August
  2026). Tallinn's, the annexes of its regulation on renting out light
  vehicles (in force since 2025), are layers of the city's ArcGIS: the centre,
  where a scooter is parked only in an area the city sets, with 128 marked
  places (edited in July–September 2026), the Old Town's no-parking zone, and
  2,415 no-parking zones round junctions, stops, bridges and tunnels, and
  1,080 speed zones, those round schools and kindergartens on weekdays only:
  some 264,000 points in all, 190,000 of them the junctions'. The layers state
  no licence, and the city's site answers scripts with a Cloudflare challenge,
  so its terms can't be read; Estonia's Copyright Act leaves legal acts
  unprotected (§ 5). Warszawa's 133 parking zones for shared scooters
  ("strefy postoju", in Śródmieście, Żoliborz, Wola and Bielany, agreed with
  Bolt, Dott and Lime in May 2026) are 131 points of the city's map
  (`ROWERY_STOJAKI_HULAJNOGI_N` on mapa.um.warszawa.pl), whose
  reuse terms let anyone reuse them free, credited to the Urząd m.st.
  Warszawy with the data's date and the date it was fetched, but ask a reuser
  to tell the city by e-mail of any processing of them (clause 3e). Its
  no-riding and no-parking areas (Stare Miasto, Łazienki Królewskie and three
  parks) and its 12 km/h streets are drawn on OpenStreetMap's outlines and
  ways (DATA_SOURCES.md), but for Krakowskie Przedmieście and Nowy Świat, slow
  only when pedestrianised, at hours ZDM doesn't give, and the Vistula
  boulevards without a cycle path, whose stretches it doesn't name. Long Beach's parking drop
  zones, a policy on Populus's public map, are given to the operators alone
  (its rules, 3.2.1), so are not drawn; its other zones, Stavanger's and
  Nashville's, corrals included, are drawn since 1 November 2026
  (DATA_SOURCES.md).
- **Found, not added yet** (ArcGIS layers the script reads): Atlanta's
  downtown no-parking and slow zone (no City page describes it; Bird's own
  no-parking zone there is drawn), Pforzheim, Kerava (no City page found),
  Herzliya and Sandefjord. Atlanta's, Baltimore's and Columbus's corrals are
  drawn since 30 October 2026.
- **WFS, OGC API or GeoJSON, not added yet** (the script reads GeoJSON
  since 30 October 2026, when Basel's, Berlin's, Hamburg's, Helsinki's,
  München's, Münster's, Wien's and New York's were added): Lille's 680 places for e-scooters
  (Etalab 2.0), which the map already draws as Lime Lille's mandatory parking,
  from the same MEL dataset (`edpm_vae_libreservice`): as city zones they
  would be drawn twice. Brussels's dropzones, where shared bikes and scooters must
  park, are on Brussels Mobility's WFS (`bm_bike:dropzones_buffer` on
  data.mobility.brussels, CC0, updated daily): 2,266 circles, some 74,800
  points before simplifying, beside 2,374 points, 2,106 of them active.
  Shared scooters are banned there from 1 January 2027, so they would serve
  two months.
- **Old:** Detroit's 26 scooter access restrictions downtown (no access,
  10 mph, no parking, preferred parking; last edited May 2021; the current
  ones go to the operators on award), Saint Paul's 24 no-parking areas for
  2018's dockless bikes, and San Antonio's six prohibited areas (the River
  Walk, San Pedro Creek, La Villita, HemisFair, Main Plaza and Alamo Plaza;
  December 2018), whose open data portal answers 403 from outside the United
  States; its current no-parking areas are drawn from Populus's map since
  1 November 2026. Kołobrzeg's map annex to its agreement of June 2024 with
  TIER, Bolt and Lime (49 parking points, no riding in the centre and on the
  spa promenade, no parking in the centre), a Google My Maps map on a news
  page now in the City's archive: Dott runs there now, and whether the
  agreement still holds is unclear. Gainesville's micromobility map of May 2021 (32 no-riding, 5 slow
  and 4 special zones and 66 parking places), a Google My Maps map no City
  page links now; the City says its zones are in the operators' apps.
  Westminster's, Los Angeles's (2024),
  Portland's (2021), Bloomington, Indiana's 64 corrals and its downtown and
  Switchyard Park areas (December 2023), and Georgetown University's 66
  parking places and 5 no-riding areas on its campus, in DC's open data
  (December 2021).
- **No shared scooters there on the map:** Toulouse Métropole's 27 scooter
  parking places and Grand Paris Seine Ouest's 29, Meudon's among them (both
  Licence Ouverte, edited in late October 2026), as no source covers either. Grand Rapids's
  Shared Micromobility Program layers (no-operation and slow zones, Calvin
  University's), edited 30 October 2026, as Veo, its only operator, has no
  feed we know of. Drammen kommune's 75 no-parking zones, 6 slow zones (6 and
  10 km/h), 31 parking places and 2 no-riding areas (and 36 round schools on
  weekdays 07–17), on the
  [map](https://drammen-kommune.maps.arcgis.com/apps/instant/sidebar/index.html?appid=842ca8784e2947df959bd64bcc6e235e)
  its [page](https://www.drammen.kommune.no/tjenester/vei-trafikk-parkering/sykkeltilbud/)
  links (layers of November 2024, the map of June 2026), as Ryde's and Gogo's
  scooters there have no source (1 November 2026).
- **Vendor maps no city page links** (1 November 2026): the public policy
  maps on Populus of Chicago, Columbus, Saint Paul, Lincoln, Berkeley, Tampa,
  Knoxville, St. Petersburg, Lexington, Montgomery County, Indianapolis,
  Durham, Providence, Brampton, Calgary, Edmonton, Kelowna, Okotoks and
  Oshawa; Ottawa's page can't be read from here, and its policy adds nothing
  to the places drawn and Bird's stations. Tucson's is linked only in an
  addendum to its call for operators. San Diego's isn't public, nor Durham's
  zone page. No other city page found links a Nivel, Ride Report, Vianova or
  Passport zone map.
- **None published** (30 October 2026): Tulsa's rules (no riding on the
  pavement downtown inside the Inner Dispersal Loop, on Cherry Street and in
  Brookside; Revised Ordinances title 37, § 1101 C) are text alone, and
  neither the City's nor INCOG's ArcGIS holds a scooter layer. Ashdod's GIS
  has none, and the city's site can't be read from outside Israel. Rimini
  chose not to mark parking places for shared scooters (its answer to the
  old town's forum, May 2026); its speed limits by area are in text alone.
  Yonkers's City ArcGIS holds no scooter layer, and Osaka publishes no list
  or map of the ports its wards agree with operators. Innsbruck's 34 parking
  areas and the centre where a ride ends only at one are conditions the city
  set its operators, not published; Linköping's places where a ride may not
  end and three painted boxes are text alone, shown in the operators' apps,
  and its 6 km/h streets and squares too, drawn on OpenStreetMap's
  (DATA_SOURCES.md) but for the central parts of five streets, which it
  bounds by none. Gävle's, Örebro's and Viña
  del Mar's parking places are shown only in the operators' apps, as the
  cities say: Gävle's slow streets are in text alone, drawn on
  OpenStreetMap's but for the parts of Nygatan, and its CC0 bicycle
  parking points are not said to be the places; Örebro allows scooters only
  in bicycle parking and marked places; Viña del Mar's agreement with Whoosh
  sets 75 points, which the city has not published.
- **None published** (31 October 2026): Hamm's no-parking zones, and Hagen's
  no-parking zones and the places where a scooter must be parked (the main
  station's among them), are shown only in the operators' apps, as the cities
  say. Oldenburg's no-riding and no-parking zones (parks, cemeteries, car
  parks), agreed with its operator, and Magdeburg's fixed parking places for
  Voi, its only operator (from about October 2025), are not published.
  Chemnitz has set no zones (council groups asked for fixed parking places in
  May 2026), and Linz says it has no legal power to: its rule that a scooter
  is parked only in a marked area is the operators' own commitment. Fürth's
  site answers scripts with 403, and its geoportal holds no scooter layer.
  Darmstadt's no-parking zones (the pedestrian zone, parks) are in the
  operators' apps alone, and its Call a Bike layer does not say which 17
  stations take scooters. Recife's 92 parking points,
  set with the operators of its pilot and changeable by them, are in their
  apps alone, and the city's portals did not answer. Campo Grande's law of
  14 September 2026 lets the city set no-parking areas, and Campos do Jordão's
  of 10 June 2026 asks for decrees that set its 15 km/h tourist areas and
  parking points; neither has set any. Verona and Bari publish none (Verona's
  next sharing tender is for bikes alone), and Tokyo's rules are national,
  set by road signs. Wrocław's parking places for shared scooters are its
  bike racks, and its open data API answers scripts with 403. Bucharest's
  placement zones, approved by its traffic commission under the regulation of
  27 October 2026, are in the operators' apps alone, as are Recife's,
  Monterrey's and San Pedro Garza García's parking points; Porto Alegre's
  virtual stations, the operators' proposals the city approves, are not
  published. Antalya's UKOME rules name places in words alone, and its open
  data portal did not answer; Yaşar Sobutay Bulvarı, closed to scooters in
  Kemerağzı and Kundu, is drawn from OpenStreetMap's road (DATA_SOURCES.md). Curitiba's streets and squares where a scooter stops
  (Rua XV de Novembro, the Passeio Público) are named in the press alone, and
  the city's site answers scripts with 403, as Florianópolis's did not answer.
  Seoul's parking zones the city paid for are a list of addresses under an
  open licence (공공누리 type 1), without coordinates. Of its five streets
  without scooters from 30 September 2026, Hongdae's, Banpo's and
  Daechi-dong's are drawn from OpenStreetMap's roads (DATA_SOURCES.md);
  Yeonsinnae's and Wirye's have press reports alone. Gdańsk, Gdynia and
  Sopot publish none: their scooter parkings, Gdańsk's 12 km/h old town and
  Sopot's no-riding zones are in the press alone. Ulm's and Neu-Ulm's
  centres, where Dott's scooters are parked only at a parking island under
  the concession of 1 July 2026, are shown in the operator's app, and
  ulm.de answers scripts with 403; Wolfsburg's no-parking zones, set with the
  operators, are in their apps alone. São Paulo's stations, where a shared
  scooter is taken and returned (each permitted through a system behind a
  login), are listed nowhere public; the city points to the operators' apps.
  Bremen's no-parking zones, an annex to its permits that it has not
  published, Flensburg's, agreed with the operators and changed as they run,
  and Padova's no-parking zones and rewarded parking points, set with Dott
  and shown in its app, are not published. Cambridge's and Cheltenham's
  parking bays, outside which a hired scooter in central Cheltenham may not
  be left, and their no-go areas are in Voi's app alone; neither council
  publishes them, nor does Oxfordshire its mandatory parking zones, no-ride
  and slow zones, or West Northamptonshire Northampton's. Ingolstadt,
  Osnabrück (whose geoportal refused connections), Saarbrücken and Torino
  publish none; Wiesbaden's 30 and more parking places, where a scooter in
  the Historisches Fünfeck is parked only at one, are not published (a
  council motion of 29 April 2026 asks the city to publish them, as open
  data too), and its geoportal did not answer.
  Frankfurt's 263 parking places, round each of which the operators keep
  100 m free of parked scooters under their permits (traffiQ, 18 June 2026),
  go to the operators through traffiQ's curbside software and are shown in a
  third-party app alone; the city's geoportal and WFS hold no scooter layer,
  and frankfurt.de answers scripts with 403. Chicago's paths where a scooter
  may not be ridden (the Lakefront Trail, The 606, the Riverwalk) are named on
  CDOT's page alone, and are drawn from OpenStreetMap's ways of those names
  since 2 November 2026 (DATA_SOURCES.md); its data portal holds only the
  pilots' areas of 2019 and 2020. Sheridan Road from Devon to Bryn Mawr
  Avenue, a no-scooter zone since July 2026, and O'Hare are in the press and
  the operators' geofencing alone, not on CDOT's page. Kristiansand's
  regulation of 24 January 2024 caps each operator's fleet by zone and lets
  the kommune set zones by geofencing, but none is published; its ArcGIS layer
  of three zones is the 2022 draft's fleet caps, and the kommune's sites
  refused connections. Milano sets no zones of its own: a sharing scooter is
  left in a bike or motorcycle parking area (Delibera di Giunta 970 of 11 July
  2023), and the 3,288 bike parking areas of its open data (CC BY) are
  ordinary bike parking, not drawn, as Sacramento's other racks are not. In
  London, TfL's trial publishes no zones (its no-go and go-slow areas are
  shared under the Public Sector Geospatial Agreement, not as open data), and
  of the boroughs only Lambeth publishes its bays, drawn since 31 October
  2026; Southwark's and Westminster's pages were not found.
  Bournemouth's (BCP's) Beryl bays are on Beryl's site alone, and its seafront
  ban on hired scooters from 10:00 to 18:00 in July and August is text; the
  go-slow and no-go zones are Beryl's geofencing. Brighton & Hove names its
  no-go places and its go-slow area by the Palace Pier in text alone; four of
  them (Cranbourne Street, Kensington Gardens, the Undercliff Walk, Hove
  Promenade) are drawn from OpenStreetMap's ways since 2 November 2026, and its
  skate parks from OpenStreetMap's outlines since 3 November 2026, but for the
  wheeled sports area by Hove Lagoon, with the pump track, a point alone there
  (DATA_SOURCES.md); the rest are areas, unnamed in OpenStreetMap or without
  ends or hours, and Beryl's GBFS outlines its zones with no rules. Its GIS's
  cycle hire bays don't say which are scooter hubs. Birmingham's
  parking areas, Lime's since April 2026, are shown in its app, as TfWM says,
  and TfWM's layer of Beryl's zones is the old operator's (February 2024).
  Salford's bays are in Lime's app alone (and the council's page, of July
  2025, has the trial end on 31 May 2026). Santiago's parking points, in the
  comunas where Whoosh, Jet and Lime run under municipal permits, are in the
  operators' apps alone. Norwich's council site (norfolk.gov.uk) answers
  scripts with 403, and Norfolk County Council's ArcGIS holds no scooter
  layer. Liverpool's council names dedicated bays and no-ride zones but
  publishes neither, and its ArcGIS holds none. Versailles publishes no zones
  for shared scooters, which are the operators' own; Versailles Grand Parc's
  data holds bike racks only. In the south of Tenerife, Adeje's ordinance of
  April 2026 sets no zones, and Arona's is still a draft. In Fuerteventura,
  Antigua's ordinance sets where scooters may go in text alone, Pájara's sets
  only fees, and Puerto del Rosario's site answers scripts with 403. Rhodes
  has published no rules for shared scooters. Calgary names its slow streets
  on its [e-scooter page](https://www.calgary.ca/bike-walk-roll/electric-scooters.html),
  drawn on OpenStreetMap's ways (DATA_SOURCES.md) but for Kensington Road,
  which it bounds by no street, and its Transit Bylaw's 7 Avenue transit
  corridor, from 11 Street SW to 4 Street SE, likewise since 3 November 2026;
  Macleod Trail, an example of the busier roads it keeps scooters off, and the
  Bow River pathway's walk-only zone, which it bounds by nothing, are not
  drawn. Open Calgary's micromobility dataset is the operators' scooters, not
  zones.
  Winterthur's operating area is an unpublished annex to its concession
  contracts (Voi's alone runs past 2025), and St. Gallen's no-parking and
  slow areas are its operator's geofencing; its open data holds only the
  scooters' positions. Lyon's places where a shared scooter must be parked,
  in the Presqu'île since June 2021 and in more districts since, are shown in
  the operators' apps, as the city says; the Métropole's WFS holds none, and
  the city's page on them asks for a login. Grenoble's are zones its operator
  proposes and each commune approves; the region's Mobilités M map shows only
  Voi's scooters. Charleroi's drop zones are in the operators' apps while the
  city maps the places it will impose, and Palermo leaves its zones to the
  operators' systems; neither publishes any (31 October 2026). Freiburg's
  no-riding and no-parking zones are shown in the operators' apps, as the city
  says, and its geoportal's sharing WFS holds only the vehicles. Leipzig's
  page on e-scooters allows their rental only at stations (LVB's mobility
  stations), none inside the Promenadenring, and lists none. Indianapolis's
  data and GIS hold no scooter layer. Milton Keynes's mandatory parking zones,
  drawn with Dott and Lime in January 2026, are in their apps alone (a
  parish council's link to a map of them now answers 404), and Bath's are in
  Dott's: the West of England Combined Authority's only layer is a copy of
  Dott's zones of July 2025, as Bristol's is. Lexington sends riders to
  designated scooter parking zones or bike racks but maps none, and Richmond,
  Virginia's GeoHub holds only trail and bike layers. Fairfax County sets no
  zones (a scooter is parked where a bike could be); the City of Fairfax's
  ArcGIS holds only trip counts and its site answers 403, and George Mason
  University's corral map is a PDF behind a Cloudflare challenge (31 October
  2026). Edmonton's rules (no riding or parking on Whyte Avenue between 112
  and 97 Street, slow zones on Jasper Avenue, corrals in Mill Woods) are text
  and the operators' apps, Whyte Avenue's drawn from OpenStreetMap's
  carriageways since 2 November 2026 (DATA_SOURCES.md), and its open data's only scooter zones are the
  operators' operating areas of 2020–21. Its slow zones are not drawn: the
  City's page names Jasper Avenue "and other high pedestrian areas" and gives
  neither ends nor a speed for them, only the 10 km/h of slow zones in
  general (read 3 November 2026). Culver City gives its operator the
  prohibited places on a map for its app alone; Tauranga's and Kloten's
  councils publish none, and Zürich Airport's operator sets rules for
  bicycles alone. Of Lanzarote's councils, Yaiza has shared scooters parked
  only in reserved places under its ordinance of November 2024, loaded into
  the operators' apps but not published, and Tías and Teguise have no rules
  for them yet. Neuss sets where shared scooters may be parked in each
  operator's permit, which it doesn't publish, and its open data and GIS hold
  no scooter layer; Sindelfingen's rules are text on its
  [e-scooter page](https://www.sindelfingen.de/verkehr-mobilitaet/fahrzeuge-teilen/e-scooter),
  which the operators have undertaken to keep, and are not drawn: riding is
  forbidden in all public parks, green spaces and woods, which it doesn't
  name, and on footways and in the pedestrian zone, as everywhere in Germany;
  its four named places, the Marktplatz, the Wettbachplatz, the station's
  surroundings and the bus station on Mercedesstraße, are places a scooter
  may not be parked, not ridden (read 3 November 2026).

## No public data, in covered countries

Dott's anonymous app map supplements GBFS in eight countries since 24 October
2026 ([evidence and limitations](dott-app-map.md)). Austria now covers 11 Dott
regions. The [Voi rider map](voi-app-map.md) now supplies Vienna and Innsbruck without a public feed,
and Lime's [rider map](lime-app-map.md) Vienna, Linz, Innsbruck, Klagenfurt and Wels
since 25 October 2026, and Feldkirchen bei Graz, Klosterneuburg and Korneuburg
since 28 October; Lime's Salzburg region held no scooter on 25 October.
Bird publishes no feed in Austria: its scooters in Innsbruck, about 180, come
from its [rider map](bird-app-map.md#the-rest-of-the-world-november-2026)
since 5 November 2026, while its 31 in Vienna stood still for 6.4 hours that
day and stay off the map.

Operators that run there but publish nothing the map can read, cities that
banned shared scooters, and feeds that were empty when checked.

- **Switzerland:** everything comes from sharedmobility.ch, apart from Hopp
  (Zürich, Basel and Kloten), PubliBike, Bird (Zürich, Basel, Kloten,
  Winterthur, Schaffhausen and Biel) and Lime in Opfikon, read from their own
  feeds, and Lime in Kloten and Sion, from
  its rider map, as Lime in Zürich, Basel and Uster while sharedmobility.ch
  serves none. Hopp
  stamps each response with the time it was asked for, so the fifteen-minute
  age limit can't tell how old its positions are.
  - Lime Zürich, Lime Basel and Lime Uster lose their prices, ranges and rental
    links while sharedmobility.ch is down, and nothing else. It has served no
    provider since 02:13:09 UTC on 31 October 2026: at 15:40 its registry timed
    out and `lime_zurich` answered 404 "Provider … not configured or disabled".
    Lime publishes no feed for them (`data.lime.bike` answers 404 under each
    name tried) and MobiData BW's copies answer 502, so the cache reads Lime's
    rider map, signed in, until the national feeds are back (`withLimeStandby`
    in `server/swissAppMaps.ts`). They held about 746, 310 and 112 scooters at
    02:00. The map on map.geo.admin.ch still shows them, but from a frozen file:
    its GeoJSON was last modified at 02:10:18 UTC.
    By 29 November 2026 the three answered again, fresh only part of each day
    (from 1 to 70%), the rider map standing in for the rest: see 4 January
    2027 under [Dates to check again](#dates-to-check-again).
  - Bird's Biel partner system (`bird-platform-partner-jmfleetswl-biel`) and
    sharedmobility.ch's PubliBike system (`publibike`) are out with it, and
    the map loses nothing: in the cache's records, back to 16 October 2026,
    neither was ever up with a scooter, and both were skipped as listing none
    until it went down. No public feed covers the first: MobilityData's list
    of GBFS feeds names none. PubliBike's own GBFS
    (`api.publibike.ch/v1/gbfs/v2/gbfs.json`) lists bicycles and e-bikes
    only, with no licence; PubliBike's scooters come from its app's
    endpoints, which are up. Both come back with sharedmobility.ch.
  - Lime Winterthur, Zug and Wetzikon list no vehicles, with fresh
    timestamps, as they have since at least 11 October 2026, and are left
    out of collection since 15 October 2026 (`LEFT_OUT_SWISS_SYSTEMS` in
    `src/lib/feedCoverage.ts`). Winterthur licenses Voi alone until the end
    of 2027, and Voi keeps it on the map; Zug has had no rental e-scooters
    since November 2023 and Wetzikon since its pilot ended in February 2023,
    so both left the map's towns
    ([Data sources](../DATA_SOURCES.md#mobility-data)).
  - Bulle, Grenchen and Nyon left the map's towns on 15 October 2026, with no
    scooter from any source in them. Bird Grenchen has sent no position since
    8 August 2026, though Zisch's site still names Grenchen; JM Fleets rents
    its Bulle scooters in its own app, Trott', which publishes no feed, and
    Bird's Bulle system lists none; Nyon's shared vehicles are Voi's e-bikes.
    Bird Grenchen and Bird Bulle are in `LEFT_OUT_SWISS_SYSTEMS`
    ([Data sources](../DATA_SOURCES.md#mobility-data)).
  - Bird Zürich is left out of collection since 9 December 2026
    (`bird-zurich` in `LEFT_OUT_SWISS_SYSTEMS`, which leaves out operators'
    own feeds too). Its own feed (`mds.bird.co/gbfs/v2/public/zurich`) has
    listed the same one scooter, its status unchanged, since 21:41 UTC on 7
    December, after falling from 801 scooters at the end of November, as
    Bird left dozens of markets. Read while frozen, it showed Bird as down
    in Zürich views. Zürich keeps its other operators. Check it on 4 January
    2027 with Bird's other towns, and take it out of the list if its feed
    is back with ridden scooters.
  - Lichtensteig left the map's towns on 18 October 2026. Dott St. Gallen
    draws a zone there and lists 13 scooters, but from Friday 16 October at
    18:10 to Sunday 18 October at 03:30 twelve of them stayed at the same
    spots, by the station and on the road to Wattwil, their batteries only
    draining; one scooter left and another arrived, at most one ride in 33
    hours. They still show when the view reaches Dott St. Gallen's area,
    about a kilometre east, since a feed's scooters aren't clipped to its
    towns' areas ([Data sources](../DATA_SOURCES.md#mobility-data)).
- **France** ([guide](french-scooter-feeds.md#feeds-not-enabled)):
  - Central Paris has no shared scooters (banned in 2023).
  - Dott GPSEO answers 404; Dott OL Vallée was empty.
  - Lime Nice and Sophia Antipolis, Pony Nice, Limoges and Pays Basque, and Voi
    V'Lônes held no scooters. Lime Nice still listed e-bikes only on 25 October
    2026 (1,050), though Lime publishes it under the Licence Ouverte.
  - West of Paris, Lime's scooters run in eight towns of Saint Germain Boucles
    de Seine, now on the map; Bezons, Carrières-sur-Seine, Chambourcy, Chatou,
    L'Étang-la-Ville, Louveciennes and Mareil-Marly have its e-bikes only
    ([French guide](french-scooter-feeds.md#lime-west-of-paris-and-bird-agen-october-2026)).
  - Pony's other regions, read on 13 October 2026 with the key published for
    La Roche-sur-Yon: Tours, Orléans, Limoges, Nice and Marseille listed
    e-bikes only, Pays Basque e-bikes and one disabled scooter, and Paris 9
    scooters, all disabled. Caen, Olivet and Sète, which Pony's site lists,
    answered `UNKNOWN_REGION`.
  - Thirteen old Bird towns are empty (Bordeaux, Marseille and others).
  - Bird Bastia and Bird Gap, on the access point since November 2025, were
    fresh but listed no vehicle on 16 and 18 October 2026, while Bird
    Ajaccio listed about 200 scooters.
  - Lime Paris-Saclay (on the map with Bikes chosen, as Sophia Antipolis),
    Nogent-sur-Marne and Les Lilas list e-bikes only, and
    YEGO's Paris, Bordeaux, Toulouse and Nice feeds list e-mopeds.
  - Dott Bourgoin-Jallieu is back in the catalog since 8 December 2026. Its
    feed was offline (403 `ERR_REGION_OFFLINE`) from early October 2026,
    after 143 scooters on 7 September, and it left the catalog on 15 October;
    on 8 December the feed and Dott's rider map both listed 183 scooters and
    49 e-bikes
    ([French guide](french-scooter-feeds.md#dott-tignes-and-bourgoin-jallieu-october-2026)).
  - Lime Le Havre needs partner credentials.
- **Germany** ([guide](german-italian-scooter-feeds.md#known-gaps)):
  - Dott closed most of its public regions in September 2026. Since 24 October,
    63 regions use its anonymous app map, including Hamburg, Bremen, Nürnberg,
    Dortmund and Karlsruhe; Bochum uses its public GBFS feed again. Mannheim's
    Dott scooters belong to its Ludwigshafen region, on the map since
    24 October 2026 and counted under Mannheim since 8 November
    ([towns inside a region](dott-app-map.md#towns-inside-a-region)). Of the
    German towns on Dott's locations page that no catalog region holds,
    Frankfurt, Kassel, Lübeck, Wuppertal and five more had no Dott scooter
    on its map on 8 November 2026.
  - Bird München and Ulm list no vehicle; Bird left Ulm around 2022.
  - North Rhine-Westphalia's mobility data hub holds Bolt, Voi, Lime and Dott
    feeds for Köln, Düsseldorf, Essen, Dortmund and other towns, but only
    transport bodies and municipalities may use it. The state's other
    platform, NRW.Mobidrom, offers Voi's, Bolt's and Lime's feeds after a
    free registration: Voi's are on the map since 24 October 2026, and Bolt's
    and Lime's scooters come from their rider maps since 25 October.
  - Lime's public Hamburg feed answers 404, and its Oberhausen and Solingen
    feeds were too small or empty. Hamburg's and Oberhausen's Lime scooters
    come from Lime's rider map since 25 October 2026; there its Solingen
    region has no scooter zone.
  - Dresden shows Bolt and, since 1 November 2026, RideMovi. The city lists RideMovi (since August 2025),
    Bolt (since March 2026) and Voi ("from autumn 2026") for e-scooters, and
    Lime and Voi for e-bikes only. Checked again on 28 October 2026, after an
    app user missed the other three:
    - Lime's public Dresden feed lists 1,288 e-bikes and no scooter, and its
      rider map's Dresden region has no scooter zone (25 October). The map
      shows its e-bikes since 30 November 2026, from the public feed since
      28 December.
    - RideMovi publishes no feed: it is in neither MobilityData's list nor
      Transitous's, and the operators send their MDS data to the city only.
      Its authenticated rider map was verified on 1 November 2026: a companion
      phone login produced a portable session, and a full-area sweep found
      682 scooters. The cache now reads that map
      ([authentication and coverage](ridemovi-app-map.md)), and since 22
      November 2026 RideMovi's other German towns from it too: Aachen,
      Bochum, Bonn, Dortmund, Essen, Köln, München and Wuppertal.
    - Voi has no public Dresden feed either. Its rider map carries Dresden
      as zone 384 of the app's zone list (read on 30 October 2026, behind the
      session the cache keeps). The zone held no e-scooter when the map read
      it that night, while Voi's other 35 German feeds held 219 to 14,371, and
      left the map. Voi announced scooters and e-bikes from 1 April 2026; the
      city still dates its scooters "from autumn 2026", and lists up to 833
      Voi e-scooters and up to 1,000 e-bikes. Since 1 December 2026, after a
      rider there missed Lime and Voi, the zone is read again for its
      e-bikes alone (`bikesOnly`), beside Lime's e-bikes (30 November): it
      held 689 e-bikes and still no scooter that day. A scooter there is
      left out and logged, to move the zone to a scooter feed once Voi's
      scooters are out
      ([voi-app-map.md](voi-app-map.md#dresden-a-zone-of-e-bikes-alone)).
    - MOBIbike, nextbike's Dresden share, is on the map since 13 December
      2026, its 1,717 bikes at 542 stations read that day, beside Lime's and
      Voi's e-bikes; its 13 stations in Heidenau, a town no rider asked for
      that week, are left out
      ([bikes plan](bikes-catalog-plan.md#then-mobibike-in-dresden)).
  - Cottbus shows Dott only. Go Mobility, from Neupetershain, has rented
    e-scooters and e-bikes there since 18 June 2024 (40 scooters and 30
    e-bikes at the start), but publishes no feed: it isn't in MobilityData's
    list (1 November 2026), and only its own rider app, Go Mobility Vehicle
    Sharing, shows its scooters: the map adds no new rider-app source for now.
  - Duisburg: Bolt's scooters there are on the map since 25 October 2026,
    from its rider map. Ryde's and Lime's Duisburg feeds are only on the
    [NRW hub](german-italian-scooter-feeds.md), which asks for an account
    (Ryde's answers 401 without one), and Lime's own `duisburg` answers
    404; Lime's scooters there come from its rider map since 25 October 2026.
    Ryde's came from the [Ryde bridge](ryde-bridge.md) from 4 November to 14
    December 2026; the map now lists Ryde there as no longer shown (see
    [Waiting on a decision](#waiting-on-a-decision)).
  - Zeus is moving its towns to ATOM Mobility. Rüsselsheim, Straubing,
    Kempten, Pforzheim, Göppingen, Schwäbisch Gmünd, Tübingen, Hagen,
    Hattingen and Heilbronn list only disabled scooters on `zeus.city`, and
    no ATOM feed lists them: Kempten's (187), Pforzheim's (191) and
    Heilbronn's (186) are empty, and 26 Zeus ids have GBFS disabled.
    Haßloch, Iserlohn, Falkensee, Dessau-Roßlau, Korntal-Münchingen,
    Eisenach, Gotha, Jülich, Wangen, Schwieberdingen, Sonthofen, Soest and
    Rottweil have no feed at all. Castrop-Rauxel, Duisburg, Friedberg, Gera,
    Herne, Jena, Marburg and Reutlingen list no available scooter.
  - Voi publishes eight Baden-Württemberg cities only, through MobiData BW.
  - Operators the city guides name that publish no feed, checked on 23
    October 2026: Lime in Regensburg (404), Voi in Regensburg and Bolt in
    Potsdam (neither publishes outside Baden-Württemberg). Lime's Regensburg
    scooters come from its rider map since 25 October 2026. Dott in Erfurt and
    Regensburg now comes from its app map; Erfurt also shows Yoio and Regensburg
    Zeus. Potsdam shows Dott, and Bolt's from its rider map since 25 October
    2026. Zeus Heilbronn still lists
    15 scooters, all disabled. Neither Erfurt nor Regensburg publishes its
    no-parking zones or parking spots as data, and the map draws only the
    operators' zones: Zeus's Regensburg feed lacks the Altstadt no-parking zone
    and the city's spots, and Yoio's Erfurt zones cover only part of the city's
    list (Anger, Krämerbrücke, Venedig, Fischmarkt, Domplatz, Wenigemarkt,
    Benediktsplatz).
  - Hopp Augsburg listed 42 scooters, all disabled and unchanged, on the
    evening of 13 October 2026; check it in spring.
  - Bikes in the towns most asked for, checked against MobilityData's list on
    13 December 2026: StadtRAD Lüneburg, Deutsche Bahn's, publishes only
    through DB's API Marketplace, which asks for an account and a key, as
    NRW.Mobidrom does; StadtRAD Hamburg too, but the city gives its 372
    stations and their bikes, 3,886 on 23 December, as open data without a
    key (dl-de/by-2-0), on the map since that day
    ([bikes plan](bikes-catalog-plan.md#then-stadtrad-hamburg-and-the-first-wave-of-brands)); RegioRad Stuttgart's and Lime
    Stuttgart's copies on MobiData BW (`regiorad_stuttgart`,
    `lime_stuttgart`) answer 404, Lime's Stuttgart scooters coming from its
    rider map; Donkey Republic's Munich system lists one station and no
    bike; and nextbike's Ruhr system (`nextbike_mr`) is Essen's Stadtlastenrad,
    19 cargo bikes, and LVR's in Langenfeld a company's, 17, both left out as
    in the nextbike pushes. The Ruhr's bike share, metropolradruhr, is Donkey
    Republic's since April 2026 and on the map since 24 December
    ([bikes plan](bikes-catalog-plan.md#then-metropolradruhr)). esel.ac's
    GBFS in Aachen lists 16 bikes, a brand the apps don't know, and Donkey
    Republic's Augsburg system cargo bikes only.
- **Italy** ([guide](german-italian-scooter-feeds.md#known-gaps)): Bird in
  Roma, Palermo and Napoli and Elerent in Catania are covered.
  - Dott now covers 16 Italian regions through its anonymous app map, including
    Roma, Milano, Palermo and Torino. Genoa, Porto Torres, Viadanica and
    Vigliatore had no available scooter in the app sweep. Lime (Roma, Milano,
    Palermo) answers 404 everywhere; its scooters in ten Italian towns, from
    Roma and Milano to Rimini, come from its [rider map](lime-app-map.md) since
    25 October 2026. BIT Mobility (Napoli, Bari, Rimini and others) is behind a login.
    RideMovi's feeds answer 401; its scooters in Parma, Piacenza, Vicenza, Lecce,
    Alghero and Imperia come from its [rider map](ridemovi-app-map.md#towns) since 22
    November 2026, and its Brindisi area held none that day. Bolt and Lime, which hold Catania's other permits,
    publish no feed.
  - Elerent Bologna listed one scooter on 13 October 2026. Elerent's Ragusa
    and Siracusa fleets have no public feed.
  - Bird Milano, Firenze, Torino, Moncalieri, Collegno, Rivoli, Nichelino and
    Sesto Fiorentino are empty, with a timestamp of 0. Milano revoked Bird's
    permit in July 2026, over scooters without plates. Torino and its four
    neighbours were still empty on 25 October 2026, while Bird Roma listed
    about 4,500.
  - Torino: Voi publishes no feed for Italy, and Lime's `torino` and `turin`
    answer 404 (25 October 2026); Lime's Torino scooters come from its rider
    map since that day. Torino's rules send operators' feeds only to
    the Comune and 5T. The Città metropolitana's new service, from about
    5 November 2026 at the latest, authorises only Dott (EM Transit) and Voi
    for scooters ([DD 3782, 7 August 2026](https://www.cittametropolitana.torino.it/sites/default/files/pagina/allegati/trasporti/SHARING/DD%20n.3782%20del%2007.08.2026_Autorizzazione%20al%20servizio%20in%20sharing.pdf));
    Bird and Lime run only until it starts. Voi's Torino scooters come
    from its [rider map](voi-app-map.md#torino-and-københavn-december-2026)
    from 13 December 2026: its zone 241 held 788 that evening, from Collegno
    and Grugliasco to the north of Moncalieri, where it held none on 24
    October.
  - Firenze banned shared scooters from 1 April 2026, and BIT's service in
    Prato ended on 31 December 2025. Lime's Firenze region held no scooter in
    its scooter zones on 25 October 2026, nor did its regions of Bergamo,
    Brescia, Lago di Garda, Parma and Livorno, which serves Pisa.
  - Zeus's Italian feeds are stale or empty (Anzio, Augusta, Mazara, Teramo,
    Modena, Reggio Emilia). Hopp Como held no scooters at night on 13 October
    2026 or that evening; check it in spring, and add it if it has some.
  - Helbiz and Link no longer resolve. Cooltra lists mopeds and e-bikes only.
    Pony's site lists Turin, but its server answered `UNKNOWN_REGION` for
    Turin and Torino.
  - Bikes in Milano (13 December 2026): BikeMi is on the map; Bolt's and
    RideMovi's e-bikes there publish no feed.
- **Belgium** ([guide](belgian-norwegian-british-scooter-feeds.md#known-gaps)):
  - Brussels bans shared scooters from 1 January 2027. Dott took its
    scooters out early: its feed fell from 764 on 7 December 2026 to none
    from 18 December, and lists its e-bikes alone since (1,956 on 21
    December), which stay on the map. The map lists Dott as gone from
    Bruxelles until 16 January ([departed providers](departed-providers.md)).
    Bolt's feed still held 2,412 scooters and 2,178 e-bikes on 21 December, and
    3 scooters and 1,550 e-bikes on the 31st: the map lists it as gone from 1
    January, its e-bikes staying.
  - Pony publishes nothing for Brussels; its Brussels region, read with the
    key published for La Roche-sur-Yon, listed 4 scooters, all disabled.
  - Lime Kortrijk, Dott Ghent and Mons and Bolt Ghent list
    e-bikes only, as do Hoppy's Vervoerregio West-Vlaanderen, Kempen, Dender
    and Genk systems. Bolt's scooters in Antwerpen, Liège, Charleroi, Namur
    and Dinant come from its [rider map](bolt-app-map.md) since 25 October
    2026.
  - Lime Brussels, which listed e-bikes only, listed no vehicle at its 2,134
    racks on 13 December 2026, and Dott's public `antwerp` feed none.
  - Lime Antwerp and Dott Kortrijk answer 404. Bird Antwerp is empty. Lime's
    scooters in Antwerpen come from its rider map since 25 October 2026; the
    map's Brussels market held no scooter that day.
- **Norway** ([guide](belgian-norwegian-british-scooter-feeds.md#known-gaps)):
  - RideMovi's Bergen scooters come from its [rider map](ridemovi-app-map.md#towns)
    since 22 November 2026. It publishes no feed: on 28 October 2026 it wasn't in Entur's GBFS
    manifest (81 systems) or MobilityData's list, and Entur's mobility API
    held no scooter within 8 km of central Bergen. Lime's Bergen scooters, about 2,100, come from its rider map
    since 27 October 2026. Ryde's, about 3,750, come from Entur's `rydebergen`
    feed since 26 December 2026, and came from
    [Skyss's guest map](ryde-app-map.md#bergen-from-entur-since-26-december-2026)
    from 28 October until then.
  - Bergen kommune's 789 e-scooter zones (parking places, no-parking, slow
    and no-riding zones) are drawn since 29 October 2026, from the public
    layers of the city's map, which state no licence: since 28 October 2026
    such city layers are drawn, credited to the city (DATA_SOURCES.md).
  - Ryde's fleets in Drammen, Kristiansand, Moss and Sola are missing from
    Entur. They came from Ryde's rider app, read through a Mac (the
    [Ryde bridge](ryde-bridge.md)), from 4 November to 14 December 2026; the
    map now lists Ryde there as no longer shown, Drammen, where it ran alone,
    is no longer covered, and Entur's Stavanger feed still brings Ryde to
    central Sola (see [Waiting on a decision](#waiting-on-a-decision)). Its fleets in
    Asker, Bærum, Bodø, Lillestrøm and Lørenskog are on the map from Entur
    since 22 October 2026. Dott publishes nothing for Bodø.
  - Lime Oslo is empty, and seven Bolt systems in Entur are empty.
  - Bolt Oslo's 2 scooters in Lørenskog and 1 in Bærum, which didn't move in
    ten minutes on 15 October 2026, are left out since that evening: Bolt has
    no area in either town, whose outlines now decide.
  - Dott Malvik held 15 to 17 available scooters on 13 and 14 October 2026,
    and 17 on Sunday 18 October, but none was ridden while it was polled:
    none moved in 16 polls from 12:07 to 13:23 that Sunday. Check it again
    in April 2027. Dott Melhus (7 to 11 available, a few of them ridden) and
    Skaun (6 or 7) are too small.
  - Bikes: Bergen Bysykkel ended on 1 November 2026 (Bergen kommune), and
    Trondheim Bysykkel listed no bike at its 75 stations on 13 December 2026,
    closed for the winter; on the map since 23 December, its stations closed.
- **United Kingdom** ([guide](belgian-norwegian-british-scooter-feeds.md#known-gaps)):
  - Voi (London, Oxford, Cambridge, Essex, Northamptonshire and more) and Lime
    (London, the West Midlands, Salford and more) publish no public feed; both
    are on the map from their rider maps, Voi since 24 October 2026 and Lime
    since 25 October. TfL publishes no scooter positions.
  - Lime's Derby, Sheffield, Stoke-on-Trent and York regions have scooter
    zones but held no scooter near their centres on 25 October 2026, and none
    is a trial area. Check them again in April 2027. Its Nottingham and Oxford
    regions held no scooter in their whole scooter zones that day: Lime rents
    e-bikes there, and Dott and Voi run the two e-scooter schemes.
  - Zeus's UK feeds are stale; several Beryl and Dott schemes list bikes only.
  - Dott, the third operator of London's trial, publishes no London feed:
    its public UK index lists Bath, Bristol, Brunel University, Colchester,
    Milton Keynes and Nottingham, all on the map, and its London region
    answers `ERR_REGION_NOT_FOUND` (13 December 2026).
- **Portugal** ([guide](portuguese-spanish-icelandic-scooter-feeds.md#known-gaps)):
  - Bolt (Lisboa, Porto, Faro, Coimbra) offers its GBFS only on request, on
    Portugal's access point; its scooters there and in Matosinhos and
    Santarém come from its [rider map](bolt-app-map.md) since 25 October
    2026. Lime has no public feed for Porto or Faro; its scooters there and
    in Oeiras come from its rider map since the same day. Bird publishes no
    feed for Covilhã: its scooters there come from its rider map since 5
    November 2026 ([Bird rider map](bird-app-map.md#europe-november-2026)).
  - Porto's FIWARE broker, which states no licence, still holds its shared
    scooters as they were on 8 October 2026 (checked 29 October), so they stay
    off the map. The city's 230 sharing points on it, last updated on 28
    October, are drawn as parking places since 29 October 2026
    (DATA_SOURCES.md). Porto's own
    mobility map server (`servergeo.cm-porto.pt`, `Portal_da_Mobilidade_ext`)
    answered "Serviço indisponível" (HTTP 500) that night.
  - Lisboa is ending shared scooters: its council approved on 21 October 2026
    ending its agreement with the operators and banning their scooters from
    the municipality, with 60 days to remove them, by the end of 2026. Bird and
    Lime Lisboa will then empty (January 2027 below).
  - Braga banned shared scooters in September 2026. Bird Braga and Faro are
    dead, and Bird Vila Nova de Gaia's 7 scooters never moved.
  - Lisboa's GIRA bikes: EMEL's open-data portal (`opendata.emel.pt`)
    answered scripts with HTTP 403 on 13 December 2026.
- **Spain** ([guide](portuguese-spanish-icelandic-scooter-feeds.md#known-gaps)):
  - Madrid, Barcelona, Valencia, Sevilla, Málaga, Zaragoza and the Basque
    Country have no shared scooters.
  - Lime's rider map still lists Madrid, Alcorcón, Málaga and Sevilla; none
    held a scooter in its full-area audit on the night of 25 October 2026.
  - Dott now covers Estepona, Playa de las Américas and Santa Cruz de Tenerife
    through its app map. Its other discovered Spanish regions had no available
    scooter. Bird's Oviedo scooters come from its rider map since 4 November
    2026 ([Bird rider map](bird-app-map.md#europe-november-2026)); Las
    Palmas's public Sítyneta scooters have no public feed. Neither has Islaride (Grupo Tambor, "more than 500"
    scooters on several Canary Islands): it runs on ATOM Mobility, whose
    system id for it isn't public (18 October 2026).
  - RideMovi's Playa de las Américas scooters come from its
    [rider map](ridemovi-app-map.md#towns) since 23 November 2026. Its
    Lanzarote area held none that day, and its map answers HTTP 500 across
    eastern and inland Spain, Valencia, Málaga and Zaragoza among them.
  - Hopp Benidorm, Cartagena, Dénia, Fuengirola and Marbella are empty.
    Hoppy's Almería, Cartagena and Mojácar & Vera systems list e-bikes only,
    and its Roquetas de Mar, Magic World Resort and Cabo de Gata - Níjar
    systems are empty.
  - Benidorm's centre has no Hoppy zone: Hoppy's "Benidorm (Marina Baixa)"
    system serves Altea, L'Alfàs del Pi and La Nucía. Its zones in El Campello
    and the Torrevieja system's in Orihuela Costa held no scooters.
- **Iceland** ([guide](portuguese-spanish-icelandic-scooter-feeds.md#known-gaps)):
  - Bolt has run in the capital area since 2024, with no public feed; its
    Reykjavík market comes from its [rider map](bolt-app-map.md) since 25
    October 2026.
  - Hopp Hella / Hvolsvöllur (5 available of 17 on 13 October 2026) and
    Ísafjörður (3 of 16) held fewer than ten available scooters, and six
    other small Hopp towns none.
  - Hopp Siglufjörður has listed no scooters since the evening of 13
    October 2026, after about 20 the day before. Neither Hopp nor
    Fjallabyggð publishes a season, so it left the catalog on 15 October
    2026; its feed and zone remain.
- **Sweden** ([guide](swedish-scooter-feeds.md#known-gaps)): Lime in Uppsala
  and Hopp in Kiruna are covered by public feeds, and Voi (15 towns), Qick
  (7), Bolt (3) and Lime in Göteborg and Malmö by app maps.
  - Voi and Bolt publish no public feed.
    Voi's scooters in 15 towns come from its rider map since 24 October
    2026, and Bolt's in Stockholm, Malmö and Lund from its
    [rider map](bolt-app-map.md) since 25 October; Bolt's Göteborg market was
    empty that day. Dott names no Swedish town (29 October 2026); Göteborg's
    list no longer has it.
  - Ryde runs in 25 Swedish towns and publishes no feed: Göteborg, Malmö,
    Uppsala, Helsingborg, Västerås, Jönköping, Linköping, Norrköping, Örebro,
    Borås, Karlstad, Lund, Umeå, Halmstad, Växjö, Eskilstuna, Östersund,
    Sundsvall, Luleå, Varberg, Falun, Borlänge, Höganäs, Kristianstad and Åhus
    ([locations page](https://www.ryde-technology.com/Locations), 29 October
    2026). Malmö gave it the largest share of its cap, 1,000 of 2,800
    scooters from 1 October 2026. All 25 were on the map from 4 November to
    14 December 2026, from Ryde's rider app read through a Mac (the
    [Ryde bridge](ryde-bridge.md)). The map now lists Ryde in them as no
    longer shown, and those where it ran alone, from Umeå and Luleå to Åhus,
    are no longer covered (see [Waiting on a decision](#waiting-on-a-decision)).
  - Dott's 12 Swedish regions in the registry (Göteborg, Eskilstuna,
    Helsingborg and others) answer 404, and its Swedish listing is empty.
  - Lime Stockholm, Göteborg and Malmö answer 404. Lime's Göteborg and
    Malmö scooters come from its [rider map](lime-app-map.md) since
    25 October 2026; its Stockholm region held none that day, as Stockholm's
    permits went to Voi and Bolt alone from 1 July 2026.
  - Zeus Borlänge, Falun, Halmstad, Karlstad and Gävle list only disabled
    scooters, last reported in 2022 and 2023.
  - Qick's GBFS systems 5, 10, 53 and 104 answer "GBFS disabled", but its
    [authenticated ATOM map](atom-app-map.md) now supplies Örebro,
    Linköping, Norrköping, Jönköping, Eskilstuna, Falun and Borlänge.
    Västerås, Stockholm and Trollhättan were empty on 24 October 2026.
  - Sweden's national access point (trafficdata.se) has no shared-mobility
    data, and Stockholm's open data has scooter parking bays only, behind a
    key.
  - Göteborgs Stad publishes none of its e-scooter zones, so the map draws
    none (checked 29 October 2026). None of these is published: the pavement-parking
    ban inside Vallgraven and on Drottningtorget; the marked parking places it has
    built since May 2024; and the digital zones it passes to the operators through
    Vianova's Cityscope. Its map viewer (karta.goteborg.se, 133 WMS and 15
    WFS layers), its open GeoServer (open.geodata.tkgbg.se, 102 feature
    types, whose `cykel:cykelparkeringar` is a bicycle-rack survey of
    2013–2016) and its open-data catalogue hold none, and data.goteborg.se
    needs a key.
  - Helsingborg's one rule with a shape is drawn since 30 October 2026: its
    local traffic rule 1283 2022:502, in force since 1 September 2022, lets
    e-scooters park on a pavement or cycle track only outside central
    Helsingborg (3.9 km², Tågaborg to Söder), so the map draws that area,
    from the rule's page in
    [STFS](https://rdt.transportstyrelsen.se/rdt/AF06_View.aspx?UseStfs=1&ForeskriftId=670e14f8-a3d8-447a-ae02-8021396b466a&of=1&ForeskriftIds=670e14f8-a3d8-447a-ae02-8021396b466a&map=1),
    as "Park only in racks or marked places", on the website only. The marked
    places are only in the operators' apps, and the 10 km/h streets the city
    agreed with them are not published (checked 30 October 2026).
  - No other Swedish town has such a rule in force in STFS: searched county by
    county on 30 October 2026, "vevanordning", from the words of Helsingborg's
    title, finds only Helsingborg's, and "elsparkcykel" none. Göteborg's ban
    inside Vallgraven, for one, has no rule there to draw from.
  - Halmstad's zones are drawn since 1 November 2026, from the kommune's own
    map: its 23 sparkeringar and the 3 areas where a ride cannot end. Its
    Centralstationen, which the kommune's page lists too, is not in the
    layer, and its 6 km/h on pedestrian streets has no layer.
  - Donkey Republic and Styr & Ställ are bikes only. Lundahoj, in Lund, and
    Malmö by Bike, docked bikes whose brands the apps don't know, wait on a
    decision (above).
- **Latvia** ([guide](latvian-scooter-feeds.md#known-gaps)): Ride Mobility
  in Rīga is covered.
  - Bolt publishes no feed; its scooters in 12 Latvian towns, Rīga among
    them, come from its [rider map](bolt-app-map.md) since 25 October 2026,
    and its Saulkrasti and Lielvārde markets were empty that day. Skok (SIA
    Eterna Elect) publishes no feed either.
  - Ride's operating zones in Jūrmala and Jelgava held no scooter when
    checked. Jūrmala's held a few of Ride's Yadea Q20s, which its feed types
    as bicycles; the map leaves all of them out.
  - Ride's ids 1 to 400 on its ATOM host answer for Riga only, so no feed was
    found for Jūrmala, or for Ride in Estonia and Lithuania.
  - nextbike Latvia is empty, and the national access point
    (transportdata.gov.lv) has no shared-mobility data.
- **Poland** ([guide](polish-scooter-feeds.md#known-gaps)): Dott in
  Oświęcim and Hopp in Knurów and Września are covered. Dott left Sosnowiec
  on 27 October 2026 and Wołomin, with Kobyłka and Radzymin, on 25 November
  2026: their regions answer 404, and the feeds are retired. Hopp Złotów was retired on 21 November
  2026: its feed has listed only flat, disabled scooters since 3 November.
  - Dott's Polish site lists 85 places, but its public listing names those
    three regions only. Of its other 74 Polish entries in the registry, 73
    answer 404 (Warsaw, Kraków, Wrocław, Gdańsk, Poznań, Katowice and others)
    and Brzeg Dolny 403, still on the evening of 13 October 2026. The anonymous
    app map now supplies 37 more Polish regions, including those large fleets;
    Brzeg Dolny was empty on 24 October.
  - Lime (14 places, Warsaw and Kraków among them), Bolt and blinkee publish
    no public feed. Lime's scooters in Warsaw, Kraków, Łódź, Poznań, Wrocław
    and the Tricity come from its [rider map](lime-app-map.md) since
    25 October 2026; its 15 other Polish markets held none that day. Bolt's scooters in 25 towns come from its
    [rider map](bolt-app-map.md) since 25 October 2026; its Radom market was
    empty that day, and its Słupsk and Suwałki markets held no scooter. Dott now puts Warsaw, Kraków and the other
    large cities on the map. Voi doesn't run in Poland.
  - Hopp Wałcz listed 13 available scooters, but none moved between 23:41
    and 09:15 on a Tuesday, nor in 22 polls from 18:26 to 19:50 that
    evening; one was ridden in between. On Saturday 24 October it listed 4
    of 22, and none moved from 08:36 to 16:47. Check it again in April 2027.
    Środa Wielkopolska held 1 to 7, under
    ten. Lublin, Piła, Wągrowiec and Szamotuły listed disabled scooters only,
    and Oborniki, Słupca, Zgorzelec, Murowana Goślina and Trzcianka were
    empty. No Hopp feed was found for Gliwice.
  - The national access point register (dane.gov.pl dataset 1739) links
    Bolt's and blinkee's websites, with no API; its only GBFS feed is MEVO's
    bikes.
- **Hungary** ([guide](hungarian-scooter-feeds.md#known-gaps)): Hopp in Pécs
  and Békéscsaba is covered.
  - Dott left Hungary in November 2026, and its five feeds, read from its
    anonymous app map (Budapest, Győr, Hatvan, Pápa and Dunaújváros), were
    retired on 1 December. Lime covers 15 markets, Budapest, Szeged and
    Székesfehérvár the largest, through its authenticated rider map since 25
    October 2026. Lime's Balaton region, on the lake's south shore, and Fót,
    Göd and Zalaegerszeg held no scooter that day. Lime and Dott (Budapest,
    Győr, Miskolc, Siófok and four other towns) publish no public feed: Dott's 8
    Hungarian regions in the registry answer 404, its Hungarian listing names
    none, and Lime's address answers 404 for each town tried. blinkee (2
    towns) publishes nothing either, and Bolt runs taxis only in Hungary.
  - Hopp Gyula's feed answers but held no scooter at night or by day, and
    Hopp's site doesn't list it. Of 57 other Hungarian towns tried at
    Hopp's address, none answered.
  - Budapest's 7th district (Erzsébetváros) voted in April 2025 that rental
    e-devices may not be used from 22:00 to 06:00 inside Károly körút, Király
    utca, Erzsébet körút and Rákóczi út
    ([resolution 149/2025](https://www.erzsebetvaros.hu/uploads/files/php2YGu2i-1746011602-2025_04_29_KT_kivonat_ny%C3%ADlt.pdf);
    [Infostart](https://infostart.hu/belfold/2025/05/16/sebessegsapka-uj-tilalmak-es-egyeb-szabalyok-erzsebetvarosban),
    16 May 2025, press). It sets terms for the district's future contracts;
    no report says it is enforced, and none was found on 25 October 2026
    either. At 22:08 that evening the apps still offered 48 Dott and 60 Lime
    scooters inside the ring. The Dott and Lime apps supply the currently
    available vehicles.
  - MOL Bubi and Donkey Republic are bikes only. The national access point
    (napportal.kozut.hu) lists timetables and road data, no shared mobility,
    and BKK's FUTÁR API needs a key and carries bike stations, not scooters.
- **Greece** ([guide](greek-scooter-feeds.md#known-gaps)): Hopp in Faliraki,
  Piraeus, Argostoli and Ioannina, and Hoppy on Rhodes, on Kos, in Rethymno
  and on Zakynthos, are covered.
  - Dott covers Thessaloniki through its anonymous app map. Its Piraeus
    region, empty from 2 November 2026, was retired on 1 December.
    Its Voula region was empty. Lime's public address answers 404 for Athens
    and Thessaloniki, but its rider map covers Athens, Kifisia, Thessaloniki
    and Heraklion since 25 October 2026. Bolt has no scooter area in Athens
    or Thessaloniki (25 October 2026).
  - RideMovi's Thessaloniki and Volos scooters come from its
    [rider map](ridemovi-app-map.md#towns) since 23 November 2026.
  - Hopp Nafplio listed 17 or 18 available scooters, but none moved, left or
    came back in 35 polls from 12:03 to 16:47 Athens time on a Tuesday, while
    Faliraki, Piraeus, Argostoli and Ioannina had rides, nor in 22 polls from
    19:26 to 20:50, when Hopp took six in to charge. Its other scooters kept
    their ids from 02:10 that night to 20:50. Check it in the tourist
    season or on a weekend, and add it if its scooters are ridden. Nafplio's
    council discussed rental scooters on 8 May 2026; check for a decision
    first.
  - Hopp Athens (Kifisia), Voula, Zakynthos and Lefkada listed only disabled
    scooters, 1 to 7 each; Chania, Rethymno, Kos, Kardamena, Kalymnos,
    Trikala, Katerini, Preveza and Corinth listed none. Kos, Rethymno and
    Zakynthos have scooters on the map all the same, from Hoppy, whose
    Zakynthos scooters were ridden only once in 13 hours on 13 and 14 October;
    check them again in spring.
  - nextbike's four Athens suburbs have e-bikes only. The national access
    point (nap.gov.gr) is a landing page, and its catalogue timed out.
  - Athens (13 December 2026): no system id was found for Hoppy's scooters
    there, and Dott's Athens region answers `ERR_REGION_OFFLINE`.
- **Cyprus** ([guide](cypriot-scooter-feeds.md#known-gaps)): Hopp in Paphos
  and Limassol is covered.
  - Bolt runs e-scooters in Nicosia, parked at fixed stations, with no
    public feed; they come from its [rider map](bolt-app-map.md) since 25
    October 2026. The national access point (traffic4cyprus.org.cy) offers
    Bolt's 255 Nicosia stations under CC BY 4.0, in DATEX II, with no
    vehicles or availability. Scroll ran in Nicosia in 2024; whether it still does is
    unverified.
  - Hopp Larnaca's feed answers but held no scooter, by night or by day, and
    Hopp's site doesn't list the town. Hopp Paphos's area around Polis and
    Latchi, 29 km north of Paphos, held no scooter either.
  - Bird, Lime, Dott and Zeus have nothing in Cyprus: Dott's Cypriot listing
    names no region, and the others' addresses answer 404 or 400 for each
    town tried. nextbike Cyprus is bikes and e-bikes only.
- **Finland** ([guide](finnish-scooter-feeds.md#known-gaps)): Hopp in
  Mariehamn, on Åland, is covered.
  - No mainland operator publishes a feed. Since 24 October 2026 the map
    shows Dott's scooters from its anonymous app map, in 20 regions including
    Helsinki, Espoo, Vantaa and Tampere, and Voi's from its rider map, in
    Helsinki, Turku, Tampere and Jyväskylä ([Dott](dott-app-map.md),
    [Voi](voi-app-map.md)). Ryde has no feed; its scooters in 15
    towns, from Helsinki, Espoo and Vantaa to Oulu and Vaasa, came from its
    rider app through the [Ryde bridge](ryde-bridge.md) from 4 November to 14
    December 2026, and the map now lists Ryde in them as no longer shown (see
    [Waiting on a decision](#waiting-on-a-decision)). Bolt publishes none,
    and its Helsinki market had no scooter on 25 October 2026. Dott's 40 Finnish regions in the registry don't answer: 34
    answer 404, and 6 (Ekenäs, Hamina, Hanko, Imatra, Kalajoki, Kotka) are
    paused, probably for the winter. Bird Helsinki's feed is empty and stamped
    `last_updated` 0.
  - Fintraffic's separate national feed
    (`mobility-api.mobility-database.fintraffic.fi/gbfs`) is left out: the
    user dropped it on 27 October 2026. It needs a key, ordered with an
    account on the Mobility Database site; the two keys ordered on 23 and
    25 October 2026 were never activated, so it answered 403 to the end. Seen
    through Transitous on 18 October 2026, it listed 10,570 Dott scooters in
    27 towns that didn't move from 04:55 to 09:00 that Sunday, some in towns
    Dott reported as paused, so the data looked frozen. Finland stays on
    Dott's and Voi's rider maps and Hopp's feed.
  - Joe Scooter's Rauma feed (ATOM Mobility) answers but listed no scooter at
    night or in 21 polls from 17:00 to 18:01 on a Tuesday. Its other towns'
    feeds answer "GBFS disabled". Check Rauma in spring, and add it as a new
    provider if its scooters are ridden.
  - The national access point (finap.fi) lists Voi's static NeTEx for Helsinki,
    Turku, Tampere and Jyväskylä: zones, prices and hours, no vehicles.
    Digitransit needs a key and carries city bikes only. Donkey Republic is
    bikes only, and Helsinki's city bikes, closed from 1 November to 1 April,
    wait on a decision (above).
  - Helsinki, Espoo, Vantaa, Turku and Oulu ban renting or riding on weekend
    nights. Helsinki, Espoo and Vantaa now have curfew entries; Turku and Oulu
    are still absent from the map.
- **Croatia** ([guide](croatian-scooter-feeds.md#known-gaps)): Hoppy in
  Rijeka is covered.
  - Hopp Omiš held 11 scooters, all disabled, at night and on the evening of
    13 October 2026, and again near midnight.
  - Hoppy Crikvenica (ATOM id 2302) answers, with three scooter types, but
    listed no scooter at 18:50 or near midnight on 13 October 2026. Hoppy
    started there this season, from Dramalj to Selce; check it in spring.
  - nextbike Croatia's country feed holds 2 docked scooters, one each at
    Vodnjan and Svetvinčenat, in Istria.
  - The national access point (promet-info.hr) carries road and traffic data,
    not shared vehicles.
- **Ukraine** ([guide](ukrainian-scooter-feeds.md#known-gaps)): 3electra in
  Kyiv is covered.
  - E-wings runs scooters in Kyiv with no public feed. Bolt publishes none
    either; its scooters in 13 towns, Kyiv among them, come from its
    [rider map](bolt-app-map.md) since 25 October 2026, and its Dnipro,
    Poltava, Kharkiv, Chernihiv and Mukachevo markets were empty that day.
  - 3electra's feed puts scooters it doesn't show in Lima, Peru, by the
    hundred in the evening. The map keeps each at its last place in Kyiv
    for ten minutes, then drops it with the city's bounds.
    Why, and when, isn't published; only 3electra can say.
  - Systems 65, 67 and 68 on 3electra's host answer 400.

- **United States** ([guide](american-scooter-feeds.md)): Hopp (Bolt) and Veo
  in Washington, DC, Bird in 28 towns (4 from its rider map since 28 October
  2026), Lime in 75 (58 of them from its rider map since 26 October 2026), Veo in 39 more, Spin in 29 and Lyft in Chicago
  and Portland are covered.
  - **No public feed:** a survey on 16 October 2026 found no unread US feed.
    Fleet sizes are from [Ride Report](https://public.ridereport.com/)'s
    public dashboards and the Bureau of Transportation Statistics'
    [2026 list](https://data.bts.gov/d/cqdc-cm7d).
    - **Lime** publishes nothing for most of its American towns. Its rider
      map has supplied 58 of them since 26 October 2026, about 48,500
      scooters: Los Angeles, Austin, Milwaukee, Portland, OR (beside Lyft),
      Salt Lake City (beside Spin and Veo), Spokane, Dallas (beside Bird), Long
      Beach, Minneapolis (beside Spin), Boise, Tampa, Sacramento, Phoenix
      (beside Spin), Indianapolis, Albuquerque, St. Paul (beside Spin),
      Boulder, Charlotte, Orlando, Nashville (beside Bird and Spin), Omaha,
      Tucson, Tulsa, St. Petersburg, Oklahoma City, Raleigh, Bellevue, Mobile,
      Corpus Christi, Lubbock, Little Rock, Redmond, Everett, Alexandria
      (beside GCOO), Rochester, MN, Grand Junction, Winston-Salem, Cincinnati,
      South Lake Tahoe, Montgomery County, MD, Jacksonville, Knoxville, Isla
      Vista, Bothell, Lansing, Scottsdale, Berkeley (beside Veo), Arvada,
      Spokane Valley, West Sacramento, Richmond (beside Bird and Spin), Edmond,
      Clearfield, Fairfax, St. Louis Park, Jenks, North Salt Lake and Tualatin
      ([guide](american-scooter-feeds.md#lime-supplement--26-october-2026)).
      Since 28 October it has also supplied San Marcos and UNC Charlotte's
      campus, and since 29 October Farmington, Utah, where three audits
      found 2 scooters and none to check them against before a fourth found
      5. Still without one: smaller towns.
    - **Bird:** its rider map has supplied Austin, Bloomington, IN, Charlotte,
      Jacksonville, Mankato, Sacramento, Wilmington, NC, and Yonkers since 28
      October 2026, and since 3 November Coral Gables, Harrisonburg,
      Knoxville, Mesa, Ogden, Scottsdale and Winona, and Spin's fleets in
      Auburn, AL, Baton Rouge, Canton, OH, Greeley, Kent, OH, Moscow, ID,
      Pullman and at San Diego State, where Spin publishes no feed
      ([Bird's rider app](bird-app-map.md)). Oklahoma City's area, on the map
      from 1 to 3 November, came off: its scooters were hardly ridden. Bird's
      and Spin's areas left out for that reason, with ten scooters or more on
      2 November: Alafaya (UCF), Chandler, South Miami, Wheeling, Idaho Falls,
      Owatonna, Bismarck, Sheboygan, Bridgewater, VA, Bakersfield, and Spin's
      in West Minneapolis and St. Petersburg. Areas with one to six: North
      Kansas City, Kansas City, KS, Liberty, MO, South Ogden, two by Mesa, and
      one by Sheboygan. Bird in **Long Beach** is one
      of the City's two permitted operators, with Lime (Public Works memo of
      5 March 2026; the
      [program page](https://longbeach.gov/goactivelb/programs/micro-mobility-program/)
      on 29 October 2026), but publishes no feed there: its scooters come
      from its rider map since 5 November 2026
      ([Bird's rider app](bird-app-map.md#where-an-area-meets-our-feeds-november-2026)). In
      **San Jose** the City permitted Lime, its Department of Transportation
      said on 10 March 2026
      ([Spartan Daily](https://spartanmediagroup.net/9517/spartan-daily/lime-e-scooters-make-comeback-to-downtown-sj/),
      26 March 2026), and we found no other 2026 permit there, Bird's
      included.
    - **GCOO** in Memphis, 10 scooters in four areas on 24 October 2026. Its
      Los Angeles, Alexandria and Arlington fleets are on the map since that
      day, read from its app's signed-out map
      ([South Korea's guide](south-korean-scooter-feeds.md)).
    - Lime's partner feed is for transit agencies, and the cities' MDS data
      is the city's own.
    - Houston licenses no shared scooters.
  - **No ride seen:** Bird Miami (33 to 39 available scooters), Bird
    University of Central Florida (286 to 299) and Bird Orlando (451 to 467)
    were live but showed no ride, or one at most, in 59 polls from 16:34 to
    21:24 EDT on 14 October 2026. So was Spin East Lansing, the city's feed
    (10 to 12, a few last reported days before), in 69 polls to 22:14 EDT.
    A recheck in 24 polls from 17:47 to 19:44 EDT on 15 October found the
    same: Bird Orlando's 468 to 474 scooters made one new position, the
    University of Central Florida's none, Miami's 35 to 41 two, and Spin
    East Lansing none. Another, from 12:00 to 14:00 EDT on 16 October, found Bird
    Orlando and UCF still unridden, and Bird Miami with three rides at most
    ([guide](american-scooter-feeds.md#bird-and-lime)). On the
    evening of 21 October, from 17:32 to 19:34 EDT, Bird Miami's 16 to 18
    scooters, half last week's, lost none from their places and gained two
    elsewhere, while Bird Indianapolis lost about 120 an hour. Miami, Orlando
    and UCF are checked on 15 January 2027, and East Lansing on 15 April 2027.
    Bird Miami's scooters are on the map since 3 November 2026 all the same:
    Bird's operating area for Coral Gables reaches east into Coconut Grove,
    and the public feed's 25 scooters on 3 November all lay inside it, 22 of
    them within 50 m of one its sweep had found the evening before. That side
    was ridden on 2 November, 15 of its 34 scooters leaving their places in
    6.5 hours and 3 turning up far from any earlier one.
  - **Outside their operator's towns:** since 15 October 2026 a feed keeps no
    scooter inside the outline of a town where its operator has no area, so
    Veo Santa Monica's 1 or 2 in Culver City, Lime Oakland's 1 in Emeryville
    and Veo Berkeley's 1 in Oakland are left out. Bird Cleveland's in
    Cleveland Heights, University Heights, South Euclid and East Cleveland
    count there since 26 October 2026, where its zones let rides end.
  - **Hartford's zones:** the City's plan of August 2024 made highway ramps,
    the CTfastrak busway, Pratt Street, parking garages, Heaven Skate Park and
    the Riverwalk no-ride zones, and parks and Constitution Plaza slow-ride
    zones, but none is published as data: Open Data Hartford has no scooter or
    micromobility layer, ArcGIS Online none for Hartford or its regional
    council (CRCOG), and Veo's Hartford feed no geofencing file (29 October
    2026). So the map draws no Hartford zone.
  - **Kansas City's zones:** the City publishes none as data: data.kcmo.org
    (374 datasets) and its ArcGIS Online account hold no scooter, micromobility
    or geofence layer, nor does the Unified Government of Kansas City,
    Kansas; kcmo.gov answers scripts 403 (checked 30 October 2026). Bird's
    public feed has 121 zones there, drawn as the operator's.
  - **Tucson's zones:** the City's regulated parking zones (Downtown Core,
    4th Avenue and Main Gate Square) are only a PDF map in its permit
    ([E-Scooter Program](https://tucsonaz.gov/Departments/Transportation-Mobility/Bicycle-Pedestrian-Program/E-Scooter-Program)),
    their corrals are marked in the operator's app, and the City's ArcGIS
    Online account holds no scooter layer (checked 30 October 2026). The
    University of Arizona bans e-scooters on its property, shared ones too,
    and maps 18 parking places on the campus edge for riders' own scooters,
    not for ending a Lime ride; its campus outline is approximate, it says.
    So the map draws no Tucson zone.
  - **Lime Grand Rapids** lists no scooter. The city now names Veo its
    exclusive operator ([Mobile GR](https://www.grandrapidsmi.gov/departments/mobile-gr/mobility/shared-micromobility/)),
    and Lime's rider map held none there in a full-area audit on the evening
    of 25 October 2026. Nor did it in Charleston, where Lime runs e-bikes
    with MUSC Health, or on 26 October in Carthage, Missouri, whose city
    council voted on 26 May 2026 not to bring Lime's scooters back for the
    summer, and Norman, Oklahoma, where the city lists only Veo among the
    companies licensed to rent e-scooters
    ([e-scooters](https://www.normanok.gov/residents-visitors/transit-parking/e-scooters)).
  - **Washington, DC:** Bird's feed lists no available scooter in the
    District, Spin's and Lyft's none at all. Veo's `arl` feed is the same fleet
    as `xdc`, which is covered. Lime's, which answered 404 in mid-October, has
    been covered since 25 October 2026.
  - **Dormant Bird feeds:** 51 of Bird's American feeds list no available
    scooter, most with a `last_updated` of 0: Akron, Albuquerque, Alexandria,
    Ann Arbor, Athens (GA), Baltimore, Beaumont, Champaign, Charlottesville,
    Cheyenne, Columbus and Ohio State, Davis, Dayton, Denver, Detroit,
    Durham, East Lansing, Fayetteville (AR), Fort Collins, Fort Myers, Green
    Bay, Lansing, Louisville, Mayagüez, Milwaukee, Minneapolis, Montgomery
    County (MD), Pawtucket, Ponce, Portland (OR), Providence, Provo, Raleigh,
    Redding, Roanoke, Saint Paul, San Francisco, San Juan, San Marcos, Santa
    Clara, South San Francisco, St. George, St. Petersburg, Stillwater,
    Tallahassee, Tampa, Thornton, Tucson, the University of Akron and the
    University of Utah. Bird Phoenix lists 8 scooters in town. In
    Albuquerque, Spin and Beam held City permits in 2024–25, but on 29
    October 2026 the City's
    [program page](https://www.cabq.gov/planning/shared-active-transportation)
    listed only Lime.
  - **Stale:** Bird Chicago's feed was 4 days old, Bird Seattle's 7 days, and
    Bird Salt Lake City's scooters last reported 15 days before; Lyft Denver's
    feed was 667 days old.
  - **Empty or gone:** Lime's Denver and Portland (OR) feeds answer 404, and
    Lime Cleveland and Bolt Austin list no scooter. Lime Santa Monica and Spin
    Salt Lake City hold 1 and 2 scooters. Spin lists none in Tempe, Tucson, Los
    Angeles, Santa Monica, Chicago, Lansing, Dayton, Dallas, San Marcos,
    Alexandria, Arlington (VA), Milwaukee or Cheyenne, and only e-bikes at Penn
    State; its UCF feed answers 404. Spin's Santa Monica scooters, about 360,
    are read from Bird's rider map since 4 November 2026
    ([Bird rider map](bird-app-map.md#where-an-area-meets-our-feeds-november-2026)).
    Veo lists no scooter in Colorado Springs,
    Pensacola, Indianapolis, Memphis, Austin or Seattle, at College Station
    one, and only its seated or pedal vehicles at the University of Alabama,
    Orlando, Urbana-Champaign, Bend and Oregon State; its `lac`, `san` and `spe`
    feeds, for towns it doesn't name, are empty. Veo Tampa holds 1 scooter.
  - **Duplicates:** Bird's University of Kentucky feed is its Lexington feed,
    Spin's `ohio_state` and `osu` its Columbus feed, Spin's `richmond` its
    `richmond_va`, and Veo's `oak` and `smo` its `xeb` and `xla`.

- **Canada** ([guide](canadian-scooter-feeds.md#known-gaps)): Bird and Lime
  in 14 towns of Alberta, British Columbia, Ontario and Nova Scotia are
  covered, and Lime from its rider map since 26 October 2026 in Ajax,
  Coquitlam, Laval, Montréal's Parc Jean-Drapeau, Port Moody, Richmond and
  Vaughan, and since 27 October in its former Neuron towns: Saskatoon,
  Regina, Red Deer, Lacombe, Blackfalds and Waterloo Region (Kitchener,
  Waterloo and Cambridge).
  - **Banned or not allowed:** Toronto bans shared scooters, apart from
    private sites such as the Distillery District; Montréal doesn't allow
    them in its streets, only on Parc Jean-Drapeau's islands; London, ON did
    not join the provincial pilot's scooter sharing. Lime rents only e-bikes
    in New Westminster, which isn't in British Columbia's e-scooter pilot,
    and in Victoria.
  - **Bird:** its Saskatoon, Ajax and Surrey feeds listed no vehicle on 14
    October 2026, and its Kelowna feed none either, as Lime is the town's
    operator; Lime's Ajax scooters are covered. Bird's other 2026 towns
    publish no feed: Lethbridge, Medicine Hat, Red Deer, Chestermere,
    Okotoks, Cochrane, Spruce Grove, Stony Plain, Penticton, Vernon,
    Kamloops, Cranbrook, Regina, Mississauga, Brampton, Oshawa, Pickering and
    Laval answer 404 "Invalid organization slug" for 14 forms of each name,
    and its Airdrie and St. Albert scooters had no feed either. Since 28
    October 2026 Bird's rider map supplies fourteen of these towns ([Canada's guide](canadian-scooter-feeds.md#bird-supplement--28-october-2026)).
    Swept whole on 1 November 2026, its areas in Airdrie and Chestermere held
    no scooter, and it shows no area in Red Deer, Regina or Laval; Lime's
    Airdrie, Red Deer, Regina and Laval scooters are covered.
  - **Neuron:** its Canadian feeds answered 404 after Lime bought it on 3
    July 2026, but on 6 November 2026 seven answer again at
    `mds.neuron-mobility.com/<code>/gbfs/gbfs.json`, with two scooters at
    most: Ottawa (`yow`) listed 2, Calgary (`yyc`), Edmonton (`yeg`), Red
    Deer (`yqf`) and Saskatoon (`yxe`) 1 each, Lethbridge (`yql`) and Regina
    (`yqr`) none. Waterloo Region's (`ykf`) answers 401. The catalog holds
    none of them. Lime's feeds already hold Airdrie, St. Albert and Beaumont,
    and its rider map the other towns since 27 October 2026, but for Sylvan
    Lake, where its Red Deer region has no zone.
  - **MoVe:** its [authorized app map](move-app-map.md) now supplies
    Fredericton, Moncton and Saint John in New Brunswick. No MoVe scooters
    in Halifax or Dartmouth were observed, despite the store listing.
  - **Gone:** Spin's feed host answers with Bird's API, Roll's doesn't answer
    (Calgary, Kelowna, Ottawa), Link closed at the end of 2023, Hopr's
    certificate has expired (and its systems are e-bikes), and Zip's
    (Joyride's) host no longer resolves.
  - **Bikes only:** BIXI, Bike Share Toronto and the other PBSC systems, Mobi
    in Vancouver, Hamilton's SoBi, Locomotion and Lime Victoria.
  - **No bays:** Lime publishes no parking in Ottawa or Mississauga, where
    rides must end in designated spots, and Bird and Lime none in Edmonton's
    Mill Woods (see the guide's [parking](canadian-scooter-feeds.md#parking)).
    Ottawa's 28 designated places are drawn since 30 October 2026, from the
    City's map, but not the areas each app permits in the furniture zone, nor
    the City's no-ride roads and pathways, which are lines.
- **United Arab Emirates** ([guide](emirati-scooter-feeds.md#known-gaps)):
  Dott in Dubai, with its Dubai Hills fleet, and in Abu Dhabi, and Lime in
  Dubai, Abu Dhabi and Al Ain, from its rider map since 26 October 2026, are
  covered.
  - **Too few rides yet:** Dott's Dubai feed holds 12 or 13 scooters in Hatta,
    which none rode in 10.5 hours on Thursday 15 October 2026, nor 24 of them
    on the evening of Saturday 21 November; Hatta is a weekend and
    cool-season place. Dott Sharjah (93 to 96 scooters at
    University City, about 7 rides in 11 hours), Dott Ras Al Khaimah (32 to
    34, about 2 rides) and Al Ain, in Dott's Abu Dhabi feed (16 to 18, about
    2 rides), are left out until they are ridden more. See
    [Dates to check again](#dates-to-check-again).
  - **No public feed:** Skurtt and Arnab, which the RTA also licenses in
    Dubai. Lime publishes none either: about 40 of its slugs (`dubai`,
    `dubai_uae`, `uae` and the districts) answer 404, so its scooters come
    from its rider map. Bird's `abu-dhabi` feed answers with no vehicle and a
    time of 0.
  - **Lime's Al Mirfa and Madinat Zayed zones,** in Al Dhafra, held no
    scooter in their full-area audits on 26 October 2026.
  - **Gone:** Yaldi's ATOM host (`yaldi.rideatom.com`, system 511) no longer
    resolves, and yaldi.ae now rents cars.
  - **Bikes only:** Careem BIKE, docked bikes, in Dubai only on 13 December
    2026; it waits on a decision (above).
  - **Dubai Pulse,** the emirate's data portal, has no scooter feed, and its
    datasets need a key.
- **Saudi Arabia** ([guide](saudi-scooter-feeds.md#known-gaps)): SAHAM in
  Riyadh and Dott in Jeddah are covered.
  - **Dott Riyadh:** 93 to 99 scooters, all in Boulevard City, about 10 rides
    in 12.5 hours on 15 October 2026, 44 or 45 that stood still on the
    evening of 23 October, with Riyadh Season open there, and 47 or 48 that
    stood still for 75 minutes on the evening of 21 November; check again in
    mid-December.
  - **Dott Sports Boulevard** (`sbf`): 44 or 45 scooters, all at one depot,
    which never moved, and 29 or 30, with 53 e-bikes, at one spot on the
    evening of 21 November, none ridden. **Dott STC City:** empty, with a free plan, on the stc
    headquarters campus, not a public service.
  - **Dott Makkah:** empty, with a free plan; it may run in the Hajj.
  - **No public feed:** Wing, Barqscoot, SPIDERS and Rabbit; BSKL, whose App
    Store listing has five times SAHAM's ratings, runs on Joyride, whose
    three feed hosts no longer resolve (18 October 2026); Green Arrows, on
    ATOM Mobility, has no host that answers.
  - **open.data.gov.sa** did not answer.
- **Israel** ([guide](israeli-scooter-feeds.md#known-gaps)): Bird, Dott and
  Lime in 13 towns of Gush Dan, Bird and Lime in Ashdod, and Lime in Eilat,
  Lime's two from its rider map since 26 October 2026, and Bird in Caesarea
  since 29 October 2026, are covered.
  - **Dott** was off the map on 29 and 30 October 2026: its `tel-aviv` region
    answered 404 (`ERR_REGION_NOT_FOUND`) from about 11:00 UTC on 28
    October, and Dott's Israeli listing (`/public/v2/countries/il/gbfs.json`)
    named no region. On 30 October the listing named `tel-aviv` again and
    its feed answered, 2,551 vehicles at 00:44 UTC, so the entry is back.
  - **Left out:** Dott in Givat Shmuel (6 to 11 scooters, one arrival in the
    day), Kiryat Ono (2 or 3) and Ramat HaSharon; Lime in Bat Yam and Ramat
    HaSharon; and Bird in Petah Tikva, about one scooter a poll each. The map
    drops their scooters rather than count them under a neighbour. Bird's
    scooters in Pardes Hanna-Karkur stand along Caesarea's business park and
    at Caesarea–Pardes Hanna station, in Bird's Caesarea zone, and count
    under Caesarea.
  - **Bird's zones** outline service areas in Hadera, Afula, Beit She'an,
    Rosh HaAyin, Eilat and Jerusalem's Har Hotzvim, none of which held a
    scooter on 18 October 2026.
  - **Petah Tikva's parking bays:** the municipality's public ArcGIS layer
    of scooter bays (`TRF_Transportation/FeatureServer/11`) holds 38 active
    bays, last edited on 31 December 2024, all in the north-west business
    areas, while its Development Company added more than 100 across the city
    in September 2025 (PTNews). Drawn, it would show fewer than a third of
    the bays, so the map leaves it out until the layer catches up (checked
    30 October 2026; re-checked at each pass over Israel).
  - **Bird `tel-aviv`:** a duplicate of Bird `israel`: 1,502 of its 1,517
    positions are also in `israel`, under other ids, so reading both would
    count about 1,550 scooters twice.
  - **Holon** ends shared scooters with 2026: Lime, Dott and Bird may rent
    there until 31 December, and the shared bikes stay (press of 30 November
    and 1 December 2026). Look on 1 January 2027 (Dates to check again).
  - **Open data:** data.gov.il has cycle networks only; tel-aviv.gov.il
    answers HTTP 571 outside Israel, and gov.il 403 to scripts.
  - **No shared scooters found** in Jerusalem, Haifa or Be'er Sheva on 16
    October 2026. Jerusalem's only service was a 2019 pilot in Har Hotzvim,
    and Bird's nationwide `israel` feed has no scooter in any of the three.
  - **Bikes:** Metrofun (formerly Tel-O-Fun), docked in Tel Aviv, publishes no
    feed: its stations page says "Coming soon" and its API needs an account
    (13 December 2026).
- **New Zealand** ([guide](new-zealand-scooter-feeds.md#known-gaps)):
  Flamingo in Auckland, Christchurch, Wellington, Dunedin, Tauranga,
  Palmerston North, Porirua, Rangiora and Kaiapoi, JOLT in New Plymouth,
  Rolleston, Napier (since 1 December 2026), Lower Hutt, Upper Hutt and
  Lincoln (since 5 December), and Lime in Auckland, Christchurch, Hamilton, Wellington and
  Palmerston North, from its rider map since 26 October 2026, are covered.
  JOLT's `hutt_valley` and Lincoln, left out from October, were added after
  the afternoon of Saturday 5 December, from 13:55 to 17:01: 40 scooters in
  Lower Hutt and 20 in Upper Hutt, with 9 and 2 rides, and 10 in Lincoln with
  one, perhaps two (38 polls), Lincoln meeting the rule only just.
  - **Too few rides:** Woodend and
    Pegasus, in Flamingo's `waimakariri` feed (about 5), none ridden. The map drops their scooters rather than count them under
    Rangiora.
  - **Hamilton's zones:** the council sends riders to the operator's app for
    its no-riding and no-parking areas
    ([micro-mobility page](https://hamilton.govt.nz/parking-and-transport/transport/micro-mobility)),
    and publishes none as data: its 389 ArcGIS services hold Lime's trip data
    only, and the Waikato councils' open-data site nothing more (checked 30
    October 2026). Its 2019 release named the Hamilton Gardens' grounds, the
    Lake Rotoroa boardwalk and Waiwhakareke as no-riding, and 15 km/h in the
    central city, but with no shapes.
  - **No public feed:** Beam, in Queenstown, Taupō and Whangārei, whose feed
    host answers 401 and whose signed-in map samples returned no scooters on
    24 October 2026 (see [the Beam integration](beam-app-map.md)). Neuron has
    left New Zealand. Taupō's own zones are drawn all the same, from the
    district council's layer.
  - **Zone curfews:** Wellington bans hiring in the Courtenay precinct from
    21:00 to 06:00 on Thursday, Friday and Saturday nights and public-holiday
    eves (its code of practice v9.0, §7.4), and Flamingo says hiring stops
    from 22:00 on Friday and Saturday in curfew areas of Auckland and
    Tauranga, and every night in Auckland's Wynyard Quarter. None of these
    zones has an official boundary to fetch, so `rental-curfews.json` holds
    none (see the guide's [Rules](new-zealand-scooter-feeds.md#rules)).
  - **Auckland's licences** for Flamingo and Lime expire in November 2026,
    with no new round.
- **Costa Rica** ([guide](costa-rican-scooter-feeds.md#known-gaps)): Hopp in
  Tamarindo is covered.
  - **e-moob,** on ATOM Mobility, runs a smaller fleet in Tamarindo, but its
    systems 1688 and 2319 answer "GBFS disabled". e-moob, or ATOM, would have
    to switch the feed on; no one has asked.
  - **The law:** Ley 9078, art. 124, bars from public roads the devices the
    law doesn't authorise, e-scooters among them by a traffic officer's
    reading (Teletica, 23 July 2026); its text on SCIJ couldn't be read. Ley
    10834 adds "movilidad activa", by non-motorised means, from about 20
    December 2026. Neither stops a rental (see the guide's
    [Rules](costa-rican-scooter-feeds.md#rules) and
    [Dates to check again](#dates-to-check-again)).
  - **Nothing else found** in Costa Rica, San José included.
- **Caribbean Netherlands**
  ([guide](caribbean-netherlands-scooter-feeds.md#known-gaps)): Hopp on
  Bonaire, in Kralendijk, is covered. Nothing was found on Sint Eustatius or
  Saba.
- **Bahrain** ([guide](bahraini-scooter-feeds.md#known-gaps)): Hopp's
  `bh-bahrain`, in Manama, the Amwaj Islands and Zallaq, is covered since
  4 November 2026, a small fleet (13 scooters) under the App Store rule
  (Desk [288]). The rest of Hopp's zone, Riffa, Isa Town, Sitra and Muharraq
  among them, held no scooter and is outside the bounds.
  - **Spiders, Fenix and BSKL** publish no feed; none was confirmed running in
    Bahrain. data.gov.bh has no scooter data. Since Resolution 58 of 2026,
    scooters may ride only in designated zones.
- **Dominican Republic** ([guide](dominican-scooter-feeds.md#known-gaps)):
  Hopp's `do-punta-cana`, in Cap Cana, is covered since 4 November 2026 (27
  scooters, 25 available), under the App Store rule (Desk [288]).
  - **Hopp Las Terrenas** (`do-las-terrenas`) held 2 scooters, none
    available, on 15 October 2026: check again on 15 January 2027.
  - **HappyVolts,** in Santo Domingo, is a company's staff fleet.
- **Turkey** ([guide](turkish-scooter-feeds.md#known-gaps)): BinBin's 13
  service areas in 12 cities are covered by its guest app map since 24
  October 2026 ([the collector](binbin-app-map.md)). No public GBFS was found,
  and İstanbul's, İzmir's and Konya's open-data portals hold parking and
  routes only; U-NET is not public, and AAR Bike Konya is bicycles.
  - **Martı** runs scooters across Turkey. Its map needs a stored rider
    token, and its map and public configuration requests got HTML 403 from
    the Mac and Netcup.
  - **Hop**'s app host is `api.hoplagit.com`: its configuration answers, but
    its nearby-scooters route answers JSON 403 without a rider session, and
    no guest flow was found. `gbfs.heyhop.app` is not that app's endpoint.
    See [the app investigation](turkish-app-maps.md).
  - **BinBin at İstanbul Airport** (İGA) is not swept: two scooters on 24
    October 2026, 15 km north of İstanbul Avrupa.
  - **Tripy,** İstanbul's shared e-bikes, licensed by İBB in February 2026,
    publishes no feed that could be found (13 December 2026).
- **South Korea** ([guide](south-korean-scooter-feeds.md#known-gaps)): GCOO in
  76 towns, Swing in 66, Xingxing in 32, Deer in 31, Alpaca in 29, Kickgoing
  in 9 and DART in 6 are covered, read from their apps' signed-out maps,
  Swing's and Deer's, from Swing's map, with its app's one-time code, DART's without the phone sign-in its app asks for
  (the user's choice, 25 October 2026), and Beam's 28 regions, in 36 towns,
  from its rider map.
  None of the operators publishes a feed, and Seoul, Busan and Daejeon
  publish only parking, towing and statistics. Seoul had 18,548 shared
  scooters in December 2025, down from 43,417 in October 2023.
  - **Deer** is read from Swing's map, as Swing bought Deer's business in
    July 2024 and its map gives Deer's scooters `vendor: "DEER"`. Its link
    opens Deer's app, but a phone's browser without the app lands on its
    host's "page not found", and iPhone builds before 1.2.0 leave its
    scooters out of the totals.
  - **DART** answers its map request as user 0, with an empty token or
    ours, though its app shows the map only after a phone sign-in: it could
    close that at any time by checking the token. Its 34 scooters in Anseong, Pyeongtaek
    and Hwaseong on 26 October, under 30 a town, are not shown.
  - **TAGO:** the government's API (data.go.kr dataset 15117668) lists
    scooters with their battery, but not as GBFS, and only in Sejong: GCOO's
    2,800 or so, and Alpaca's 1,368, frozen. It needs a personal key, which
    only Korean nationals and businesses registered in Korea can get. See
    [Dates to check again](#dates-to-check-again).
  - **Bikes:** GCOO's and Swing's maps hold bicycles and e-bikes too, Swing's
    mopeds as well, which the map leaves out. In Seoul they are most of both
    fleets: GCOO has no scooter system there, and Swing 545 scooters.
    Seoul's docked Ttareungyi publishes its stations only through Seoul's
    open-data API, which needs a key.
- **Estonia** ([guide](bolt-country-scooter-feeds.md#estonia)): Bolt in ten
  towns is covered, from its [rider map](bolt-app-map.md) since 25 October
  2026.
  - Ride Mobility publishes no feed, and its ATOM ids answer for Riga only.
  - Rekola's bikes in Tallinn, since August 2024, publish no feed that could
    be found (13 December 2026). Neither do its bikes in Brno, beside
    nextbike's, by MobilityData's registry and CityBikes' list (24 December).
- **Lithuania** ([guide](bolt-country-scooter-feeds.md#lithuania)): Bolt in
  eight towns is covered, from its rider map since 25 October 2026.
  - Ride Mobility publishes no feed. Bolt's Marijampolė market was empty that
    day.
- **Slovakia, Bulgaria and Moldova**
  ([guide](bolt-country-scooter-feeds.md#slovakia)): Bolt in Bratislava,
  Nitra, Sofia, Varna, Burgas and Chișinău is covered, from its rider map
  since 25 October 2026.
  - Dott publishes no feed in any of the three. Bolt's Trenčín market was
    empty that day, and its Košice, Žilina, Banská Bystrica and Martin
    markets have no scooters.
  - Lime's rider map lists six Bulgarian markets, Sofia, Plovdiv, Varna,
    Burgas, Ruse and Stara Zagora; none held a scooter in its full-area audit
    that day, while Bolt's map showed about 620 in Sofia.
- **Slovenia** ([guide](bolt-country-scooter-feeds.md#slovenia)): Bolt in
  Ljubljana is covered, from its rider map since 25 October 2026.
  - Kvik's feed exists only as a relay scraping its app (see
    [Skipped](#countries-not-covered-yet) below). Bolt's Koper and Maribor
    markets were empty that day.
- **Ireland** ([guide](bolt-country-scooter-feeds.md#ireland)): Bolt in
  Wexford is covered, from its rider map since 25 October 2026.
  - Moby and Bleeper are bikes. Public funding for scooter schemes was paused
    in July 2026. The registry files Beryl Belfast under Ireland; it is in
    the United Kingdom and lists no scooter.
- **North Macedonia, Bosnia and Herzegovina and Kosovo**
  ([guide](north-macedonian-bosnian-kosovar-scooter-feeds.md#known-gaps)):
  BinBin in Skopje, Sarajevo and Pristina is covered, from its guest app map
  since 25 October 2026.
  - BinBin's Mostar area held no scooter that day, and BinBin left Banja
    Luka on 17 August 2026. E-Enjoy, in Skopje, runs on Joyride, whose feed
    hosts no longer resolve.

- **Netherlands** ([bikes plan](bikes-catalog-plan.md#then-ov-fiets)):
  OV-fiets is back since 13:27 UTC on 17 December 2026, read from NS's own
  list first and openOV's copy as the fallback (last point). The map showed
  none of its bikes from about 12:00 UTC on 14 December until then: the feed
  expired for 73 hours, while NS listed no location and openOV's copy stood
  still, both on their side. The entry stays until NS's list has been read
  for a week, to 24 December, then goes. Before, openOV, whose copy of NS's
  station counts was its only public feed, served its station documents
  empty (HTTP 200, 0 bytes) from 6 December 2026, while its discovery still
  named the same files, rewritten every few minutes, empty. Donkey
  Republic's four feeds were not affected.
  - Nothing else replaced it at first. The file openOV's GBFS is made from,
    `fiets.openov.nl/locaties.json`, is live (on 8 December 288 of its 310
    places had been read within the minute, with 14,086 bikes), but it names
    no licence, and openOV's list of datasets leaves it out. MobilityData's
    registry lists only openOV's feed.
  - openOV's documents came back, and have stood still since 11:21 UTC on
    14 December 2026 (`fiets.openov.nl/locaties.json` too), so the feed is
    refused for its time. On 15 December the user took a subscription key on
    NS's API portal (Desk [741], "account"), and from 16 December the cache
    reads NS's own list first, openOV's copy when NS lists nothing
    (DATA_SOURCES.md, "Netherlands"). NS's list was empty too, HTTP 200 with
    no location, for the country and for Utrecht Centraal, on the evening of
    15 December and at 23:44 UTC. A daily read of both, scheduled outside the
    repository, compares NS's locations with openOV's 294 of 14 December once
    either lists any.
  - Back on 17 December 2026: NS listed its locations again from 13:27 UTC
    (148, then 292 on the 18th, 290 with a place and a count) and openOV's
    copy was fresh again. On the 18th NS had 290 of openOV's 293 stations by
    code (99%), none moved more than 200 m; the three missing, Delft Zuid,
    Duivendrecht and Eindhoven Centraal noordzijde, held no bikes on
    14 December. The map's credits name NS as the source and openOV as the
    fallback.
  - Lime's, Dott's, Voi's and Bolt's e-bikes, on the map since 28 December
    2026 from CROW's list, have neither battery nor range, which the list
    leaves out ([bikes plan](bikes-catalog-plan.md#then-lime-dott-voi-and-bolt-in-the-netherlands)).

## Countries not covered yet

Surveyed on the night of 12–13 October 2026: MobilityData's GBFS registry, the
national access points, Dott's country listings, a scan of Bolt's and ATOM
Mobility's feed ids, Hopp's town list, and guessed Bird, Lime and Hopp
addresses for each country's towns. Survey files were not kept; rerun the
checks before relying on a count.

Surveyed again on 14 October 2026, from 12:27 to 13:00 CEST, with the
countries further east: the registry, the national open-data portals, the
operators' sites and a new scan of 250 Bolt ids. Nothing had changed in the
countries already listed, apart from Slovenia's relayed feeds below. Of the
Bolt ids, the same 9 public ones answer 200, and id 355 now answers 400
instead of 401.

Surveyed a third time on 18 October 2026: the national access points,
Transitous's provider list, MobilityData's registry, Dott's country listings
and name-based Lime and Bird addresses, with daytime polls of the leads.
Nothing new, apart from Hopp's empty Bucharest feed (Romania, below) and
Fintraffic's in Finland, since dropped (see Finland, above).
No access point held vehicle positions; see 1 December 2026 under
[Dates to check again](#dates-to-check-again).

**Not covered, by decision:** Russia (the user's decision of 14 October 2026).

**Mexico,** surveyed on 14 October 2026 with Canada, and again on 15
October with Latin America, now has JET, Whoosh and Lime app-map coverage.
Its public GBFS gaps remain below. Check again on 1 March 2027.

- **Ciudad de México** has no rental scooters. SEMOVI's pilot ended on 31
  August 2026, when the temporary permits of Lime, JET and Whoosh lapsed, and
  SEMOVI has not decided whether they return
  ([Publimetro, 2 September 2026](https://www.publimetro.com.mx/noticias/2026/09/02/semovi-frena-scooters-en-cdmx-termina-piloto-y-evaluara-si-regresan/),
  [Xataka](https://www.xataka.com.mx/automovil/cdmx-retira-scooters-renta-registrar-117-000-viajes-semovi-evalua-su-regreso-definitivo-nuevas-reglas)).
  Lime's feed (`data.lime.bike/api/partners/v2/gbfs/mexico_city`) answers
  but has listed no vehicle since, nor at 15:11, 15:50 and 16:04 Mexico City
  time on 15 October 2026. Whoosh's Mexico City region (`MMMX`), added with
  its rider map, reports its season over: it was removed on 24 October 2026,
  with the city, which has no season to come back in.
- **Lime** runs scooters in Querétaro (since January 2025) and in Monterrey
  and Guadalupe (since September 2025), with no public feed: about 40 slugs
  tried (`queretaro`, `monterrey`, `guadalupe`, `san_pedro_garza_garcia`,
  `nuevo_leon` and others) answer 404. Querétaro is covered through Lime's
  [rider app map](lime-app-map.md) since 24 October 2026 (56f6ec6), and
  Monterrey and Guadalupe, one zone, since 26 October 2026. Its rider map
  also lists Ciudad de México and León; neither held a scooter on the
  evening of 25 October 2026, Mexico City time.
- **Whoosh** is integrated through its [authenticated rider map](whoosh-app-map.md):
  Monterrey/San Pedro, plus Zapopan, whose region reported its season over
  on 24 October 2026: the map shows Zapopan paused for the season until
  Whoosh opens it again. Its GBFS remains private. The [Go Jet adapter](gojet-app-map.md)
  supplies Monterrey–San Pedro signed out (491 available scooters in the
  complete sweep). Go Jet listed Mexico City but returned no scooter there.
  **Movo** has left Mexico.
- **Bikes only:** Ecobici in Mexico City, whose feed lists no vehicle, and
  MiBici in Guadalajara.
- **Benji,** in Mérida, runs on OTORide, whose `/gbfs` paths answer 404.

**Skipped:** Slovenia's relayed feeds; Bolt's Ljubljana scooters come from its
[rider map](bolt-app-map.md) since 25 October 2026. Two live feeds were found
on 14 October 2026, both served by a community relay, gbfs.derp.si. MobilityData added 15 of its feeds
to the registry on 22 September 2026 and removed them the next day, for lacking
a licence. Neither is published by its operator:

- **Bolt Ljubljana** (`https://gbfs.derp.si/bolt_proxy/2/359/gbfs`): 413 to
  420 available scooters, ridden while polled from 12:44 to 13:00. Bolt's own
  feed 359 answers 401, and the relay passes it on with login details Bolt
  issued to someone else. Bolt's
  [GBFS licence](https://bolt.eu/en/legal/security-gbfs-license/?category=micromobility),
  clause 2.g, forbids access other than through Bolt's authorised interface.
  The rider map shows the same fleet.
- **Kvik** (`https://gbfs.derp.si/gbfs/kvik/gbfs.json`): 45 available
  scooters in Ljubljana, 39 in Koper, about 30 in Piran–Portorož and 3 in
  Izola. The relay builds it by scraping Kvik's app API
  (api.kvik.ezlines.com), a private rider API the audit standard excludes, and
  its liveness is weak: 4 scooters moved in 15 minutes, and the feed stamps
  each response with the time it was asked for. Add it if Kvik publishes an
  official feed.

**Nothing public:**

| Country | Why |
| --- | --- |
| Netherlands | No shared standing scooters: the national data hub (CROW), from which the map reads Lime's, Dott's, Voi's and Bolt's e-bikes since 28 December 2026, lists 27,000 shared vehicles and no scooter. They need type approval and, since July 2025, a plate. Check and Felyx run mopeds, and 7 Felyx feeds answer 410 |
| Serbia | Belgrade suspended its call for 2,000 scooters on 15 July 2026, a day after opening it; check again in January 2027 |
| Malta | Rental scooters banned since March 2024 |
| Luxembourg, Monaco, Liechtenstein | Bikes and e-bikes only; MonaBike lists a scooter type with no scooters |
| Armenia | JET and YerevanRide (about 1,500 scooters in Yerevan) publish nothing. JET's authenticated city directory did not list Yerevan on 22 November 2026; neither its [new rider collector](jet-rider-app-map.md) nor Go Jet's signed-out map establishes Armenian coverage. See Belarus, Georgia, Azerbaijan and Kazakhstan in the table below |
| Vatican City | No operator. Bird Rome's geofence forbids riding over St Peter's, the Gardens and the Museums, and none of its 4,454 vehicles stood inside at 12:37 on 14 October 2026 |
| Kuwait | eFly is on ATOM Mobility, but its systems 2253 and 2340 answer "GBFS disabled". BSKL, Rabbit, Rent it (on OTORide) and e-Fly Scooters and More (on Joyride) publish no feed. E-scooters have been banned on Kuwait's public roads since 31 October 2020. eFly, or ATOM, would have to switch the feed on; no one has asked |
| Oman | Biko, in Muscat, is on ATOM Mobility, but its 7 systems (1445, 1532, 1533, 1534, 1535, 1593, 1869) answer "GBFS disabled", and `biko.rideatom.com` no longer resolves. Salik, which ran the transport ministry's trial at Knowledge Oasis Muscat, is ATOM system 1118 and answers "GBFS disabled" too. Biko, Salik or ATOM would have to switch the feed on; no one has asked |
| Egypt | Rabbit, in Cairo, Giza and Alexandria (about 700 scooters in 2024, the last count), publishes no feed, and Cairo's governor ordered e-scooters seized |
| Senegal | Reby Mobility runs e-scooters in Dakar (Mermoz, Ouakam, Almadies, Ngor) on ATOM Mobility (`reby-mobility.rideatom.com`). Its system id isn't public, so no feed was found (18 October 2026) |
| Ghana | Hopp's `gh-accra` feed holds 13 scooters, all disabled with no range, at a depot, by night and by day (02:40 and 12:48 UTC on 18 October 2026) |
| Jordan | Sky Scooters (on OTORide) and E-Ride publish no feed; Dott's listing names no region |
| Lebanon | No scooter feed found, and Loop's 2017 service is gone; Dott's listing names no region |
| Morocco | No scooter feed found; Dott's listing names no region |
| Tunisia | No scooter feed found |
| Kenya | No scooter feed found; Little's pilot at the University of Nairobi (about 200) publishes none, and Dott's listing names no region |
| Nigeria | No scooter feed found; Dott's listing names no region |
| Rwanda | Guraride is docked bikes; eWaka's planned scooters (500, then 1,000, announced in 2023) aren't confirmed running. No scooter feed found |
| Mauritius | No scooter feed found |
| Namibia | No scooter feed found |
| Taiwan, Hong Kong, Singapore, Thailand, Indonesia, the Philippines, Vietnam, India | No registry row, and no guessed address answers. Beam, in Indonesia and Thailand (Bangkok's at Chulalongkorn University's Samyan campus), answers 401, and its signed-in map samples returned no scooters on 24 October 2026 (see [the Beam integration](beam-app-map.md)); Moovr, in Manila's BGC and Makati, runs on Joyride, whose feed hosts no longer resolve. Taiwan's shared fleets are seated mopeds, with stand-up scooters only in local pilots; Hong Kong bans e-scooters and Singapore shared ones; India's Yulu runs seated vehicles |
| Mongolia, Kyrgyzstan | JET publishes no feed. Its [authenticated rider map](jet-rider-app-map.md) was enabled for reviewed Uzbek towns and Tbilisi on 22 November 2026, but returned no individual scooter in Ulaanbaatar, Darkhan, Erdenet or Dalanzadgad that day, nor in Bishkek, where its 108 parkings held none either. No Mongolian or Kyrgyz region is enabled yet. Whoosh, Urent, SunRent and E-motion in Bishkek also publish no feed. Ulaanbaatar is the biggest: JET put 3,000 scooters there in 2023 and planned 6,000 more. Silk Road Sharing, in Samarkand (ATOM Mobility system 1976), and IZZY, in Tashkent (1918), still answer "GBFS disabled" on 18 October 2026. Check again on 1 April 2027 |
| Pacific islands | Pineapple, in Samoa (ATOM Mobility system 1359), answers "GBFS disabled" and its site is down; Kai Ride (2118), whose place is unknown, too. France's access point (transport.data.gouv.fr) has nothing for Nouméa or Papeete |
| Montenegro, Albania, Andorra, San Marino, Gibraltar, Faroe Islands | No scooter feed found (Hopp Tórshavn held 13, all disabled, at night and on the evening of 13 October 2026). Albania has banned e-scooters from urban roads and pavements since 13 October 2025 (Instruction 169, upheld when the Constitutional Court refused a challenge on 4 June 2026). BinBin's guest app map still held 14 scooters in Tirana on 25 October 2026, seven of them flat, and none was ridden in 17 minutes that Sunday afternoon (see [the Balkan guide](north-macedonian-bosnian-kosovar-scooter-feeds.md#known-gaps)). Check again in April 2027 |
| Peru | No fleet. The scooters 3electra's feed places in Lima at night are Kyiv's, moved there by its mask, with the same codes (see the [Ukrainian guide](ukrainian-scooter-feeds.md)). Whoosh's Lima feed is private, like its others, and on 24 October 2026 its app had no active region there |
| Puerto Rico, US Virgin Islands | Bird's four Puerto Rico feeds (`san-juan-puerto-rico`, `guaynabo-puerto-rico`, `mayaguez-puerto-rico`, `ponce-puerto-rico`) publish their zones but no vehicle, with a timestamp of 0. Skootel, on OTORide, and KICK RIDE PR publish no feed; VIBES has left the US Virgin Islands. Check again on 1 April 2027. A feed there would need a decision: under the United States as a region (`PR`, `VI`), which needs `timeZoneProblem()` in `scripts/country-catalog.mjs` to accept America/Puerto_Rico and America/St_Thomas there, and gives prices before tax (Puerto Rico's IVU is 11.5%), or as a country of its own |
| Aruba, Curaçao | e-moob, in Aruba (150+ scooters), is on ATOM Mobility, but its systems 1688 and 2319 answer "GBFS disabled", and so does Smart Wheels's 1875, in Curaçao. Aruba banned e-scooters from public roads in July 2026, and the courts upheld it. Check again on 1 April 2027. Each would be a country of its own (AW, CW), as Bonaire is |
| Argentina, Uruguay and the rest of Latin America and the Caribbean | No scooter feed found: also Paraguay, Bolivia, Ecuador, Venezuela, Central America outside Costa Rica, Jamaica, Cuba, Haiti, Trinidad and Tobago, Barbados, the Cayman Islands, the Turks and Caicos Islands, Sint Maarten and the French Antilles. Lime has left Argentina, Uruguay's last operator left by December 2025, and Guayaquil's transit agency seizes scooters. Breeze, in the Bahamas, runs on OTORide and publishes no feed |

**Covered in part since:** these countries had nothing public when surveyed, and the map now covers them from the operators' rider maps (21 November 2026). Each row keeps the gaps that remain.

| Country | Covered, and what is still missing |
| --- | --- |
| Denmark | Voi’s authenticated map now supplies Aarhus, Odense and Aalborg, and Lime's authenticated rider map København and Odense since 25 October 2026. Lime's Aarhus market held no scooter in its full-area audit that day; Hopp Roskilde held 1 disabled scooter on 13 October 2026. Voi's e-bikes in København (since May 2026) come from its rider map from 13 December 2026, its zone 12, which held 3,192 e-bikes and no scooter that evening, read for its e-bikes alone as Dresden's is; Bolt's bikes there publish no feed |
| Czechia | Lime České Budějovice is now mapped through its full operating polygons, and Brno and Ostrava since 25 October 2026. Lime's Praha, Liberec and Olomouc markets held no scooter in their full-area audits that day. Prague banned shared scooters from 1 January 2026; Golemio's feed needs a token. Bolt's rider map still has a Prague market, with no scooter on 25 October 2026, and none for Brno, Ostrava, Olomouc or České Budějovice |
| Romania | Lime Deva is now covered, and București, Cluj-Napoca, Iași, Alba Iulia, Sibiu, Târgu Mureș and Târgoviște, like Bolt's eight markets from its [rider map](bolt-app-map.md), since 25 October 2026. Lime's Arad, Brașov, Constanța and Galați markets held no scooter in their full-area audits that day, and Oradea's a single one. Its PBSC bike-share feeds list a scooter type with no scooters. Hopp's `ro-bucharest` feed answers but held no scooter at night or in 7 polls from 08:30 to 09:30 on Sunday 18 October 2026, and Hopp's site no longer lists Bucharest; check it again in April 2027. București's i'Velo bikes, relaunched in March 2026, are rented only through its app and publish no feed (13 December 2026) |
| Belarus, Georgia, Azerbaijan, Kazakhstan | Bolt's GBFS answers 401, and so does Whoosh (`api.whoosh.bike/gbfs`). Bolt's [rider map](bolt-app-map.md) supplies Almaty since 25 October 2026 (1,222 scooters); its Tbilisi, Batumi, Kutaisi and Baku markets were empty that day, and Astana's held no scooter. Eleven, Yandex Go, Urent, JET, Mimo, BusyFly, YerevanRide, Ozim and Scroll publish nothing, and Kolobike has closed; the [signed-out Go Jet map](gojet-app-map.md) now supplies Almaty (4,552 available scooters), Baku (3,004) and Batumi (1,422). JET's separate [authenticated rider collector](jet-rider-app-map.md) now adds Tbilisi (1,936 scooters on 23 November 2026, parked ones included). Ganja and Minsk, in JET's directory, held no JET scooter on the night of 22 November. Other surveyed Kazakh cities held no individual scooter that day; Armenia is not established. Whoosh's [authenticated collector](whoosh-app-map.md) covers Minsk, Borisov, Soligorsk, Almaty and Astana, with Kazakhstan's two regions currently season-closed. No registry rows, no ATOM Mobility systems, nothing on the national open-data portals. Almaty is the biggest fleet: about 22,500 scooters in April 2026, with JET holding over 70% of the market. Yerevan has about 1,500 (JET and YerevanRide) |
| Uzbekistan | Since 22 November 2026, JET's [authenticated rider map](jet-rider-app-map.md) supplies individual available scooters in nine reviewed cities through nine collection regions, from Urgench to the Fergana Valley. Since 23 November it reads the scooters standing in parkings too, with their range: 3,340 in Tashkent that evening, where the map listed 2,556 loose ones. Karshi and Jizzakh are in JET's directory but held no scooter at 21:30 local time that day, nor the night before, and are not enabled. IZZY in Tashkent and Silk Road Sharing in Samarkand remain separate gaps: their ATOM feeds are disabled and their rider apps need their own logins |
| Qatar | Lime's Doha scooters come from its [rider map](lime-app-map.md) since 24 October 2026 ([Qatari guide](qatari-scooter-feeds.md)). wer2, in Doha, is on ATOM Mobility, but its 11 systems (1824, 1836, 1837, 1838, 1840, 1841, 2050, 2109, 2110, 2132, 2143) answer "GBFS disabled". Loop, Dart, OWLO, Fenix and Falcon Ride publish no feed; OTORide, which runs OWLO, answers 404 on every `/gbfs` path. data.gov.qa has no scooter data. Dott's Qatari terms (changed 23 September 2025) name TIER Mobility Doha, but Dott lists no Qatari region and its Qatari slugs answer 404 (18 October 2026). Loop had over 500 scooters in 2020 and wer2 over 700 in 2022. wer2, or ATOM, would have to switch the feed on; no one has asked |
| South Africa | Zippy's [authorized rider map](south-african-scooter-feeds.md) now supplies Langebaan's Club Mykonos area. Its systems 2028, 2075 and 2318 still do not provide public GBFS. Cape Town has app polygons but no available scooters were observed |
| Australia | Beam is integrated in [11 collection regions](beam-app-map.md). Lime is covered in Brisbane, since 26 October 2026 in Port Phillip and since 27 October in Canberra, from its rider map; its Gold Coast region, where it rents e-bikes, and its Sydney region, a single small zone in St Peters, held no scooter on 26 October, nor did its Perth region, where the city suspended e-scooter hire in June 2025, on 27 October. About 8,000 scooters in about 20 towns: Brisbane (Lime 1,700 and Beam), Canberra (Lime, about 1,200), Adelaide (Neuron and Beam, about 940), Darwin (Beam, up to 750), Port Phillip (Lime and Neuron, about 460), Townsville, Cairns, Perth's Stirling and Beam's regional towns. Neuron's and Beam's feeds (one company since September 2025) answer 401, Beam's signed-in collector is integrated (see [coverage and verification](beam-app-map.md)), and Lime answers 404 for about 80 town names; no state's or city's open-data portal has positions (Brisbane publishes monthly trip counts). New South Wales's trials (Forster-Tuncurry and Wollongong, to 22 January 2027) send their data to a closed government platform. Flamingo's `sydney` feed is still a static test on 18 October 2026: 2,331 scooters that never move, with new ids at every poll, at Transport for NSW's Crash Lab test site. Neuron's scooters, 4,808 in nine towns, are on the map from Beam's rider map since the end of December 2026 ([how](beam-app-map.md#neuron)): Brisbane, Adelaide, Townsville, Rockhampton, Yeppoon, Bundaberg, Wollongong, Busselton and Port Phillip. Check again on 1 March 2027 |
| Japan | LUUP is now covered through its authenticated rider map in 19 cities, using standing-scooter counts at ports (see [coverage and verification](luup-app-map.md)). Lime is covered in Naha, Tokyo and Yokohama from its rider map; its Tokyo region's Chiba and Kawasaki (Takatsu) zones held no scooter on the morning of 26 October 2026. Private campuses and resorts, and Saitama's sampled ports with no standing scooters, remain outside the reviewed catalog. JOJO and TOCKLE run on Joyride, whose three feed hosts no longer resolve. Beam still lists Osaka City on its page for partner cities, but its rider page no longer lists Japan (both read on 29 October 2026), and the catalog holds no Japanese Beam region. The national open-data hub (ODPT) has bike-share feeds only (docomo bike share, HELLO CYCLING). Of the four bike shares Nagoya works with, two are not on the map (24 December 2026): Charichari, which CityBikes lists in ten towns, publishes no feed, and its website's own map gives each port's place and capacity but no count of bikes; Cariteco Bike is in neither MobilityData's registry nor CityBikes' list |
| Malaysia | Zeus's Kuala Lumpur feed holds 47 scooters, all disabled, last reported two to five years ago. Beam's [authenticated collector](beam-app-map.md) supplies nine collection regions (Penang, empty from 25 October 2026, retired on 1 December), including campus networks in Johor and Sarawak; Neuron publishes no feed |
| Colombia | Lime `bogota` answers but lists no vehicle (16:11 to 17:04 Bogotá time, 15 October 2026, and again at 15:51 on Saturday 24 October). Whoosh's [authenticated Medellín map](whoosh-app-map.md) is integrated; its GBFS feeds remain private. Yango, in Valledupar (400+) and licensed in Medellín, publishes no feed; its Bogotá launch waits for the city's rules. datos.gov.co has nothing. Check again on 1 March 2027 |
| Brazil, Chile | The [signed-out Go Jet adapter](gojet-app-map.md) now supplies 48 Brazilian collection regions (32,263 available scooters) and Santiago and Temuco in Chile (3,713 combined). Brazil has about 45,000 to 55,000 scooters in 50 or more towns, most of them JET's (it claims 40,000 to 50,000 vehicles in 53 cities), with Whoosh in São Paulo, Curitiba and Florianópolis. Chile has about 14,000 in about 20 towns: Whoosh 8,000+, Lime 3,500, JET 2,000+. Whoosh's [authenticated collector](whoosh-app-map.md) now lists nine Brazilian and seven Chilean regions; its GBFS feeds remain private; Go Jet's app signing is reproduced by the Node collector, without a rider account; Lime Chile answers 404 for about 75 slugs. Lime has left Brazil. São Paulo and Rio receive live data for the city's use only, and datos.gob.cl and dados.gov.br have no scooter data. Check again on 1 April 2027 |

Bolt publishes only two public scooter feeds in Europe, Brussels and Liverpool;
its other systems answer 401. Its [rider map](bolt-app-map.md) supplies its
other markets in the covered countries since 25 October 2026. Dott made most regions private in September 2026.

The Middle East and Africa were surveyed on 15 October 2026, from 06:27 to
17:37 UTC: MobilityData's GBFS registry, Dott's country listings and about 110
guessed Dott and Bird slugs each, Lime's, Spin's, Lyft's, Veo's and Zeus's
addresses, a scan of ATOM Mobility's systems, Hopp's town list, the app stores
and the national open-data portals. ATOM's "GBFS disabled" answers mean the
operator has a system but hasn't made its feed public. Survey files are in
`/tmp/scoot-providers/middle-east-africa/`, which isn't kept.

Asia and the Pacific were surveyed on 15 October 2026, with polls from 06:33
to 08:53 and from 19:00 to 20:50 UTC: MobilityData's GBFS registry, the
national open-data portals, guessed Bird, Dott, Hopp, Lime, Neuron, Beam,
Spin and Zeus addresses for each country's towns, a scan of ATOM Mobility's
systems and the operators' sites. Only New Zealand had feeds to add. Survey
files are in `/tmp/scoot-providers/asia-pacific/`, which isn't kept.

Asia and the Middle East were surveyed again on 18 October 2026, with polls
at 10:39, 10:49 and 10:59 UTC: Dott's index
(`gbfs.api.ridedott.com/public/v2/gbfs.json`, 435 feeds of 62 regions, not
all of its European ones), whose 11 Middle Eastern regions are all known, 79 more name-based Dott slugs from Qatar to Japan (all 404), Bird's,
Lime's and Hopp's addresses, ODPT, BODIK and e-Gov in Japan, 175 datasets
of data.go.kr in Korea and the portals of ten Turkish cities. Nothing new
to add. Dott's GBFS 3 feeds answer 401 without a key. Survey files are in
`/tmp/scoot-providers/asia-zones-pass/`, which isn't kept.

Latin America and the Caribbean were surveyed on 15 and 16 October 2026,
with polls from 21:11 UTC on the 15th to 02:11 UTC on the 16th: MobilityData's
GBFS registry, about 860 guessed Hopp slugs, 190 Lime and 185 Bird ones,
Spin's, Lyft's and Veo's addresses, Dott's country listings, a scan of ATOM
Mobility's systems, about 85 OTORide operator hosts, the app stores of 20
countries, the operators' sites and 12 open-data portals. Only Costa Rica and
Bonaire had feeds to add. Survey files are in
`/tmp/scoot-providers/latin-america/`, which isn't kept.

## Dates to check again

Since 24 December 2026 the alert "towns newly empty" tells of a town once, for about 3
days ([Empty feeds](OBSERVABILITY.md#empty-feeds)). The silences named below no longer
hold anything back, and no alert comes when one ends: the dates here are the reminder,
and the dashboard's table "Towns that list no scooter" shows which towns still list
none. A pause that ends is different: a town that comes back from one with no scooter is
reported after 3 days.

The "feed empty" alerts silenced on 8 December 2026 are four silences in
Grafana (Alerting, Silences, created by `scootradar-lane`): `c16d1c0b`, 22
Bird and Spin towns, and `4858ada6`, Hopp Bahrain, both until 4 January 2027;
`31666eff`, six Bolt towns and Lime Rochester, and `ca1073e9`, Lime Ostrava
and České Budějovice and Bolt Rivne, both until 1 April 2027 (`31666eff` was
ended on 23 December: its towns are paused, but Khmelnytskyi, which runs). A fifth,
`94468526`, made on 10 December, holds Hopp Vestmannaeyjar and Húsavík until
1 May 2027, and a sixth, `4e56145c`, made the same day, holds Bird Los
Angeles's "feed stopped" alert until 4 January 2027. Four more were made on 13
December: `d264e59f`, nine winter pauses until 1 April 2027; `a2ce9fb3`, Voi
Tampere, until 1 May 2027; `50f1a480`, JET Torres, until 15 January 2027; and
`b3d13dc3`, the "feed stopped" alerts of sharedmobility.ch's Lime Zürich, Basel
and Uster, until 4 January 2027. Two more came later that day: `6eddd409`, six
Bolt towns in Estonia, until 1 April 2027 (ended on 23 December, all paused), and `e7c2c394`, Ryde Tampere, until
1 May 2027. One was made on 14 December: `925e1dbb`, Dott Helsinki, Kerava and
Vantaa and Lime Clearfield, until 1 April 2027. The same day the four silences
of the 15 December entries, `bf07113d` (Spin Auburn), `ed3a58b2` (Bird
Bloomington and Jacksonville, Spin Tallahassee and East Lansing), `2900cd22`
(Beam Pyeongtaek, Bird Caleta de Fuste, JET's three towns) and `f0129e33` (GCOO
Los Angeles), were extended to 29 December 2026, 08:00 UTC: each feed was still
empty, and pausing or retiring them was the user's call. On 15 December, by the
user's answer (Desk [728]), five were paused, Spin Auburn, Tallahassee and East
Lansing and Bird Bloomington and Jacksonville
([guide](american-scooter-feeds.md#bird-supplement--28-october-2026)), and
five retired, Beam Pyeongtaek
([Korea](south-korean-scooter-feeds.md#beam)), JET's Sorocaba, Matinhos and
Novo Hamburgo ([Go Jet](gojet-app-map.md)) and GCOO Los Angeles
([GCOO](american-scooter-feeds.md#gcoo)), none of their operators having
said that the scooters come back. Bird Caleta de Fuste was not paused: Bird
left Spain on 15 December, and it was retired with Bird's other empty Spanish
feeds on 16 December (below). `bf07113d`, `ed3a58b2` and `f0129e33` can end
once the cache carries the change and `scootradar_feed_paused` reads 1 for the
five paused feeds, and `2900cd22`, which held Caleta de Fuste last, once the
cache carries its retirement.
The pauses are read again on 16 January and 16 March 2027, below. Five more
were made on 20 December: `3e2b3b0d`, Spin Pawtucket, until 16 January 2027;
`54425c45`, JET Fergana and Urgench, until 15 March 2027; `218cd895`, Voi
Kristiansand / Vennesla, Sotra, Moss and Grimstad, until 1 April 2027; and
`fa284698`, Hopp Egilsstaðir, and `d78aca88`, Lime Mississauga, until 1 May
2027. One was made on 21 December: `7221c871`, Dott Bruxelles, until 18
January 2027. On 21 December the eight towns of `54425c45`, `218cd895`,
`fa284698` and `d78aca88` were paused in the catalog instead (Desk [778],
below), so those four silences can end once `scootradar_feed_paused` reads 1
for them. On 22 December 88 more feeds were paused (Winter breaks of 2026,
below): `9af808ac`, `94468526`, `b59dc6c5`, `a2ce9fb3`, `d2170136`,
`a20ca1cf`, `9e7687f7`, `c64c0737`, `6e53e053`, `eb610409` and `cc167d5c`
hold none but paused feeds, and can end the same way.

- **Tuesday 1 December 2026:** Zeus's move to ATOM Mobility. Nothing had
  changed on 20 October 2026, nor on 10 November: the 26 ids still answered
  "GBFS disabled", the empty ones still listed no vehicle, MobiData BW still
  had the same 11 Zeus feeds, and the four `zeus.city` towns were still live,
  though with fewer scooters each day (Bamberg 61 available, from 84 six days
  before; [the audit](german-italian-scooter-feeds.md#zeuss-move-to-atom-mobility-october-2026)).
  Probe the ids that
  answer "GBFS disabled" and the empty ones (82, 183, 184, 186, 187, 191, 192,
  193) for the ten moved towns, and MobiData BW's listing for new Zeus feeds.
  Check that `zeus.city` still lists available scooters in Bamberg,
  Ludwigsburg, Regensburg and Schweinfurt; a feed that lists only disabled
  scooters has frozen, so read that town from its ATOM id. Check again every
  few weeks until the move is done, at one request a second on
  `zeus.rideatom.com`; id 189 is a warehouse.
- **Tuesday 15 December 2026:** OV-fiets (`ns_ov_fiets`), empty since
  6 December (Netherlands, above). Done: the user chose NS's own API
  (Desk [741]), read first from 16 December; a daily read of NS's list and
  openOV's copy follows it until either lists locations.
- **Wednesday 16 December 2026:** Bird's nine Italian and Spanish entries
  (`bird_it_rome`, `bird_it_napoli`, `bird_it_palermo`, `bird_es_gijon`,
  `bird_es_app_oviedo`, `bird_es_app_getafe`, `bird_es_pajara`,
  `bird_es_caleta_de_fuste`, `bird_es_playa_de_las_americas`). Bird stopped
  renting in Italy on 30 November 2026 and stops operating on 15 December,
  company sources told
  [OKDIARIO (1 December 2026)](https://okdiario.com/okgreen/bird-quiere-desmantelar-red-5-000-patinetes-bicicletas-espana-sin-indemnizar-sus-trabajadores-21316029),
  which names Gijón, Oviedo and Getafe. On 8 December its feeds still listed
  37 scooters in Rome, 19 in Naples, 18 in Gijón and 12 in Playa de las
  Américas, and none in the other five. Retire each entry once its feed
  reads empty, not before the 16th. Gijón, Oviedo, Getafe and Pájara have no
  other operator and leave the map's towns then: take `es:Gijón` and
  `es:Getafe` out of Spain's featured towns (`data/countries.json`) for the
  next largest still served, and take the `city` and the `map:` links to
  those towns, and Bird's tables, out of the Spanish guides (Gijón, how to
  rent, the rules), whose pages stay.
  Done on 16 December for the seven whose feeds listed no scooter over the
  three days before: Naples, Palermo, Getafe, Oviedo, Pájara, Caleta de Fuste
  and Playa de las Américas (Playa de las Américas had 12 on 8 December).
  Getafe, Oviedo and Pájara's Costa Calma and Morro Jable left the map's
  towns; Naples, Palermo, Caleta de Fuste and Playa de las Américas keep
  their other operators. Santa Cruz de Tenerife (Dott) took Getafe's place
  among Spain's featured towns, Spain's credits no longer name Bird's rider
  map, and the guides that named Bird there say it left in December 2026
  (Tenerife and Fuerteventura in Spanish and English, how to rent and the
  rules in Spanish, renting abroad in Icelandic). The map lists Bird in
  those towns with a waving hand until its month is over
  ([departed providers](departed-providers.md)). Rome's feed still listed up
  to 5 scooters and Gijón's up to 14: read again on 18 December (below).
- **Wednesday 23 December 2026:** Bird Rome and Gijón (`bird_it_rome`,
  `bird_es_gijon`), the last two of Bird's nine Italian and Spanish entries,
  which listed up to 5 and 14 scooters over the three days before 16
  December, after Bird left Italy on 30 November and Spain on 15 December.
  Retire each once its feed reads empty over three days. When Gijón goes it
  leaves the map's towns: take `es:Gijón` out of Spain's featured towns for
  the next largest still served, and the Gijón guide's `city`, the `map:`
  links to Gijón and Bird's tables, rows and sources out of the Spanish
  guides (Gijón, how to rent, the rules), whose pages stay. Rome keeps Dott
  and Lime. Whatever they read, both come out with their waving hands by 15
  January (below).
  Read early, on 18 December: over the three days before, Rome's feed listed
  up to 4 scooters (3 that night) and Gijón's up to 12 (5), both read
  without a failure, so both stay and nothing more is planned for them: they
  come out on 15 January with the other departed towns.
- **Mid-December 2026:** Rome's operator selection. Bids closed at 15:00 on
  Monday 2 November 2026
  ([Roma Servizi per la Mobilità](https://romamobilita.it/eventi-e-news/selezione-operatori-servizi-di-micromobilita-sharing/),
  unchanged since 29 October). Nine companies bid, seven for e-bikes and
  scooters and two for e-bikes only, none named
  ([Roma Servizi per la Mobilità, 6 November](https://romamobilita.it/primo-piano/bici-e-monopattini-sharing-verso-il-nuovo-affidamento-nove-grandi-aziende-per-la-selezione/)).
  A commission ranks the bids, with no date set; on 17 November Il Messaggero
  expected the award "nelle prossime settimane"
  ([Il Messaggero](https://www.ilmessaggero.it/roma/metropoli/bici_monopattini_roma_concessioni_sharing_controlli-9894096.html)).
  The first three scooter operators then get permits, with 150 days from the
  permit to start.
  Rome's scooter permits ran to 31 August 2026 and are extended (D.D. QG
  1649/2026) "limitatamente al periodo strettamente necessario alla
  conclusione della nuova procedura di selezione" (D.D. QG 1803/2026, 24
  September); the press gives 31 October as their end and says they run on
  "in regime di proroga" until the award, and no act found re-dates them.
  After a man hit by a private scooter on 6 November died, the mayor
  announced an independent commission of experts to weigh "un'eventuale
  eliminazione dello sharing", with no members or deadline named
  ([La Capitale, 17 November](https://www.lacapitale.it/articolo/monopattini-roma-gualtieri-commissione-sharing-cervellati));
  no report says the selection is paused. On 21 November no ranking was
  published and no appeal to the TAR was found, and over the 14 days before,
  the cache's daily highs in Rome were 3,550 to 4,230 Bird, 4,020 to 4,220
  Dott and 4,640 to 5,460 Lime scooters. The call asks the winners for GBFS
  and MDS data shared with Roma Servizi per la Mobilità and "terze parti",
  not for a public feed or a licence (Avviso art. 6.5, Allegato E).
  MobilityData lists no other Rome scooter feed: Cooltra Rome's lists mopeds
  and e-bikes. Check the ranking, any act on the current permits, the
  commission's findings, and whether the winners publish; until then Bird's
  count in the cache is the daily signal.
- **Mid-December 2026, a Thursday or Friday evening in Riyadh:** Dott
  Riyadh, in Boulevard City (`riyadh`): 93 to 99 scooters and about 10 rides
  on 15 October 2026. On Friday 23 October, with Riyadh Season open there, it
  held 44 or 45, and in 8.5 minutes from 20:49 Riyadh time none moved more
  than 50 m. On Saturday 21 November it held 47 or 48, all on 600 m of
  Boulevard City, polled 16 times five minutes apart from 19:53 to 21:09
  Riyadh time: none moved more than 50 m, none left the feed and one came,
  so it stays off. Dott's Sports Boulevard region (`sbf`), polled with it,
  held 29 or 30 scooters and 53 e-bikes at one spot (24.924° to 24.927° N),
  and no scooter was ridden. On Saturday 26 December, in five polls from 21:11
  to 21:31 Riyadh time, `riyadh` held 50: none moved more than 50 m, left or
  came. If a longer poll in December finds neither ridden, stop checking
  until the next Riyadh Season. Poll it every five minutes; Dott renews ids after each trip, so
  count rides as the [Saudi guide](saudi-scooter-feeds.md#rides) does, and
  add it to `data/saudi-scooter-feeds.json` if it is ridden. Read Dott from
  Netcup.
- **After 4 November 2026:** Auckland's two-year e-scooter licences, for
  Flamingo and Lime, expire in November 2026, and the council holds no new
  round
  ([Auckland Council](https://www.aucklandcouncil.govt.nz/en/licences-regulations/e-scooter-licences-regulations-auckland.html)).
  Check that Flamingo's `auckland` feed still lists scooters that are
  ridden; if it empties, take it out of `data/new-zealand-scooter-feeds.json`.
  On 14 November 2026, at 07:33 on a Sunday morning in Auckland, the feed
  listed 1,278 scooters. Five minutes later it listed 1,289: 3 had left and
  14 had come in, 11 of them where none had stood. Lime's 27 Auckland groups
  held 1,438. Both still run.
- **November 2026:** Beaumont's pilot runs "until the end of October 2026",
  and Lime's licence there to the end of 2026. Check that Lime's Edmonton feed
  still holds scooters in Beaumont, and whether the town goes on in 2027;
  remove its area from `lime_ca_edmonton` if it doesn't. Check again in April
  2027. On 1 November 2026 the feed still held 60 scooters in Beaumont, and
  the town's page named no plan for 2027; last year the scooters left on 15
  November. That evening it held 16 there. Edmonton's feed, Beaumont with it,
  is paused from 2 December (Winter breaks of 2026, below).
- **November 2026:** Lime's Regina, Waterloo Region, Lacombe and Blackfalds
  markets, from its rider map since 27 October 2026. None of the four
  publishes a season ([Canada's winter section](canadian-scooter-feeds.md#winter)):
  if Lime takes its scooters in, pause each from the day it empties until
  spring, as Leduc. Lacombe and Blackfalds emptied in October (their "feed
  empty" alerts are silenced to 1 May 2027); on 1 November Regina's daily
  peak was still about 160 to 180. Lime took Waterloo Region's scooters in
  on 1 November (about 470 that morning, 16 of its 17 groups empty by the
  evening), and it is paused from that day until 1 April. Regina still held
  150 on the evening of 1 November and listed its last scooters on 15
  November; its alerts are silenced to 1 May 2027 (below).
- **November 2026:** Bird's rider-map towns, from its map since 28 October
  2026. Only Penticton announced its end (below); Kamloops's agreement with
  Bird runs to 1 November, Cranbrook's last two seasons ended that day,
  Okotoks's scooters "will soon be removed", and Medicine Hat, Brampton,
  Oshawa, Cochrane, Vernon, Mankato and Bloomington have emptied for the
  winter before, by Bird's or the town's choice ([Canada's winter section](canadian-scooter-feeds.md#winter)). Pause
  each from the day its area empties until spring, as Leduc. Spruce Grove's
  emptied on 28 and 29 October and is paused from 29 October. On 1 November
  Penticton held 1, and Medicine Hat (38 on 28 October to 12) and Okotoks (40
  to 24) were falling; Kamloops (162), Cranbrook (35) and the others held
  theirs. Medicine Hat held 1 from the morning of 1 November and is paused
  from that day until 1 April. On the evening of 1 November, Kamloops held
  145 (its city has the scooters stored by 1 December), Cranbrook 23,
  Okotoks 21, Vernon 106, Oshawa 117, Brampton 103, Cochrane 54, Bloomington
  228 and Mankato 30. Cochrane, Cranbrook and Okotoks held none in the sweeps
  of the afternoon of 2 November, and are paused from that day until 1 April.
  On 2 November Kamloops held 143, Vernon 94, Oshawa 50, Brampton 56,
  Bloomington 239 and Mankato 38. Oshawa held none from 4 November, its city saying the
  program "paused for the cold, snowy months" as of 2 November, and is paused
  from that day until 1 April (below). Brampton held 7 on 5 November and
  none from the evening of 6 November, and is paused from 7 November until 1
  April; its city gave the 2026 season no end. Kamloops and Mankato are paused
  from their first empty day (Winter breaks of 2026, below).
- **Saturday 28 November 2026, or a Saturday after:** Hatta, in Dott's Dubai
  feed, by day: 12 or 13 scooters, which none rode on 15 October 2026. On the
  evening of Saturday 21 November it held 24, and none moved, left or came in
  16 polls five minutes apart from 20:53 to 22:09 Dubai time. If they
  are ridden, add Hatta as an area of `dott_ae_dubai`, with bounds of Dott's
  Hatta zone plus 1 km.
- **Late November 2026:** Dott Sharjah, at University City: 93 to 96
  scooters and about 7 rides in 11 hours on 15 October 2026. On Saturday 26
  December it held 84, and in five polls from 22:11 to 22:31 Dubai time none
  moved more than 50 m, left or came: too short a look to settle it. Add it if
  a day's poll finds it ridden more as the weather cools.
- **Early 2027:** Bird Halifax (`bird_ca_halifax`), empty since 2 December
  2026. The pilot ended on 30 November, the scooters and e-bikes were taken
  in, and the council decides early in 2027 whether shared scooters come back
  ([The
  Laker](https://thelaker.ca/shared-micromobility-pilot-project-concludes-as-shared-e-scooters-and-e-bikes-removed-for-winter/),
  read on 22 December), so it is not paused as a winter break. The city's own
  page says the same: the pilot "will conclude for the season on Monday, Nov.
  30", its two years end with it and a report goes to the council early in 2027,
  while Bird's list of towns still names Halifax (both read on 23 December). The
  map shows the town empty without a word meanwhile. Its "feed
  empty" alert is silenced in Grafana until 1 May 2027 (`fb3a3258`). Retire it
  if the council ends the scheme or chooses another operator.
- **December 2026:** Al Ain, in Dott's Abu Dhabi feed (16 to 18 scooters), and
  Dott Ras Al Khaimah (32 to 34): about 2 rides each on 15 October 2026. Ras
  Al Khaimah held 28 to 30 on Saturday 26 December: in five polls from 22:11 to
  22:31 Dubai time a few came and none moved more than 50 m. Add
  each if it holds about ten scooters that are ridden.
- **December 2026:** London's trial, in its third phase since September 2026
  under two contracts, one of them Lime's: see who holds the other, and
  whether Transport for London publishes the scooters' data.
- **1 December 2026:** the EU's rule on multimodal travel information
  (Delegated Regulation (EU) 2024/490) requires shared-scooter availability on
  each country's national access point for the cities on the main EU transport
  network, among them Vienna and Warsaw, and in Spain Santa Cruz de Tenerife,
  Oviedo, Murcia and Las Palmas. Austria, Spain, Portugal, Poland and the
  Netherlands may publish feeds then. Portugal's access point already lists
  Bolt's GBFS, on request; look there for Lime and Bird too. Look on
  Germany's Mobilithek for Bolt, Voi and Lime outside Baden-Württemberg. So may Slovenia, for Ljubljana: look
  for Bolt's feed 359 there, or at `mds.bolt.eu`, and for an official Kvik
  feed. On 18 October 2026 none of these access points held scooter
  positions: Austria, Bulgaria, Czechia, Denmark, Estonia, Finland, Greece,
  Ireland, Italy, Lithuania, Luxembourg, the Netherlands, Poland, Romania,
  Slovakia and Slovenia. On 1 December 2026, from 20:10 to 20:31 UTC, still
  none of them, nor Spain's, Portugal's or Germany's, listed scooters. The
  Netherlands' national feed (CROW, open) has bikes, cargo bikes, mopeds and
  cars but no scooter, though its listing names scooter sharing; Ireland's
  has had Dublin's three bike shares since 2022; Germany's Mobilithek relays
  the NRW hub's Bolt, Voi, Lime and Dott feeds on registration and approval
  only; Bulgaria's new access point (sipbg.gov.bg/bgnap) has public transport
  only. Check them all again by 15 December.
- **5 December 2026 (done):** JOLT in New Zealand, polled on the afternoon of
  Saturday 5 December, from 13:55 to 17:01 New Zealand time (38 polls).
  `hutt_valley`, which held no scooter on the afternoon of Sunday 18 October
  and had none ridden on the morning of Wednesday 2 December, had 40
  scooters in Lower Hutt and 20 in Upper Hutt, with 9 and 2 rides. Lincoln,
  in `selwyn`, had 10 and one ride, perhaps two, as on the morning of 2
  December (13 and one). Both were added that day. Napier, empty in October,
  had 29 scooters and 6 rides on 2 December and was added.
- **17 December 2026:** Leoben (`dott_at_leoben`). Its council banned
  e-scooters from the town centre on 24 September 2026, then suspended the
  ban once the ministry held, under the 36th StVO-Novelle, that a pedestrian
  zone may not treat e-scooters and bicycles differently. The council takes
  the town centre's access rules up again on 17 December
  ([the city's statement](https://data.europa.eu/data/datasets/3611ae56-5be2-426b-8e6c-da35ba95b0bb),
  on data.gv.at, CC BY 4.0). Nothing is drawn until it decides.
- **20 December 2026:** Costa Rica's Ley 10834, which adds "movilidad
  activa" to the traffic law twelve months after it was published (Alcance
  164 to La Gaceta 239, 19 December 2025). Read its official text, and
  art. 124 of Ley 9078 on SCIJ, and update the
  [Costa Rican guide's rules](costa-rican-scooter-feeds.md#rules) if either
  says anything of e-scooters.
- **Early December 2026:** Bærum's and Asker's winter dates. Both towns close
  renting in winter (Bærum's season ended on 10 December in 2025), and
  neither had published a date by 21 November 2026: Bærum's page was last
  updated on 27 April, Asker's on 21 August, and still says the season is
  under way. Bærum's rules close the service while snow, ice or other
  conditions make it unsafe, as its kommunedirektør decides
  ([FOR-2026-02-04-201](https://lovdata.no/dokument/LF/forskrift/2026-02-04-201),
  § 13), so its end follows the weather, not a set date; Asker's leave the
  season's start and end to the permit's announcement
  ([FOR-2026-02-03-213](https://lovdata.no/dokument/LF/forskrift/2026-02-03-213),
  § 12). Ryde and Voi hold both towns' permits from 8 May 2026 to 31 March
  2028 ([Ruter](https://www.mynewsdesk.com/no/ruter/pressreleases/stort-steg-for-delt-mikromobilitet-i-asker-og-baerum-3448000)).
  Ryde began taking in its Asker scooters on 9 November, with snow forecast
  ([Budstikka](https://www.budstikka.no/snovarsel-tar-inn-elsparkesykler/s/80-55-41166)):
  the cache's daily high of `ryde_no_asker` fell from 652 on 7 November to
  21 on 12 November and 2 to 21 since. `ryde_no_baerum`'s fell from about
  2,200 to about 720, and `voi_no_baerum_asker` still held about 615 on 21
  November. Once the towns set dates, give the three feeds a `seasonal`
  window, as Lillestrøm's; if they set none, pause each from the day it
  empties until spring. Read on 15 December: Asker had set none, and
  `ryde_no_asker` had held at most one scooter from 2 December, so it is
  paused from that day until the streets are clear (Desk [738]), its alerts
  quiet until 1 May 2027. `ryde_no_baerum` fell from about 610 on 8 December
  to 4 or fewer from the 13th, and `voi_no_baerum_asker` from 571 on 30
  November to 13 on 15 December (Bærum's season ended on 10 December in
  2025). By the user's answer on Desk [743] ("Ryde now, Voi when empty"),
  `ryde_no_baerum`, at 44 on 11 December and 2 by 09:00 UTC on the 12th, is
  paused from 12 December until the streets are clear, as Asker's, and
  `voi_no_baerum_asker` is paused, without another card, once it has shown
  no scooters for three days in a row: a scheduled read checks it each
  morning from 19 December. It listed five at most until the 27th, two or one
  on the 28th and none from the afternoon of the 29th, so it is paused from the
  28th by the rule of the winter breaks of 2026 (a stray or two count as none,
  below). The dock now says Bærum and Asker are off season while no scooter is
  in view.
- **Early December 2026:** Ryde Bodø, paused from 1 December to 1 April by
  the season Bodø kommune gave for 2025. If its scooters are still ridden
  after 1 December, the 2026 terms changed: drop the pause.
- **Late November 2026:** Lime's and Spin's St. Paul season is "typically"
  mid-April to mid-November (the 2026 agreements estimate "on or around November
  15th", and the City may extend it to 31 December), Veo Cedar Rapids' may run through November, the University of
  Toledo's Veo fleet goes from mid-November, and Veo Rochester's in
  mid-December. None has a fixed date, so the catalog pauses none. Check that
  the feeds empty when the fleets go; if one keeps listing available scooters
  through the winter, look for the city's dates and add a `seasonal` window.
- **When Hoppy starts in Gijón, expected in late December 2026:** the Gijón
  guide (`alquiler-patinete-electrico-gijon`), which says nobody rents there and
  Hoppy is coming, and Gijón's row in `alquilar-patinete-electrico`: Hoppy's
  price, its zone and its app, each from Hoppy's or the city's page. On 29
  December it had not started that anyone said: miGijón's piece, updated on the
  21st, still called the service suspended, and [Hoppy's list of
  towns](https://behoppy.eu/es/partners/ciudades/) named no town in Asturias.
  The same on the 31st. Look again on 5 January 2027.
- **31 December 2026, 21:00 UTC, to 1 January 2027, about 09:00:** New Year's Eve, on which
  Bolt rents no scooter in some countries. Falling to none there is no outage, and the map
  needs no word for a stop of a few hours. Read on 30 December:
  - Lithuania: from 00:00 to 08:00 on 1 January, by Bolt
    ([Atvira Klaipėda, 29 December 2026](https://www.atviraklaipeda.lt/2026/12/29/issinuomoti-bolt-automobiliu-ir-paspirtuku-naujuju-metu-nakti-nepavyks/)).
  - Poland: nothing announced for 2026 yet, but it was so each year, last from 22:00 to
    06:00 ([Częstochowa, 31 December 2025](https://www.czestochowa.pl/hulajnogi-bolt-wylaczone-w-sylwestra2)).
    Latvia: the cars this year, by the press so far; the scooters too in 2025.
  - Estonia: Bolt's scooters are off the streets for the winter already
    ([ERR, December 2026](https://rus.err.ee/1610234980/v-novogodnjuju-noch-nelzja-budet-vzjat-v-arendu-avtomobili-bolt)).
  - Brussels: no e-scooter may be ridden, private ones included, from noon on the 31st to
    09:00 on the 1st, and the shared ones had to be off the streets by the 30th
    ([Bruxelles Today, 24 December 2026](https://www.bruxellestoday.be/actualite/nouvel-an-bruxelles-trottinettes-interdites1.html)).
  - Nothing was found for Voi, Dott, Lime or Ryde, nor for France, Germany, Italy, Norway or
    Sweden.
- **Early February 2027:** shared bikes in Brussels. New operators may run them until the
  spring of 2028, 2,500 each, and two more firms are said to come beside Bolt, Dott and Voi
  ([L'Avenir, 29 December 2026](https://www.lavenir.net/regions/bruxelles/2026/12/29/les-trottinettes-partagees-bannies-des-rues-de-bruxelles-des-ce-vendredi-1er-janvier-2027-une-mesure-pro-securite-routiere-CYOR7XRE2JEETDWP6SWM6FGRTI/)):
  look for them. Lime told BRUZZ it wants to be back with bikes by January, once the region
  agrees ([15 December 2026](https://www.bruzz.be/actua/mobiliteit/dott-haalt-op-30-december-deelsteps-weg-uit-brussel-2026-12-15)):
  the three Brussels guides name it so, and their table of bike prices is of 31 December.
- **End of March 2027:** Rome. A commission of the mayor's says within 90 days of late
  December 2026 whether the city keeps shared scooters
  ([RomaIT, 26 December 2026](https://www.romait.it/roma-monopattini-e-biciclette-gualtieri-istituisce-una-commissione-allo-studio-anche-lo-stop-allo-sharing.html)).
  Nothing is decided.
- **11 January 2027, also:** Dott Santa Cruz de Tenerife
  (`dott_es_santa_cruz_de_tenerife`) fell from 92 scooters on 9 December 2026 to 26
  on the 23rd, 7 on the 30th and 3 on 2 January, where the city authorises 646.
  No notice was found, nor how long the authorisation lasts. Read the city's page, Diario
  de Avisos and RTVC once Epiphany is over; if one of them says it ended, treat it as a
  departure ([the rule](departed-providers.md#who-decides)).
- **4 January 2027, also:** Bird Eau Claire (`bird_us_eau_claire`): 111 scooters on 26
  December 2026, 30 on the 29th, all in one yard, none since 08:00 UTC on the 30th. Its last
  winter break ended in mid-March
  ([715 Newsroom, 18 March 2025](https://715newsroom.com/2025/03/18/bird-scooters-fly-back-to-eau-claire/)),
  and its 2026 season was a good one, by the press. It waits, as every town of Bird's and
  Spin's in the United States
  ([no scooter there since 1 January](bird-app-map.md#no-scooter-in-the-united-states-since-1-january-2027)):
  nobody has said what becomes of them.
- **1 January 2027:** four departures of the turn of the year are in
  [`data/departed-providers.json`](../data/departed-providers.json) already, dated 1
  January: the map says so from that day, and only where the operator lists no scooter in
  view. Read again on 30 December, none has changed: no delay, and the court rejected the
  petition against Holon's. On 1 January, 10:00 UTC: Holon, Brussels (3 Bolt scooters) and
  Uppsala (none) are empty; Spin still lists 103 scooters in Tampa, 468 two days before, and
  66 on the 2nd. Take each area out once its month is over (30 January), with its feed
  if nothing else is read from it.
  - Brussels's ban starts: Bolt (`bolt_be_bruxelles`, 2,412 scooters on 21 December and 677 on
    the 26th and 12 on the 30th, beside its e-bikes, which stay). Dott's scooters went on
    18 December (17 January, below).
  - Holon, Israel, ends shared scooters; Lime, Dott and Bird may rent until 31 December and
    the shared bikes, Lime's too, stay
    ([news08, 30 November 2026](https://www.news08.net/holon-shared-electric-scooters-end-january-2027/);
    kipa.co.il, 1 December 2026). On 1 January five scooters were left in the middle of the
    city, beside 163 of Lime's e-bikes, and Lime's and Dott's zones close the whole of it to
    scooters. The guide says so since that day.
  - Tampa, Florida, ends Spin's contract, and Lime is the only operator (Yahoo News, 24
    December 2026), ahead of its end on 5 November 2028. Spin listed 471 scooters there on 25
    December. The guide names Lime alone since 1 January.
  - Uppsala refused Lime a new permit, and its scooters must be gone by the turn of the year
    ([UNT, 2 December 2026](https://www.unt.se/nyheter/uppsala/artikel/uppsala-kommun-stoppar-limes-elsparkcyklar/rkygd5vj);
    nu.se, 6 December): 93 on 10 December, 4 on the 26th. The refusal runs to 9 May 2027: look
    for Lime again on the 10th. Kick is said to come: add it only once it is there.
- **1 January 2027:** Münster's cap goes from 6,400 scooters to 4,000 and its
  fee doubles; Bolt, Dott, Qick and Voi listed 4,616 on 23 December. A drop
  there is no outage.
- **4 January 2027, then the first Monday of each month:** read the city zones
  and the guides against the map again, by script and from public feeds only.
  Zones: `node scripts/update-city-zones.mjs`, then `npm run generate:providers`,
  `npm run check:providers` and the counts in `src/lib/cityZones.test.ts` and
  `src/lib/useCityZones.test.tsx`. Guides: compare the price tables and every
  "isn't on the map" with what the cache holds. On 24 December Wien, Aachen
  and Hamburg did not answer and kept their last zones.
- **21 June 2027:** Campo Grande. Agetran authorised JET
  (`jet_br_campo-grande`) and Whoosh (`whoosh_br_cgr`) again on 23 December 2026, for up to
  180 days, renewable once
  ([A Crítica, 29 December](https://acritica.net/cidades/patinetes-whoosh-autorizacao-agetran-nova-fase-testes-campo-grande-jet/)).
  A public call for operators is to follow, without a date. Put what comes next in the guide
  (`e-scooters-campo-grande`).
- **3 January 2027 to mid-February:** Veo in Columbus had no scooter out from
  27 December to 16 February last winter
  ([WOSU, 19 February 2026](https://www.wosu.org/politics-government/2026-02-19/columbus-dept-of-public-service-releases-report-on-shared-mobility-services)).
  Nothing was announced for this one. Its scooters go down by steps, from 374 on
  23 December to 185 on the 27th, its e-bikes hardly, from 628 to 543. If the
  scooters are gone for three days, pause it from the first of them.
- **11 January 2027:** three towns whose only operator's
  permit was for 2026, with no word found on 24 December or 2 January of what follows. All
  three still had their scooters on the 2nd. The end of any is a departure: list it by
  [the rule](departed-providers.md#who-decides).
  - Spokane (753 scooters): Lime's contract ended on 31 December unless extended; the city's
    own papers provide for two more years, twice
    ([Spokesman-Review, 14 May 2026](https://www.spokesman.com/stories/2026/may/14/lime-scooter-hopes-to-expand-in-spokane-makes-prom/);
    guide `e-scooters-spokane`). Read its scooters in Spokane Valley too.
  - Uster (92): Lime's contract ended with the year, and the next tender is planned
    for 2027
    ([blue News, 19 November 2026](https://www.bluewin.ch/en/news/swiss-city-is-now-cracking-down-on-illegal-parkers-li.3678848)).
  - Rheine (237): Dott's permit is "für das Jahr 2026"
    ([Stadt Rheine](https://www.rheine.de/stadtentwicklung-wirtschaft/mobilitaet-und-verkehr/mobilitts---verkehrsplanung/mobilitaet/10570.E-Tretroller-in-Rheine.html));
    the guide (`e-scooter-rheine`) gives that year.
- **Mid-January 2027:** facts in guides that the new year settles. None was found on 2 January.
  - București: which operators hold the city's authorisation under the rules
    in force from about 26 December, and that Splash is gone.
  - Napoli: who applied by 31 December for the next three years.
  - Potsdam: whether the 39 parking places planned by the end of 2026 are there.
  - Agreements that ran to 31 December 2026, still right as the guides write them, but the
    next ones are to be named: Washington, D.C. (DDOT's permits for 2027–2028), Kansas City
    (Bird's cooperative agreement), Raleigh (the new agreement, due by 1 January), Mannheim
    (Voi, Dott and Bolt), and Modena's weekend closure of the centre.
  - Turkey: the police's list of the 2027 fines, for the guides of Istanbul and Antalya, which
    give those of 2026 and the rise of 27.83 % in force since 1 January.
  - Poland: a draft would let shared scooters be left only at marked points
    "od 1 stycznia 2027"; on 12 October it was still being written
    ([Instalki](https://www.instalki.pl/news/internet/hulajnogi-elektryczne-zakaz-parkowania-nowe-przepisy/)),
    and no adoption was found.
  - Colombia: Resolución 20263040030675 of 4 August 2026 asks for a helmet,
    reflective clothing at night and a plate on every vehicle, from 1 January
    2027 by the press
    ([Telemedellín](https://telemedellin.tv/mas-de-250-accidentes-patineta-electrica-medellin/)).
    No guide is about Colombia yet.
- **Mid-January 2027:** Lyon. Dott's permit ends on 28 February 2027 and the
  city wants one operator after it, applications closed on 2 October 2026; no
  winner was found on 24 December. A new name means a new feed on 1 March.
- **Mid-January 2027:** Bird Indianapolis (`e-scooters-indianapolis`), 83
  scooters on 24 December against about 650 in October, with no reason found.
  Bird's own [list of cities](https://bird.co/) still names it, and no longer
  names Phoenix, Mesa or Scottsdale.
- **5 January, then 15 April 2027:** Lime in St. Paul (`lime_us_app_st_paul`),
  paused from 1 January until the streets are clear, as its season cannot run
  past 31 December and starts again about 15 April. The snowstorm of 23 December
  2026 took all its 77 scooters off, and Minneapolis's 396
  (`lime_us_app_minneapolis`); 37 and 382 were back on the 28th, five days later, and 86 in St. Paul on the 30th.
  Neither Lime nor the cities had said a word, so a town emptied by one snowstorm
  waits a week for its pause. 81 stood in St. Paul on 2 January, and the map shows them: if they
  are still there on the 5th, the City let them stay, and the pause comes out. Milwaukee, all
  year round, went from 1,211 scooters on 22 December to 664 on the 27th.
- **7 January 2027:** Ludwigsburg. The city's contracts with Dott and Zeus ended
  with 2026, and Lime and Voi replace them from 1 January 2027, at most 200
  scooters each
  ([Stadt Ludwigsburg, 16 November 2026](https://www.ludwigsburg.de/start/rathaus+und+service/neue+anbieter+fuer+e-scooter-sharing+ab+2027.html)).
  Zeus's own feed (`zeus_de_ludwigsburg`) has listed its 162 scooters as all
  disabled since 28 November 2026, and Dott's (`dott_de_ludwigsburg`) none on 2 January, when
  no scooter of Lime's or Voi's stood in the town yet. Both have left: the map says so from
  the release of 5 January. Voi's arrive on the map through MobiData BW's state feed
  (`voi_de_bw`), whose bounds cover the town; Lime has no German market feed near it, so look
  for Lime's Ludwigsburg market and add it. Once they are there, write the guide again
  (`src/guides/de/e-scooter-ludwigsburg.ts`) with what each app shows.
- **7 January 2027:** Dott Stuttgart (`dott_de_stuttgart`), 877 scooters in the last days of
  December 2026 and none since 13:00 UTC on 1 January. The city's permits, Dott's among them,
  ended on 31 December, and nobody has said who holds the next ones: read the city's press
  page, the council's papers and the Stuttgarter Zeitung once the offices are open again. If
  Dott is not among them, it has left
  ([the rule](departed-providers.md#who-decides)). Both guides (`e-scooter-stuttgart`,
  `e-scooters-stuttgart`) say that it has no scooter left, and still give its price.
- **20 January 2027:** Nashville. Bird and Spin asked to hand their contracts to "Bolt Services
  US, Inc."; the commission's meeting of 15 December 2026 was cancelled, and the next is on 19
  January ([its page](https://www.nashville.gov/departments/transportation/boards/transportation-licensing-commission)).
  Spin's list there fell from 477 scooters to 321 around the turn of the year and Bird's from 195 to 112.
- **5 and 9 January 2027:** Deer in Asan (276 scooters on 24 December 2026, 7 on 2 January),
  Incheon (345 and 48) and Hoengseong (22, none since 31 December), taken away by day. Deer's
  app is being merged into Swing's
  ([App Store](https://apps.apple.com/kr/app/id1455718957)), and nothing names a town. Does
  Swing's count rise in the same towns?
- **9 January 2027:** towns that emptied around the turn of the year with no word from the
  operator, the city or the press on 2 January: nextbike Banja Luka (bikes, none since 31
  December), Bolt Cluj-Napoca and Lime Sibiu (none since 30 December), Lime Nyíregyháza (121,
  then 5 since 1 January; the city has banned scooters from its narrow centre since 28
  November), Dott Cagliari (2; its concession runs to about April 2028), Bolt Reykjavík (7; in
  January 2025 it took them in for a time for the weather), Felyx Nijmegen (e-bikes, none since
  1 January), Voi Kristiansand and Vennesla (63; in December they came back after a week), MoVe
  in New Brunswick (none since 31 December; a winter break is likely, and not announced) and JET
  Namangan (1). Each waits for its proof, and shows again by itself if its scooters return.
- **4 January 2027:** Bird's and Spin's departures. Bolt is buying Spin, which
  leaves California with the deal, pending approval
  ([SF Standard, 1 December 2026](https://sfstandard.com/2026/12/01/spin-ends-san-francisco-scooter-operations-plans-exit-california/)),
  and Bird is leaving dozens of cities, every one in Italy and Spain among
  them, and has asked some to pass its permits to Bolt
  ([Gadget Review, 2 December 2026](https://www.gadgetreview.com/?p=435072)).
  From 27 November to 5 December 2026 the US feeds listing scooters fell from
  35 to 24 for Bird and from 35 to 21 for Spin, and Bird's from 11 to 5 in
  Portugal, 7 to 2 in France and 5 to 2 in Spain, while its rider map kept
  listing its other towns (Austin about 2,850, Charlotte about 900): not our
  account. Twenty emptied from 28 November to 2 December: Bird Santa Monica,
  Culver City, Long Beach (up to 989 scooters in the fortnight before),
  Sacramento, Mesa, Scottsdale and St. Louis (`bird_us_santa_monica`,
  `bird_us_culver_city`, `bird_us_app_long_beach`, `bird_us_app_sacramento`,
  `bird_us_app_mesa`, `bird_us_app_scottsdale`, `bird_us_st_louis`); Spin Santa
  Monica, SDSU, UC San Diego and Davis (`spin_us_app_santa_monica`,
  `spin_us_app_sdsu`, `spin_us_san_diego`, `spin_us_davis`; Spin's own San
  Diego feed listed none on 5 December, and since 29 December 143 in one spot on
  UC San Diego's campus, a stored fleet the map leaves out, as
  [the university](https://transportation.ucsd.edu/campus/shared.html) says that
  Spin ended its operations in California and looks for a docked system instead); Bird Palermo (up to 1,388), Getafe,
  Oviedo and Pájara (`bird_it_palermo`, `bird_es_app_getafe`,
  `bird_es_app_oviedo`, `bird_es_pajara`); Bird Coimbra, Maia and Covilhã
  (`bird_pt_coimbra`, `bird_pt_maia`, `bird_pt_app_covilha`); and Bird Agen and
  Châlons-en-Champagne (`bird_fr_agen`, `bird_fr_chalonsenchampagne`). No
  notice found names the Portuguese, French or Arizona towns or St. Louis.
  Their "feed empty" alerts are silenced in Grafana until 4 January 2027,
  08:00 UTC. Then retire those still empty, check that Bolt's town is on the
  map where it took the permit, and update the guides that name Bird or Spin
  there (Long Beach, San Diego, Santa Monica, Palermo, Coimbra). Bird Palermo,
  Getafe, Oviedo and Pájara were retired on 16 December (above).
- **4 January 2027:** Bird's and Spin's departures, the towns that emptied
  from 3 to 8 December 2026. Bird's public feeds listed 32,038 scooters a
  fortnight before 8 December and 10,562 that day, Spin's 12,452 and 5,737:
  Italy fell from 5,430 to 57, Portugal from 4,226 to 66, Spain from 1,552
  to 30, France from 1,545 to 94 and Bird's Swiss feeds from 1,053 to 64,
  while Israel kept its 3,100. Los Angeles (`bird_us_los_angeles`, from 6,321
  to 8), New York, Dallas and Yonkers (`bird_us_new_york`, `bird_us_dallas`,
  `bird_us_app_yonkers`) and Spin San Francisco (`spin_us_san_francisco`,
  from 2,799 to none); Rome and Naples (`bird_it_rome`, from 3,472 to 38,
  `bird_it_napoli`), where Bird's rider map over the centre of Rome listed
  none either on 7 December; Lisbon (`bird_pt_lisboa`, from 1,353 to 62),
  Cascais, Oeiras, Porto, Portimão, Matosinhos, Olhão and Almada
  (`bird_pt_cascais`, `bird_pt_oeiras`, `bird_pt_porto`, `bird_pt_portimao`,
  `bird_pt_matosinhos`, `bird_pt_olhao`, `bird_pt_almada`); Playa de las
  Américas and Gijón (`bird_es_playa_de_las_americas`, `bird_es_gijon`); and
  Cherbourg, Laval, Blois, Ajaccio and Vichy (`bird_fr_cherbourg`,
  `bird_fr_laval`, `bird_fr_blois-france`, `bird_fr_ajaccio`, `bird_fr_vichy`).
  Bird left dozens of markets on 1 December, Dallas, Los Angeles, New York
  and every town in Italy and Spain among them, and Bolt is buying Bird's and
  Spin's operations in some North American markets
  ([TechCrunch, 2 December 2026](https://techcrunch.com/2026/12/02/uber-rival-bolt-to-acquire-bird-and-spin-assets-in-north-america-expansion/));
  Rome's 4,500 scooters are to be off its streets by mid-December
  ([moto.it, 1 December 2026](https://www.moto.it/news/bye-bye-bird-la-societa-lascia-roma-e-abbandona-l-italia.html)).
  Naples and Playa de las Américas were retired on 16 December; Rome and
  Gijón still listed a few scooters on 18 December and come out on 15
  January (above).
  Bird's own list of towns ([bird.co](https://www.bird.co/map/), read on 23
  December) names none of the French and Portuguese towns of this entry and the
  one above any more, nor Santa Monica, Culver City, Long Beach, Sacramento,
  Mesa, Scottsdale, St. Louis, Innsbruck or Ogden.
  Since 23 December, by the controller's word, the map says that Bird has left
  the 13 of them it showed empty without a word: Agen, Ajaccio, Blois,
  Châlons-en-Champagne, Laval, Vichy, Cascais, Covilhã, Maia, Olhão, Portimão,
  St. Louis and Ogden (`until` 4 January in `data/departed-providers.json`; each
  feed read once more that day, none with a scooter). Their feeds stay in the
  catalogs until 4 January: then retire those still empty and take the areas out,
  or take out the area alone of a town whose scooters are back.
  Since 25 December it says so in the other 14 too, where others rent beside the
  empty Bird: Long Beach, Santa Monica, Culver City, Sacramento, Mesa,
  Scottsdale, Yonkers, Innsbruck, Coimbra, Lisboa, Almada, Porto, Matosinhos and
  Oeiras, by the same rule and to the same day (Bird's list, now on
  [bird.co](https://bird.co/), read again on the 25th). Halifax is still on that
  list, so it is not listed as left. Cherbourg's feed had one scooter until the 24th:
  it is listed as left since 30 December, to 13 January (Desk [880]).
  No notice found names Portugal, France or Switzerland, where Zürich's
  feed fell from 801 to 33 and Basel's from 203 to 30 (`bird-zurich`,
  `bird-basel`, Bird's own feeds on `mds.bird.co`). Zürich's then stopped
  on 7 December at 21:41 UTC and is left out of collection since 9
  December (see Switzerland, above); on 9 December Basel's listed one
  disabled scooter, on time. On 4 January, put `bird-zurich` back if its
  feed lists ridden scooters again. The 22 feeds'
  "feed empty" alerts, eight of them firing on 8 December, are silenced in
  Grafana until 4 January 2027, 08:00 UTC, and are read then with the twenty
  above; 138 guides name Bird. Los Angeles's feed was still served on 10
  December, with a status last updated at 16:38 UTC on 9 December and 12
  scooters left, 7 of them available. Since then the cache's state for it has
  gone back and forth between ok, expired and skipped, so its "feed stopped"
  alert is silenced until 4 January too (`4e56145c`). It retires then with the
  others: on 18 December it still read 0 scooters. The waving hand in Los
  Angeles comes from `data/departed-providers.json`, not from the catalog, Los
  Angeles keeps Lime and Veo, and the two tests in
  `src/lib/scooterSnapshots.overview.test.ts` that used it use Lime's
  Washington feed in Arlington since 18 December. One thing still needs the
  entry: as the town's first, it gives Los Angeles its centre downtown
  (34.0522, −118.2437). Without it the town would take the centre of Veo
  Santa Monica's Los Angeles area, in Venice, 23 km west, and its guide's map
  link, a search for it and the landing page would open there. So when it goes,
  give that Veo area and Lime's Los Angeles market (`data/lime-app-regions.json`)
  downtown's centre, which Lime's zone holds; Bird's own feeds counted in
  `server/cadence.test.ts` go down by one, and the comment on
  `systemServesPoint` in `src/lib/townOutlines.ts`, which names it, changes.
  Tried on 18 December: the town keeps its centre, its box loses only the
  harbour south of 33.92° N, where no operator is left, and every test passes.
  Bird's eleven Portuguese entries, with Coimbra, Maia and Covilhã from the
  entry above, were tried out the same way on 18 December. Lisboa, Porto,
  Oeiras, Matosinhos, Almada and Costa da Caparica keep their centres, which
  Lime's or Bolt's entries share; Coimbra's moves 0.9 km, to Bolt's (40.20686,
  −8.41996), and keeps Bird's (40.2112, −8.4291) if `bolt_pt_app_687`, whose
  bounds hold it, is given it; Cascais, Covilhã, Maia, Olhão and Portimão,
  where only Bird runs, leave the map. Other things still need their
  entries: Bird's alone carry the search names Oporto (Porto), Leça da
  Palmeira (Matosinhos), and Paço de Arcos, Algés and Carnaxide (Oeiras),
  which can go to the Porto, Matosinhos and Oeiras areas of Bolt's entries
  (`bolt_pt_app_437`, `bolt_pt_app_386`); Cascais is one of Portugal's
  featured towns in `data/countries.json`, and Covilhã's area is in
  `data/bird-app-areas.json`, and the catalog won't build with either left
  once the entries go; and the guides open the map in towns that leave
  (`src/guides/pt/trotinetes-cascais.ts` and `trotinetes-portimao.ts`, which
  also links Olhão, and Maia from `trotinetes-porto.ts` and
  `trotinetes-matosinhos.ts`). `server/cadence.test.ts` counts ten fewer of
  Bird's own feeds. The tests that used Bird's Portuguese feeds as fixtures,
  four in `src/lib/scooterSnapshots.overview.test.ts` and Portimão's beach in
  `src/app/api/geocode/cities.test.ts`, use Lime's and Bolt's feeds, and
  Thessaloniki, since 18 December. In the trial only the cadence count and
  the guides' links failed; every other test passed.
- **4 January 2027:** Hopp Bahrain (`hopp_bh_bahrain`), which listed 12 or 13
  scooters until 4 December 2026 and none since, its feed answering on time.
  No notice found, and Hopp's locations page still named Manama on 22
  December. Its "feed empty" alert is silenced in Grafana until 4 January
  2027, 08:00 UTC: retire it if it is still empty then.
- **4 January 2027:** Dott Düsseldorf (`dott_de_dusseldorf`). The city gave its
  three e-scooter and pedelec concessions to Lime, Bolt and Voi from 1
  December 2026, for three years
  ([Landeshauptstadt Düsseldorf](https://www.duesseldorf.de/medienportal/pressedienst-einzelansicht/pld/e-scooter-und-pedelec-sharing-neu-geregelt)),
  and Dott's region has answered offline since 2 December (up to 1,060
  scooters the fortnight before). Its "feed empty" alert is silenced in
  Grafana until 4 January 2027, 08:00 UTC. Retire it and update the guide
  (`src/guides/de/e-scooter-duesseldorf.ts`), which names Dott.
- **4 January 2027:** sharedmobility.ch's Lime Zürich, Basel and Uster
  (`national:lime_zurich`, `national:lime_basel`, `national:lime_uster`). Its
  copies answer again, but fresh only part of each day: from 29 November to 13
  December 2026 Zürich's was fresh 34 to 68% of each day, Basel's 23 to 70%
  and Uster's 1 to 64%, and on 12 and 13 December 44, 28 and 21% of the
  five-minute samples. Lime's rider map stands in while one is stale
  (`withLimeStandby`), and the map showed Lime's scooters in all three towns
  in 852 of 865 five-minute samples from 10 to 13 December, each gap a single
  sample as the two hand over. Their "feed stopped" alerts, Zürich's firing
  from 10:45 UTC on 13 December, are silenced in Grafana until 4 January 2027,
  08:00 UTC (`b3d13dc3`). Then read how often each is fresh: if they are
  fresh again all day, nothing to do; if they still lapse, ask whether the
  standby should count as the national feed's own for the alert.
- **Early January 2027:** Bird and Lime Lisboa. Lisboa's council approved on
  21 October 2026 ending its agreement with the operators and banning shared
  scooters from the municipality: after 10 days for the operators to answer
  in writing, they have 60 days from formal notice to remove them, by the end
  of the year by Lusa's account, or the council removes them at their cost.
  The vice-mayor, Gonçalo Reis, expected none left by the end of January
  ([RTP](https://www.rtp.pt/noticias/pais/nao-prevemos-regresso-camara-espera-ja-nao-ter-trotinetas-em-lisboa-em-janeiro-de-2027_n1772050)):
  if the feeds still list scooters, look again in February. "Feed empty"
  reports each feed 3 days after it empties: that is the ban, not an outage.
  Then take both out of the catalog, and the Lisboa area out of Bolt's
  (`bolt_pt_app_386`, which keeps Oeiras's), and Lisboa out of the map's
  towns with the Lisbon case of `src/lib/scooterSnapshots.overview.test.ts`,
  and update the Lisbon guides (`src/guides/pt/trotinetes-lisboa.ts`,
  `src/guides/en/e-scooters-lisbon.ts`) and the Portuguese guide. If a feed
  still lists scooters just outside the municipality, narrow its bounds
  instead.
- **11 January 2027, with a look each day before:** the eleven American towns
  Bird's rider map emptied on 1 January 2027 (Bird Austin, Charlotte, Coral
  Gables, Knoxville, Harrisonburg and Wilmington, NC; Spin Pullman, Kent,
  Greenwood Village, Greeley and Baton Rouge), where the map says "No data from
  Bird right now." ([what was found](bird-app-map.md#no-scooter-in-the-united-states-since-1-january-2027)).
  Look whether Bird's map lists them again, and whether Bolt does, as `bolt` or
  Hopp, its American name. Bolt's public Austin feed
  (`mds.bolt.eu/gbfs/3/339`) listed none on 2 January, and its rider map had no
  market in Austin, Atlanta, Charlotte, Coral Gables or Pullman. A town goes on
  the map under Bolt once Bolt lists it. Nobody is said to have left one until
  the operator or Bolt says so, Spin in Pullman included, whose council chose
  Bolt for 2027 on 1 December 2026. Look too whether the scooters of Bird's and
  Spin's 28 public American feeds still move.
- **11 January 2027, and again on 10 February:** San Francisco's high-tide areas
  (`sanfranciscotides` in `data/city-zones.json`, drawn from 18 to 24 January
  and from 17 to 21 February by themselves). Read SFMTA's
  [memorandum](https://www.sfmta.com/media/50535/download?inline) and DataSF's
  two "Super El Nino 2026 Port Geofence" again: other dates or areas are a
  change of `days` or a run of `scripts/update-city-zones.mjs sanfranciscotides`.
  Look at the map and at `/zones/v1/index.json` on 18 and 25 January and on 17
  and 22 February, and take the entry out after that.
- **15 January 2027:** Bristol (`dott_gb_bristol`, 2,101 scooters and 855
  e-bikes on 23 December). The combined authority's new contract starts that
  day, with the award planned for 21 December; no result was found by the
  24th. If Dott lost it, add the new operator and do the departure. Put the
  name in the guides of Bristol and Bath, which say none was found.
- **31 January 2027, and again on 31 March:** Porto. A memorandum of 14
  December has Bolt and Lime cut scooters to 20 % of their fleets by the end of
  January and to 10 % by March, then to none (420 Bolt and 427 Lime scooters on 23
  December). A fall there is no outage; the end is a departure.
- **15 January 2027, and again in April:** which apps rent bikes where
  (`data/app-bikes.json`, docs/bikes-beta.md, "Bikes alone"). Run
  `scripts/update-app-bikes.mjs` on two weeks of the metrics, so that the
  towns added since, and those whose bikes come back in spring, are listed
  with Bikes chosen as they should be.
- **15 January 2027:** Dott Jeddah (`dott_sa_jeddah`). Dott took its
  scooters off on 27 October 2026, 89 at 15:49 to none at 00:49 Jeddah time,
  and its own feed has listed none since. Read again on 1 December: the
  `jeddah` region still answers 200 with no scooter, and Dott's Saudi listing
  (`countries/sa`) and locations page still name it; no notice was found. The
  feed stays and is still polled; its "feed empty" alert is silenced in
  Grafana until 15 January 2027, 08:00 UTC. Then read it again and look for a
  notice: retire it if it is still empty and no notice says it comes back. A
  return after a retirement would show in the weekly catalog check, which
  names a listed region with scooters the catalog lacks.
- **15 January 2027:** Dott Zwickau (`dott_de_zwickau`), read from Dott's
  rider map. It has listed none since 10 or 11 November 2026, the days Dott's
  Skawina, Świdnica and Oleśnica emptied, and none on 1 December, while
  Dott's other German regions run on; no notice was found. Dott's locations
  page still names Zwickau, but on 22 December it named Düsseldorf too, which
  Dott has left, so it tells nothing. Its "feed empty" alert is silenced in
  Grafana until 15 January 2027, 08:00 UTC. Then read it again and look for
  a notice, or for the town's permit.
- **22 December 2026, done:** six towns an operator had left, retired by the
  user's answer on Desk [801], each feed empty for the 15 days before: Spin
  Minneapolis and St. Paul (`spin_us_minneapolis`, `spin_us_saint_paul`),
  whose last day was 30 November ([Star
  Tribune](https://www.startribune.com/spin-bird-e-scooters-rental-removed-pulled-from-minneapolis-lime-bikes-and-scooters-available/601933775));
  Spin St. George (`spin_us_st_george`), ended the same day, and Spin Salt
  Lake City (`spin_us_salt_lake_city`), the University of Utah's campus,
  emptied on 1 December, where the city had replaced Spin with Veo in July
  ([KDXU](https://890kdxu.com/spin-scooters-halt-service-in-stg/));
  Voi Gävle (`voi_se_app_296`), whose contract has run out, the town choosing
  its operator for 2027 by a new tender ([Gefle Dagblad, 25 November
  2026](https://www.gd.se/gavle/voi-avtalet-slut-nu-vantar-ny-upphandling)):
  look for the winner in April;
  and Zeus Neustadt an der Weinstraße (`zeus_de_neustadt`), which Zeus stopped
  on 16 November ([the town](https://www.neustadt.eu/E-Scooter)). St. George
  and Gävle leave the map's towns, and Neustadt keeps its bikes alone;
  Minneapolis, St. Paul and Salt Lake City keep Lime (and Veo), whose entries
  took over the search's other names for them. The map lists Spin and Voi
  there with a waving hand until 29 December (Gävle), 30 December (Minneapolis,
  St. Paul, St. George) and 31 December (Salt Lake City); Zeus had left
  Neustadt over a month before.
- **15 January 2027:** Bird Orlando and Bird University of Central Florida,
  live but unridden on 14 and 16 October 2026. Poll each on a weekday
  afternoon beside a Bird feed on the map, matching scooters by place, and
  add it if its scooters leave their spots about as often. Bird Miami's
  scooters are on the map since 3 November 2026 inside Coral Gables' area,
  so its feed needs no recheck.
- **4 January 2027, then mid-January and March:** Long Beach Bike Share
  (`long_beach_bike_share_us_long_beach`). Pedal Movement's contract ends on 31
  December 2026 and Drop Mobility takes over its 263 bikes; Drop's own system,
  with 700 e-bikes, is due in the first half of 2027. Look whether the feed still
  moves and which app the site names: a new feed, app or price goes into
  `data/`, and a feed that stands still or lists bikes nobody can rent comes off.
- **April 2027:** the next look at coverage (Desk [863]): Austin's CapMetro
  Bikeshare, the 38 shares of 100 bikes or more whose maker runs one public feed
  for all its towns, and whether people use the bikes added in December
  (`~/lane-notes/controller/proposals/scootradar-coverage-1227.md`).
- **15 April 2027:** Bird's and Spin's rider-map areas left out on 3
  November 2026 as barely ridden ([Bird's rider app](bird-app-map.md#which-fleets-are-ridden)):
  Alafaya (UCF), Chandler, South Miami, Wheeling, Idaho Falls, Owatonna,
  Bismarck, Sheboygan, Bridgewater, VA, Bakersfield, and Spin's West
  Minneapolis and St. Petersburg. Sweep each twice, 6 hours apart on a
  weekday, on the research account, and add those where 15% or more of the
  scooters leave and some turn up far from any earlier one.
- **15 January 2027:** Hopp Las Terrenas (`do-las-terrenas`), in the
  Dominican Republic, whose Punta Cana feed is covered: 2 scooters, none
  available, on 15 October 2026. Add it if it holds about ten available
  scooters that are ridden. Hopp Accra
  (`gh-accra`) too, whose 13 scooters were all disabled on 18 October.
- **15 January 2027:** three college towns that emptied after Thanksgiving,
  with the winter break next: Spin Stillwater, Fayetteville and Moscow
  (`spin_us_stillwater`, `spin_us_fayetteville`, `spin_us_app_moscow`), from
  29 November to 2 December 2026, as St. George, which Spin has left. Their
  "feed empty" alerts are silenced in Grafana until 15 January 2027, 08:00 UTC. Read
  them again as Auburn; Spin's sale to Bolt may end them too. Veo's West
  Lafayette was with them until 23 December: Purdue University says its winter,
  so it is paused (1 April, below).
- **15 January 2027:** JET Torres (`jet_br_torres`), in Rio Grande do Sul,
  from 133 scooters on 29 November 2026 to 7 on 1 December and none from 10
  December. The city took irregular scooters off its streets at the end of
  November ([Prefeitura de Torres, 30 November
  2026](https://torres.rs.gov.br/2026/11/30/ordem-nos-espacos-publicos-prefeitura-de-torres-realiza-operacao-de-recolhimento-de-patinetes-irregulares/))
  and chooses its operators by tender, for up to 540 scooters in the high
  season ([A Folha
  Torres](https://afolhatorres.com.br/edital-preve-ate-540-patinetes-eletricos-operando-na-alta-temporada-em-torres/)).
  Its "feed empty" alert is silenced in Grafana until 15 January 2027, 08:00
  UTC (`50f1a480`). Then retire it unless JET is chosen.
- **15 January 2027:** the towns of
  [`data/departed-providers.json`](../data/departed-providers.json), where the
  map lists an operator gone from it greyed with a waving hand for 30 days
  from the day it left ([departed providers](departed-providers.md)): Bird and
  Spin's of 1 December 2026 are no longer shown from 31 December, nor from
  29 to 31 December the four Spin towns and Voi's Gävle retired on 22 December
  (their feeds are out already), Bird
  Zürich's and Kloten's from 6 January, Bird's six Spanish towns' from 14
  January, and Dott Bruxelles's from 17 January (below). Take them out of the file, and their feeds out of the catalogs
  where they are still read: seven of Bird's nine Italian and Spanish feeds
  were retired on 16 December, and Rome's and Gijón's, which still listed a
  few scooters on 18 December, come out now, whatever they read (23
  December, above).
- **16 January 2027:** Spin Auburn and Tallahassee and Bird Jacksonville
  (`spin_us_app_auburn`, `spin_us_tallahassee`, `bird_us_app_jacksonville`),
  paused from 27, 25 and 24 November until 15 January, about when the spring
  term starts ([guide](american-scooter-feeds.md#bird-supplement--28-october-2026)).
  A feed still empty then fires its "feed empty" alert again: look for a
  notice, Bolt's purchase of Bird's and Spin's markets included, and retire it
  if the operator has left. If its scooters came back, keep the window for
  next winter, moved to the days they were away; it recurs every year.
- **16 January 2027:** Spin Pawtucket (`spin_us_pawtucket`) and Providence
  (`spin_us_providence`). Spin took in its Rhode Island scooters from 13
  December 2026, a few each half day, their feeds answering on time:
  Pawtucket from 12 to none on 18 December, Providence from 206 on 12
  December to 3 from the 18th. No notice was found. Pawtucket's pilot was
  extended to the end of 2025 "with the potential for a one-year renewal
  through 2026", and its 2023 rules ban renting from 23:00 to 05:00, but its
  scooters were ridden after 23:00 on 14 and 21 October 2026 and no newer
  rule is published (see the guide's
  [Night bans](american-scooter-feeds.md#night-bans)). Pawtucket's "feed
  empty" alert, firing from 20 December, is silenced in Grafana until 16
  January 2027, 08:00 UTC (`3e2b3b0d`), and Providence's until the same hour. Check that the city publishes terms
  for 2027, add their hours if they set any, and take the feed out if the
  program ends; if both towns are still empty, pause them or list Spin as
  left, by what the city, the press or Spin says by then
  ([the rule](departed-providers.md#who-decides)). On 29 December
  [Spin's own list](https://www.spin.app/) still named both, and the
  [SF Standard, 1 December](https://sfstandard.com/2026/12/01/spin-ends-san-francisco-scooter-operations-plans-exit-california/),
  counts Providence among the cities where Spin goes on, so neither is listed as
  left. UC San Diego's fleet, ridden after midnight on 21 October
  despite the city code's ban from midnight to 02:30, needs no recheck.
- **17 January 2027:** Dott Bruxelles (`dott_be_bruxelles`). Dott took its
  scooters out of Brussels ahead of the Region's ban on shared scooters from
  1 January 2027: its feed, answering on time, fell from 764 scooters on 7
  December 2026 to 243 on the 14th, 20 on the 17th and none from 14:00 UTC
  on the 18th, while it still lists its e-bikes (1,956 on 21 December). The
  map lists Dott as gone from Bruxelles until 16 January
  ([departed providers](departed-providers.md)), and its "feed empty" alert,
  due on 21 December, is silenced in Grafana until 18 January 2027, 08:00 UTC
  (`7221c871`). Then take its area out of the file and mark the feed
  `bikesOnly`, so its e-bikes stay on the map and Dott leaves Bruxelles's
  scooter operators rather than showing none there. If its scooters are back
  (the ban lifted), end the silence instead.
- **January 2027:** Ballarat, whose Neuron scheme ended on 31 March 2026,
  chooses a new operator, and Rio de Janeiro accredits its operators under
  edital CCPAR 01/2026: see whether either publishes a feed.
- **January 2027:** Belgrade's call for 2,000 scooters, suspended in July
  2026, and Vienna's scooter concessions, whose 2023 licences were for three
  years: see whether either asks operators for a public feed.
- **January 2027:** Lime Brussels, which listed no vehicle at its 2,134
  racks on 13 December 2026, and Dott's public `antwerp` feed, empty that
  day: see whether either has vehicles again.
- **February 2027:** Helsinki drafts its 2027 permit terms from this
  season's data: see whether they ask operators for a public feed.
- **22 January 2027, then the 23rd:** Neuron's scooters in Wollongong: the trial
  ends on the 22nd, and the town leaves the catalog if they are gone. It is also
  the town the map opens on for a device on Sydney's time, Canberra's too, that
  shares no place (`src/generated/startCities.ts`): without it the next
  `npm run generate:providers` gives them Canberra again. If it stays in the
  catalog without scooters, they must open on Canberra all the same.
- **February 2027:** New South Wales's scooter trials (Wollongong and
  Forster-Tuncurry) end on 22 January 2027 and the state decides what
  follows: look for a public feed, and check Flamingo `sydney` sooner than
  March if Sydney is opened to scooters.
- **Late February 2027:** Heidelberg, where nextbike's contract ends on 28
  February (both guides); Brno, whose paid-for free rides ended with 2026; and
  Tallinn, where Bolt came back on 1 March in 2025, a month before the
  pause in the catalog ends.
- **1 March 2027:** Vilnius and Kaunas, where municipal officers may stop
  riders from that day (both guides say so); and Queensland, whose Act 13 of
  2026 has operators check from then that a rider is 16 and holds a licence
  ([section 78C](https://www.legislation.qld.gov.au/view/whole/pdf/asmade/act-2026-013)).
  Riders there have needed both since 31 August 2026, a learner's licence at
  least
  ([Queensland Government](https://www.qld.gov.au/transport/safety/rules/wheeled-devices/personal-mobility-devices)).
  No guide is about a town in Queensland yet.
- **1 March 2027:** Lime Ciudad de México, empty since SEMOVI's pilot ended
  on 31 August 2026, and Lime Bogotá (`bogota`), empty on 15 October 2026.
  Check Lime's Monterrey and Guadalupe slugs, Whoosh (its Mexico City region,
  removed on 24 October 2026, and Zapopan), JET and Yango again too, and
  whether SEMOVI has let scooters back into Ciudad de México.
- **1 March 2027:** Korea's TAGO API (data.go.kr dataset 15117668), from
  its page only, without a key: it listed Sejong alone on 18 October 2026.
  If it adds Seoul or another big city, the key is still the obstacle: only
  Korean nationals and businesses registered in Korea can get one. Beam's,
  GCOO's, Kickgoing's and Swing's own app maps are on the map since 24 October
  2026, Alpaca's and DART's since 25 October ([guide](south-korean-scooter-feeds.md)).
- **1 March 2027:** Flamingo `sydney`
  (`data.rideflamingo.com/gbfs/3/sydney/gbfs.json`), a static test feed on
  15 October 2026, and Neuron's, Beam's and Lime's Australian feeds. Add
  Australia if New South Wales approves operators and Flamingo's feed lists
  scooters that move; Australia then needs a list of its states, so
  addresses read "Sydney NSW 2000".
- **1 March 2027:** Voi's feed 814, "Voi Lyon" in MobilityData's registry
  since 30 November 2026
  (`api.voiapp.io/gbfs/fr/6bb6b5dc-1cda-4da7-9216-d3023a0bc54a/v2/814/gbfs.json`).
  Read from the host on 20 December, its vehicles, stations, regions and zones
  were all empty, with fresh times, and its system information answered 400.
  Lyon's own scooters are Dott's, with Tier's, under the city's contract; Voi
  was chosen by Charly, Irigny, Saint-Genis-Laval and Vernaison, west of Lyon,
  for 150 e-bikes from the first half of 2026, which this may be. Add it, with
  the bikes in beta, if it lists vehicles.
- **1 March 2027:** Spin Roanoke, Virginia (`spin_us_roanoke`, its public
  feed). It held 74 to 85 scooters until early November 2026, about 25 on 6
  November and none from that afternoon. Read again on 1 December, Spin's
  `roanoke_va` feed answers and lists no vehicle; neither the city nor Spin
  publishes a season, and no notice was found from Spin, the city or its
  papers on 9 November or 1 December. Bird's list of towns, which has Spin's,
  named Roanoke on 18 November and no longer on 4 December, by the Internet
  Archive's copies, so Spin has probably left. The feed stays polled and its
  "feed empty" alert is silenced in Grafana until 1 March 2027, 08:00 UTC. If
  it is still empty then, retire it.
- **1 March 2027:** Veturilo, Warsaw's nextbike system (`nextbike_vw`),
  closed for the winter: its season ran from 1 March to 30 November in 2026,
  with 3,460 bikes at 344 stations, and its feed answered 404 on 13 December,
  as did nextbike's systems around it, in Piaseczno, Pruszków, Otwock,
  Grodzisk Mazowiecki, Józefów and Marki, and Poland's other nextbike systems
  closed for the winter. Add those that answer as the other nextbike systems
  are; Warsaw was asked for 81 times in the week to 13 December.
- **15 March 2027:** five seaside towns out of season. Four are paused until
  spring since 22 December 2026 (`"until": "spring"`, 1 May at the latest):
  Dott Międzyzdroje and Rewal (`dott_pl_miedzyzdroje`, `dott_pl_rewal`, none
  from 18 November 2026), Hoppy Kos (`hoppy_gr_kos`, from about 316 scooters
  on 27 October to none on 3 November) and Hoppy Zakynthos
  (`hoppy_gr_zakynthos`, none from 27 October). None publishes a season; the
  end follows from the visitors'. Hoppy Rijeka (`hoppy_hr_rijeka`, none from
  30 November) stays an empty town: it opened in September 2026 with 300
  scooters, after the summer, and no source gives it a season; its "feed
  empty" alert is silenced in Grafana until 1 April 2027 (`3595b637`), 08:00
  UTC. The other four's silences ended with the pause. Their first day with
  scooters gives the window's end; look for a notice from those still empty in
  May, and retire them if the operator has left.
- **15 March 2027:** Bird Vernon (`bird_ca_app_vernon`), paused from 19
  November 2026 until 15 March, Vancouver time (Desk [738]): Bird's daily
  sweep found 114 scooters on 17 November, 2 on the 19th and one or none
  since. The city's contract starts the season "as early as March 3,
  subject to weather" ([City of Vernon](https://www.vernon.ca/node/872321)),
  and it ran from March to October in 2025. If the scooters are back earlier, move
  `until` to that day; if not, the alert reports it from 15 March.
- **15 March 2027:** JET Fergana and Urgench (`jet_uz_fergana`,
  `jet_uz_urgench`, from the [rider map](jet-rider-app-map.md)). Fergana went
  from 215 scooters on 6 December 2026 to 92 on the 12th, 39 on the 16th and
  none from the 17th; Urgench from 19 to none on 18 December. JET Tashkent
  (2,876 on 20 December), Bukhara (242) and its six other Uzbek towns still
  serve, so the map works. No notice was found, so they are taken for winter
  pauses with no season published. Their "feed empty" alerts, Fergana's
  firing from 19 December, are silenced in Grafana until 15 March 2027, 08:00
  UTC (`54425c45`). Since 21 December (Desk [778]) the catalog pauses Fergana
  from 17 December and Urgench from 19 December until the streets are clear,
  so the map tells their winter break and their alerts stay quiet until 1 May
  at the latest. Those back by then give their dates, for a `seasonal`
  window the next winter.
- **19 January 2027:** Veo New Brunswick (`veo_us_new_brunswick`), with 93 of its
  94 scooters in one yard since 25 December 2026 at the latest and paused from
  that day until the streets are clear, with no season found. If scooters are out
  when Rutgers' term starts, it was the winter break: give it those days. The map
  shows them by itself.
- **16 March 2027:** Veo Rochester, Toledo and Syracuse (`veo_us_rochester`,
  `veo_us_toledo`, `veo_us_syracuse`), paused from 25 December, Syracuse from the
  29th, until 15 March, and on 2 April Veo
  Cedar Rapids (`veo_us_cedar_rapids`), until 1 April
  ([guide](american-scooter-feeds.md)). A fleet still in its yard is on the map
  again from that day: move the end if the cities say so. The day the first
  two went in is not known, only that they were in on the 25th: take next winter's from the
  "Storehouse on the map" alert.
- **16 March 2027:** Bird Bloomington (`bird_us_app_bloomington`), paused from
  24 November until 15 March as last winter, and Spin East Lansing
  (`spin_us_east_lansing`), paused from 27 November until the streets are
  clear ([guide](american-scooter-feeds.md#bird-supplement--28-october-2026)).
  Bloomington's alert fires again if it is still empty; East Lansing's would
  not before 1 May, so read its feed: give it a dated window from the days
  its scooters were away, or retire it if Spin has left.
- **16 March 2027:** Dott Trondheim and Stjørdal (`dott_no_trondheim`,
  `dott_no_stjordal`), paused from 14 November to 15 March after Entur stopped
  serving both on 13 November 2026, with 840 and 61 scooters out
  ([Norway's feeds](belgian-norwegian-british-scooter-feeds.md#dott-trondheim-and-stjørdal-november-2026)).
  Read again on 1 December 2026: Entur's manifest still listed no Dott
  system, `dotttrondheim/gbfs` and `dottstjordal/gbfs` answered 404, Dott's
  `trondheim` region 403 `ERR_REGION_OFFLINE` and its Norwegian listing no
  region, so the pause stands, and Trondheim's own season, from 2 December,
  follows it. Read Entur's manifest for both again once the season ends. If
  they are back, the map shows them already: move Trondheim's `from` back to
  `12-02` and give Stjørdal the season its kommune sets, or none. If not,
  look for a notice from Dott before retiring them. The permits of Dott, Voi
  and Ryde in Trondheim cover 2025 and 2026 only, and on 24 December no permit,
  call or new regulation for 2027 was found: look before the season starts.
- **Late March 2027:** Bird Penticton, paused from 1 November until 1
  April by the city's notice that its first season ended on 31 October 2026.
  The scooters came out on 30 March in 2026: if they are back before 1 April,
  move `until` to that day; in October 2027, set `from` by the city's notice.
  Bird Pickering likewise, its pilot's page saying April to the end of
  October: check that the pilot comes back in 2027.
- **Late March 2027:** Bird Oshawa (`bird_ca_app_oshawa`), paused from 2
  November until 1 April, Toronto time, by the city's notice that the program
  "paused for the cold, snowy months" as of 2 November 2026 and returns "in
  spring 2027"; its spring notice brought the scooters back on 1 April. Bird
  Windsor (`bird_ca_windsor`) likewise from 1 November, the city's page giving
  "between April and October": Bird took its scooters in from 220 on 31
  October to none by 4 November. If either is back earlier, move `until` to
  that day ([Canada's winter section](canadian-scooter-feeds.md#winter)).
- **Late March 2027:** Lime Târgoviște (`lime_ro_app_targoviste`), paused
  from 30 October until 1 April, Bucharest time: Lime took its 106 scooters
  in on 30 October 2026, between 10:20 and 10:30 UTC, and its map listed none
  there since (the last read at 07:34 UTC on 3 November), while its other
  Romanian towns ran on. Lime's locations page still listed Târgoviște on 3
  November, and neither Lime nor the city publishes a season, so 1 April is
  the date the cache's other winter towns use. The feed stays polled: if the
  scooters are back earlier, move `until` to that day; if Lime's page drops the
  town, take it off the map.
- **Late March 2027:** Dott Pietarsaari (`dott_fi_pietarsaari`), paused
  from 31 October until 1 April, Helsinki time: Dott took its scooters in
  over that week, from 88 on 26 October 2026 to 24 on the morning of the
  31st and none from about 07:05 UTC that day, and its map listed none there
  since (the last read on 3 November), while its other Finnish towns ran on,
  Kokkola, 27 km away, with 415. Dott's locations page still listed the town,
  as Jakobstad, on 3 November, and Dott publishes no season, so 1 April is
  the date the cache's other winter towns use. The feed stays polled: if the
  scooters are back earlier, move `until` to that day; if Dott's page drops
  the town, take it off the map.
- **Late March 2027:** Hopp Rhodes (`hopp_gr_rhodes`, in Faliraki), paused
  from 31 October until 1 April, Athens time: from 100 scooters on 26
  October 2026 to none from about 07:41 UTC on the 31st, and none since (the
  last read on 3 November). Hopp's locations page and its Rhodes page still
  listed Rhodes on 3 November, and Hopp publishes no season. Only Hopp's
  feed is paused: Hoppy runs on in Faliraki and around Rhodes (154 scooters
  on 3 November), so the map does not show the town as off season. If Hopp's
  scooters are back earlier, move `until` to that day; if its page drops
  Rhodes, take the feed off the map.
- **1 April 2027, Winter breaks of 2026:** the 80 feeds the catalog pauses
  since 22 December 2026, each from its first local day without a scooter
  until the streets are clear, by the user's rule of 21 December (Desk [778],
  "always"). They emptied from 29 October to 28 December, their feeds
  answering on time:
  - Bolt: Jonava (22 November); Bielsko-Biała (23 November); Kėdainiai (25
    November); Tarnów (26 November); Oradea, Târgu Mureș and Võru (28
    November); Almaty (30 November); Bila Tserkva and Cherkasy (2 December);
    Uzhhorod (3 December); Alytus and Rakvere (4 December); Zhytomyr (5
    December); Rivne (6 December); Sibiu and Viljandi (11 December); Haapsalu
    and Pärnu (12 December); Zaporizhzhia (13 December). Tartu's, paused from 19 December, ended on
    the 30th: 483 charged scooters over the town, in a week without frost.
  - Dott in Finland: Vaasa (12 November); Hyvinkää and Kokkola (22 November);
    Järvenpää, Kouvola, Lahti, Lappeenranta, Nurmijärvi, Rauma and Riihimäki
    (24 November); Kirkkonummi (28 November); Porvoo (29 November); Nokia and
    Tampere (2 December); Espoo (10 December); Helsinki, Kerava and Vantaa (12
    December).
  - Dott in Poland: Tarnowskie Góry (29 October); Lubliniec (30 October);
    Częstochowa, Katowice and Chorzów, Nowy Targ, Radzionków and Zawiercie (3
    November); Leszno (4 November); Brzeg (6 November); Skawina and Świdnica
    (11 November); Oleśnica (12 November); Kraków and Oświęcim (24 November);
    Chrzanów (25 November); Płock (29 November); Świnoujście (1 December).
  - Hopp: Kiruna (11 November); Sauðárkrókur and Vík (12 November); Mariehamn
    (28 November); Knurów (30 November); Húsavík and Vestmannaeyjar (6
    December); Września (10 December).
  - Bird: Lethbridge and Mankato (13 November); Hamilton (17 November); St.
    Albert (20 November); Edmonton (23 November); Kamloops (25 November);
    Mississauga (2 December).
  - Voi: Borås (2 December); Tampere (11 December).
  - Others: Luup Sapporo and Qick Borlänge (16 November), zelectra Kyiv (25
    November), Qick Falun (26 November), and JET Almaty, Ride Mobility Riga
    and Lime Edmonton, with St. Albert and Beaumont (2 December); Lime Calgary,
    with Airdrie (28 December).

  Signs that they come back, read on 22 December: Helsinki licenses its
  scooters from 1 April to 30 November, a season that may run longer at either
  end ([Helsinki's questions and
  answers](https://www.hel.fi/fi/kaupunkiymparisto-ja-liikenne/sahkopotkulaudat-usein-kysytyt-kysymykset)),
  and Espoo's began on 18 March 2026
  ([Espoo](https://www.espoo.fi/en/news/2026/04/electric-scooter-season-has-begun-espoo));
  Dott was back in Nowy Targ "po zimowej przerwie" in March 2026 ([Nowy Targ
  24](https://nowytarg24.tv/elektryczne-hulajnogi-wrocily-do-nowego-targu/));
  Bolt opened Pärnu, Alytus and twelve Ukrainian towns in March 2026 ([The
  Village](https://www.village.com.ua/village/business/news/371901-bolt-vidkriv-sezon-elektrosamokativ-u-kievi-ta-sche-11-mistah));
  Almaty stops shared scooters from 1 December to 1 March ([Central Media
  24](https://centralmedia24.kz/elektrosamokaty-zapretili-zimoj-v-almaty/));
  Voi was back in Borås on 1 March 2026 ([Borås
  Tidning](https://www.bt.se/boras/elsparkcyklarna-har-atervant-efter-vinteruppehallet));
  and Luup Sapporo closes after 15 November and reopened on 15 April 2026
  ([Luup](https://luup.sc/news/2026-03-30-sapporo/)); every one of its ports
  says in the app that it plans to reopen from early April 2027
  (24 December 2026). Nothing of their own was
  found for Haapsalu, Rakvere, Oradea, Sibiu, Bolt's Târgu Mureș, Mankato,
  Hopp's towns but Kiruna, Riga or, for 2026, zelectra: the season and the way
  they emptied say it. Bird's list of towns
  ([bird.co](https://www.bird.co/map/)) still names its Canadian ones but
  Kamloops, dropped between 18 November and 4 December with Brampton,
  Penticton, Pickering, Vaughan and Windsor, paused earlier: look for a notice
  there first.

  Their alerts stay quiet until 1 May at the latest, and the windows recur
  each year. Read them from March: the day a feed is back gives its `until`,
  one still empty in May is retired if its operator has left, and in autumn
  2027 `from` moves if the feed empties on another day.
- **1 April 2027:** two more towns paused since 23 December 2026, whose closing
  is written down, so they did not wait for three empty days:
  - Voi Helsinki (`voi_fi_app_49`), taken in by steps from 2,906 scooters on 8
    December to 1 on the 21st, paused from the 22nd until the streets are clear.
    The city's licence keeps scooters off the streets outside the season,
    neither rented nor stored there, and sets that season at 1 April to 30
    November, longer or shorter by the weather ([permit terms,
    "Talvikausi"](https://ahjojulkaisu.hel.fi/CF797207-A9AA-C8A6-906D-9AE871400002.pdf)).
    Dott's and Voi's chips both have the snowman now. The dock's sentence for
    the town stays away, as in every town with an operator ScootRadar no longer
    shows (`seasonHere` in `src/lib/dockModel.ts`), Ryde here, though the
    licence binds Ryde too.
  - Veo West Lafayette (`veo_us_west_lafayette`), taken in by steps from 249
    scooters on 12 December to 2 on the 15th, 1 since, paused from 16 December
    until the streets are clear. Purdue University has the fleet "available for
    use between March and December" ([Purdue](https://www.purdue.edu/operations/campus-mobility/home/micromobility/veo/));
    in 2025 it was taken in on 15 December and was back on 1 March 2026: read
    it from March.
- **1 April 2027:** nine of Lime's rider-map markets, paused in the catalog
  since 22 December 2026 as the 80 feeds above, by their entries in
  `data/lime-app-regions.json`: Blackfalds and Lacombe (29 October); Târgu
  Mureș (14 November); Ajax (15 November); Regina (16 November); Montréal's
  Parc Jean-Drapeau (17 November); Rochester (3 December); St. Louis Park (9
  December); and, since 23 December, Lansing, Michigan (20 December: 74 scooters
  on the 10th, taken in by steps from the 11th, 2 or fewer since the 20th). The
  park's pause ends on 15 April, when its 2026 season began
  ([Canada's winter section](canadian-scooter-feeds.md#winter)): set the 2027
  day once its page gives it. Rochester's page says Lime "will return in
  spring 2027" ([the
  city](https://www.rochestermn.gov/news/posts/lime-services-paused-over-the-winter)),
  and Ajax's that it "will reopen in Spring 2027" ([the
  town](https://ajax.ca/life-in-ajax/town-services/ajax-e-mobility/)). Read
  them with the 80.
- **1 April 2027:** Cyclocity in Vilnius (`cyclocity_vilnius_lt_vilnius`) is due
  back, April to October by its feed, whose station status stood still since
  23 November 2026: look at it on the map then. And Trondheim Bysykkel
  (`trondheim_bysykkel_no_trondheim`) in spring, on no day it names. Paused
  since they went on the map, on 23 December 2026.
- **1 April 2027:** Turku's city bikes, Donkey Republic's (`donkey_fi_turku`),
  from 459 on 10 December 2026 to none from the 11th: Föli's page says the
  season ended on 18 December and the bikes come back "keväällä 2027"
  ([Föli](https://www.foli.fi/fi/f%C3%B6ll%C3%A4rit)). Paused from 11 December
  until the streets are clear. Donkey's Helsinki (`donkey_fi_helsinki`), from
  58 on 8 December to none from the 10th, is paused from that day: the city's
  licence, with Voi's scooters above, takes shared bikes off its streets for the
  winter too.
- **Mid-April 2027:** Faro. The two-year licences of Lime and Bolt date from
  15 April 2025 and can be renewed a year at a time
  ([Postal, 15 April 2025](https://postal.pt/algarve/faro-regula-trotinetes-e-bicicletas-eletricas-com-concessao-a-duas-empresas/)).
- **15 April 2027:** àVélo in Québec (`avelo_ca_quebec`) is due back, 15 April to
  15 November by [its site](https://aveloquebec.ca/), with 280 stations against
  the 225 its feed lists now: look at it on the map then, and widen its box to
  the new ones. Paused since it went on the map, on 23 December 2026.
- **15 January 2027:** six more of Lime's rider-map markets that emptied
  while its cities around them ran on, and where nothing tells a winter break
  from an end: Deva (29 November 2026); Ostrava and České Budějovice (6
  December); Farmington (8 December); Clearfield (11 December); Fairfax,
  Virginia (`lime_us_app_fairfax`, 66 scooters on 12 December, 2 the next
  morning, one or none since, while Lime's Alexandria and Bird's 104 in
  Fairfax go on). Their "feed empty" alerts are silenced in Grafana until 1
  April 2027 (`3595b637`, `ca1073e9`, `d264e59f`, `925e1dbb`), Fairfax's until
  15 January 2027, 08:00 UTC. Read them again, with their towns'
  pages: pause those whose town or operator speaks of a season, retire those
  Lime has left.
- **1 April 2027:** towns that emptied from 10 November to 9 December 2026
  where nothing tells a winter break from an end: Spin Canton
  (`spin_us_app_canton`); Bird Innsbruck and Ogden (`bird_at_app_innsbruck`,
  `bird_us_app_ogden`), empty from 2 December, as Bird left dozens of towns;
  and Bolt Chernivtsi (`bolt_ua_app_1084`), whose council ended its agreements
  with the operators in August 2026
  ([Hmarochos](https://hmarochos.kiev.ua/2026/08/11/u-chernivczyah-zaboronyly-prokat-elektrosamokativ/)),
  though Bolt's scooters stayed until 8 December and 95 were back on the 22nd.
  Their "feed empty" alerts are silenced in Grafana until 1 April 2027, 08:00 UTC (`1e56082b`,
  `3595b637`, `d264e59f`). Read Innsbruck and Ogden on 4 January with Bird's
  others: pause those that come back, retire the others.
- **1 April 2027:** towns silenced as winter breaks which list scooters again,
  so not paused: Bolt's Chișinău (230 on 22 December 2026), Khmelnytskyi (93)
  and, since that day, Chernivtsi (95), Spin Meridian (60) and Greenwood Village
  (50) and Ryde Sandefjord (18).
  Bolt's Vinnytsia and Botoșani are paused since 23 December (below).
  The silences (`d264e59f`, `3595b637` until 1 April 2027, `c334aad1` until 1 May) hide a
  second emptying: pause each from its first day without a scooter, once it
  has listed no more than a stray or two for three days.
- **1 April 2027:** eight towns taken in but for a scooter or two forgotten in
  the street, paused since 23 December 2026 as the 80 above, by the same rule,
  each from its first day with no more than those: Bolt's Tallinn
  (`bolt_ee_app_1`, 3,488 on 8 December, 1 from the 16th), Narva
  (`bolt_ee_app_16`, 122, then 2 from the 11th), Kohtla-Järve / Jõhvi
  (`bolt_ee_app_477`, 206, then 1 or 2 from the 11th) and Arad
  (`bolt_ro_app_1048`, 32, then 0 or 1 from the 11th), Voi Arendal
  (`voi_no_arendal`, 76, then 1 or none from the 21st) and Lillesand
  (`voi_no_app_409`, 65 on the 12th, 1 from the 21st), Bolt Vinnytsia
  (`bolt_ua_app_501`, none from the 5th but one on the 19th and 20th; Bolt opened
  it on 12 March 2026 with the Ukrainian towns above) and Bolt Botoșani
  (`bolt_ro_app_1059`, none from the 3rd, 1 since the 11th). A stray still shows
  where its feed lists it. "None for three days" had missed them, and so did
  the "feed empty" alert until 23 December, which now counts a stray or two as
  none ([Empty feeds](OBSERVABILITY.md#empty-feeds)).
- **1 April 2027:** seven towns emptied in December 2026 with no snow on the
  ground, paused since the 26th (Odesa since the 28th) by the same rule, but until spring (`"until":
  "spring"`, 1 May at the latest): "until the streets are clear" would be untrue
  where they are.
  - Bolt Panevėžys (`bolt_lt_app_455`), at most four scooters since our first
    count, on 7 December, where Bolt ran 240. Bolt ended its season there, in
    Kėdainiai, Alytus and Jonava ([15min](https://www.15min.lt/verslas/naujiena/saugukelyje-lt/bolt-paspirtukai-ziema-kur-dar-galima-jais-vazineti-1662-2823778),
    read in a search result only: the page answers 403).
  - Bolt Lviv (`bolt_ua_app_496`), empty from about 30 November, back with 79 to
    247 scooters from 19 to 21 December, when the snow had melted, none from the
    22nd; and Bolt Ivano-Frankivsk (`bolt_ua_app_990`), 55 to 99 from 11
    December, none from the 22nd. Both stopped on the same day, at 1 to 6 °C.
    Neither our read nor the power cuts did it: both feeds are read each day
    without a failure, and Bolt's Kyiv, Khmelnytskyi and Chernivtsi, read the same
    way under the same cuts, list 94 to 326. No notice was found. Bolt's Ukrainian
    season began on 12 March in 2026 (The Village, above).
    It may bring scooters back in a mild week, as it did on 19 December: the map
    shows them from the next read.
  - Bolt Odesa (`bolt_ua_app_498`), 46 scooters on 18 December, 3 on the 21st, 2 on
    the 23rd, 1 on the 24th and none from the evening of the 25th to the 28th, at 3
    to 11 °C: from the 24th. Bolt named Odesa among the 12 Ukrainian cities it opened
    again "after the winter break" in March 2026
    ([RetailersUA](https://retailers.ua/news/partneryi/bolt-perezapuskaye-sezon-elektrosamokativ-u-12-mistah-ukrayini));
    no notice of this winter's end was found.
  - Voi Knarvik (`voi_no_app_412`), 81 scooters on the morning of 21 December and
    one or none since noon, from the 22nd, and Voi Askøy (`voi_no_app_411`), 87 on
    the morning of 22 December and one or none since that afternoon, from the 23rd.
    No notice from Voi or the towns.
  - Voi Turku (`voi_fi_app_122`), 1,845 on 7 December, taken in by steps to 68 on
    the 22nd, one on the 23rd and none since, from the 24th. By the city's agreement
    the winter season ends on 31 March, though Voi was back early in March 2025
    ([Yle, 3 March 2025](https://yle.fi/a/74-20147184)).
- **15 January 2027:** Dott Gladbeck (`dott_de_gladbeck`), 146 scooters on 21
  December, 16 on the morning of the 24th and none or one since, while Herten, Herne
  and Recklinghausen go on. No winter break: the scooters were used all last winter
  (the city's paper [26/0101](https://gladbeck.transparent.ruhr/papers/261802100100)).
  Paper [26/0461](https://gladbeck.transparent.ruhr/papers/260909100460) puts about 200
  fixed stations in the place of free parking, with at most 300 scooters and
  operators chosen by a selection procedure, "zu Beginn des Jahres 2027", the old
  offer taken down before. The map says that Dott has left since 24 December
  (`data/departed-providers.json`). Who was chosen? If Dott, its feed shows the
  scooters by itself: take the area out. If another, add its feed and retire Dott's.
- **4 January 2027, and again on the 11th:** Hopp in Pécs
  (`hopp_hu_pecs`), whose 214 scooters went from 28 to 29 December 2026 in five
  steps, by day, the last at about 16:00 UTC, its feed answering on time, and in Békéscsaba,
  whose 127 went on 31 December by 11:00 UTC. Neither a season nor an end was found on the 30th
  or on 2 January: [Pécs's page](https://pecs.hu/e-roller/) still describes the service, planned
  as one for the whole year, and no news names either town. New rules for e-scooters began in
  Hungary on 1 January (Decree 682/2026: from 14 years of age, a helmet under 18, shared ones at
  most 20 km/h), so they may be in for that. If they are still empty and the city or Hopp says why,
  pause them or list them as left ([the rule](departed-providers.md#who-decides)).
- **4 January 2027:** two feeds empty for ten days without a winter around
  them, each its town's only scooters: BinBin in Pristina
  (`binbin_xk_pristina`, 49 until 11 December, none since the 13th, while its
  Skopje and Sarajevo go on) and Swing in Dangjin (`swing_kr_dangjin`, 60,
  none since the 14th, while its other Korean towns go on). On 29
  December neither was proven gone, so the map lists neither as left
  ([the rule](departed-providers.md#who-decides)): no news of an end found, in
  Albanian, Turkish or Korean, and
  [BinBin's page of places](https://www.binbin.tech/lokasyonlar/) names no town of
  Kosovo, but did not in July either, when scooters stood there. If a feed is still
  empty on 4 January, look for the operator's word or the town's again, and list it as left
  if either says so.
- **1 April 2027:** Voi's towns on Norway's south coast and around Bergen,
  which Voi took in a few scooters at a time from 13 December 2026:
  Kristiansand / Vennesla (`voi_no_kristiansand_vennesla`, from Entur; 1,320
  scooters on 6 December, 564 on the 14th), Sotra (`voi_no_app_354`; 99 on 6
  December) and Moss (`voi_no_moss`; 215 on 6 December, 84 on the 15th)
  emptied from 15 to 17 December, and Grimstad (`voi_no_app_408`; 89 on 12
  December) on the 20th, Arendal (`voi_no_arendal`) on the 21st, and Lillesand
  (`voi_no_app_409`) all but one on the 20th. Voi Oslo (4,162 on 20 December) and Stavanger
  / Sandnes (2,769) still serve, so Entur's feed and the rider map work. No
  notice from Voi or the towns was found, so they are taken for winter pauses
  with no season published, as Voi Trondheim and Lillestrøm, paused until 15
  and 1 March. The four "feed empty" alerts are silenced in Grafana until 1
  April 2027, 08:00 UTC (`218cd895`). Since 21 December (Desk [778]) the
  catalog pauses the four until the streets are clear, from the first day each
  listed none: Kristiansand / Vennesla and Sotra from 15 December, Moss from
  17 December and Grimstad from 20 December, so the map tells their winter
  break and their alerts stay quiet until 1 May at the latest. Kristiansand /
  Vennesla listed 6 scooters again from 13:00 UTC on 21 December, 149 at noon
  on the 22nd and 407 on the 23rd, when its pause was taken off. Those back
  by then give their dates, for a `seasonal` window the next winter; those
  still empty are read again.
- **1 April 2027:** Voi Fredrikstad / Sarpsborg (`voi_no_fredrikstad_sarpsborg`,
  from Entur), taken in over five days: 392 scooters on 17 December 2026, 102
  on the evening of the 18th, 27 on the evening of the 20th, and none from
  10:25 UTC on the 21st, while Ryde still lists about 325 in Fredrikstad and
  145 in Sarpsborg. Voi has not left: its permit there, with Ryde's, runs to
  31 March 2027
  ([Sarpsborg kommune](https://www.sarpsborg.com/byggesak-og-teknisk/utleie-av-elsparkesykler-i-sarpsborg/)),
  and its feed answers on time with an empty list. Neither Voi nor the towns
  published a winter date, so the catalog pauses it from 22 December, its
  first day without scooters, until the streets are clear: Voi's chip tells
  its break beside Ryde's scooters, and its alert stays quiet until 1 May at
  the latest. Read again then, with who holds the towns' permits from April.
- **1 April 2027:** Bolt Iași (`bolt_ro_app_463`), from 175 scooters on 6
  December 2026 to 39 on 18 December and none from 08:10 UTC that day, while
  Lime Iași still lists about 420. No notice from Bolt or the city was found,
  so it is taken for a winter pause with no season published, as Bolt's
  Oradea and Sibiu above. Its "feed empty" alert fired on 21
  December; the catalog pauses it from 19 December, its first day without
  scooters, until the streets are clear, so the map gives Bolt's break chip
  beside Lime's scooters and the alert stays quiet until 1 May at the latest.
  Read again then, as the entries above.
- **1 April 2027:** Hopp Bucharest (`ro-bucharest`), empty on 18 October
  2026, in case Hopp starts a season there.
- **1 April 2027:** Lichtensteig, out of the map's towns since 18 October
  2026. If Dott St. Gallen's scooters there move on a weekend, put
  `lichtensteig` back in `SYSTEM_EXTRA_AREAS` in `src/lib/feedCoverage.ts`
  and its area in `data/swiss-scooter-areas.json` (as in git history).
- **1 April 2027:** Bird Bastia and Bird Gap
  (`mds.bird.co/gbfs/v2/public/provider/bird/<town>/gbfs.json`), empty on 16
  and 18 October 2026. If either lists about ten scooters that are ridden,
  add it like Bird Ajaccio.
- **1 April 2027:** Bulle, Grenchen and Nyon, out of the map's towns since
  15 October 2026. Check Bird Grenchen (`bird-grenchen`) and Bird Bulle
  (`bird-platform-partner-jmfleets-bulle`) on sharedmobility.ch and at
  `mds.bird.co/gbfs/v2/public/<town>`, whether Zisch still names Grenchen and
  JM Fleets's Trott' app publishes a feed, and Voi's Nyon stations for
  scooters. If one lists about ten available scooters that are ridden, take
  its system out of `LEFT_OUT_SWISS_SYSTEMS` and put the town back in
  `data/swiss-scooter-areas.json` (for Nyon, drop its entry in
  `REGION_ALIASES`).
- **1 April 2027:** Uzbekistan's ATOM Mobility systems, Silk Road Sharing
  in Samarkand (1976) and IZZY in Tashkent (1918), which answered "GBFS
  disabled" on 15 and 18 October 2026. If either answers with scooters,
  Uzbekistan needs its time zones (`Asia/Tashkent`, `Asia/Samarkand`) and
  prices in UZS. The Gulf's ATOM systems too: wer2 (1824 and the rest,
  Qatar), eFly (2253 and 2340, Kuwait), Salik (1118) and Biko (Oman).
  Sweden's Qick (5, 10, 53 and 104) too.
- **1 April 2027:** Latin America and the Caribbean: Bird's four Puerto Rico
  feeds; ATOM Mobility's e-moob (1688 and 2319, Aruba and Tamarindo) and
  Smart Wheels (1875, Curaçao), which answered "GBFS disabled"; Whoosh's feed
  hosts, JET's API and Lime's Chilean slugs. Aruba would need a search box of
  its own that keeps out Venezuela's Paraguaná peninsula, 27 km south.
- **15 April 2027:** Bird Ajax and Bird Surrey, empty on 14 October 2026; the
  Durham Region pilots run from April to October. Lime Grand Rapids too, and
  look for a Veo feed there, and Spin East Lansing (`east_lansing`), the
  city's feed. Laval's season too: the catalog pauses Lime's Laval market
  from 16 November until 15 April, from by-law L-13007; check the 2027
  permit's dates and the amending by-law L-13130
  ([Canada's winter section](canadian-scooter-feeds.md#winter)).
- **20 April 2027:** Bird Saskatoon, empty on 14 October 2026; the city's
  [page](https://www.saskatoon.ca/moving-around/cycling/e-scooters) names
  only Lime. Lime's Saskatoon market, from its rider map, is paused from
  `11-01` until `04-15` in `America/Regina`, from Traffic Bylaw 7200's fee
  season; in 2026 the scooters came back on 5 May, so if the city announces
  a later start, move `until` to it
  ([Canada's winter section](canadian-scooter-feeds.md#winter)).
- **20 April 2027:** Vaughan, Lime's market (`lime_ca_app_vaughan`) and
  Bird's feed (`bird_ca_vaughan`), paused from 1 November 2026 until 1 May,
  Toronto time: both emptied on 3 November 2026, Lime's from about 300 and
  Bird's from 27. The city paused rentals from 1 November 2025 until 1 May
  2026, and a search reading its pilot page gave a pause "as of Nov. 1,
  2026", which the page, refusing automated reads, did not confirm. The pilot
  runs to June 2027: check that it comes back, and move `until` to the city's
  date ([Canada's winter section](canadian-scooter-feeds.md#winter)).
- **20 April 2027:** Voi Jyväskylä (`voi_fi_app_275`), paused from 3
  November 2026 until the streets are clear, Helsinki time. Voi took its
  scooters in from about 1,350 on 30 October to none from about 16:00 UTC on
  2 November; the city's permit allows renting only on snow-free ground,
  from 20 April at the latest
  ([Finnish feeds](finnish-scooter-feeds.md)). The pause holds the alerts
  quiet to 1 May; if Voi is not back by then, they report it. If the
  scooters come back much later or earlier in autumn 2027, move `from`.
- **20 April 2027:** Dott Salo (`dott_fi_salo`), paused from 11 December 2026
  until 20 April, Helsinki time (Desk [738]): Dott took its scooters in from
  about 100 on 9 December to none from 12:50 local time on the 11th. Salo's
  permit terms allow scooters on snow-free ground only, the city telling the
  operators when to take them in, and start the season by 20 April at the
  latest (technical board, 9 December 2025, § 57,
  [minutes](https://salo10.oncloudos.com/cgi/DREQUEST.PHP?page=meetingitem&id=2025901-5)).
  If the scooters are back earlier, move `until` to that day.
- **Late April 2027:** Ottawa's 2027 season. The catalog pauses Ottawa from
  16 November until 30 April, from council's "approximately April 30 to
  November 15"; if the city announces another start, change `until` for Bird
  and Lime.
- **Late April 2027:** Hopp Dalvík, Hopp Ólafsvík (with Hellissandur), Hopp
  Stykkishólmur and Bird Leduc. None of these towns publishes a season, so the
  catalog pauses Dalvík from 21 October, Leduc from 22 October, Ólafsvík from
  23 October and Stykkishólmur from 26 October until 1 May, from the days their feeds emptied in 2026. Check each
  from mid-April: if its scooters come back before 1 May, move `until` to that
  day, as the map says they are back in May even while they stand on it; if
  they are not back by 1 May, "feed empty" reports the feed about 4 May. In
  October 2027, move `from` to the day each feed empties, if it differs.
- **When Bird's scooters are back in Calgary, by late April 2027:** the city
  allows them year-round, but Bird took them in on 22 November 2026, and the
  catalog pauses Bird Calgary from then until the streets are clear, its
  alerts muted until 1 May. Once they are back, set `until` to that day; in
  autumn 2027, move `from` to the day the feed empties, or drop the window if
  Bird runs the winter.
- **April 2027:** the season starts in Belarus, Georgia, Armenia, Azerbaijan and
  Kazakhstan too (Minsk's runs from about 15 March to 15 November): check
  Bolt's ids, Whoosh, the registry, ATOM Mobility and the national portals
  again.
- **April 2027:** Bogotá's rules for shared scooters, which Yango's launch
  there waits for; and new tenders in Hobart, Launceston, Bendigo and the
  Sunshine Coast, whose schemes ended or paused in 2024–26.
- **April 2027:** Dott Malvik, in Norway, from Entur. It listed 15 to 17
  available scooters on 13 and 14 October 2026 and 17 on Sunday 18 October,
  and none was ridden while it was polled. Poll it on a weekend afternoon;
  Entur renews the ids, so match scooters by position, and add it if they
  are ridden.
- **April 2027:** Hopp Wałcz, in Poland. It listed 13 available scooters on
  a Tuesday in October 2026 and 4 on Saturday 24 October, and none was
  ridden while it was polled: none moved from 08:36 to 16:47 that Saturday.
  Poll it on a weekend afternoon, and add it if its scooters are ridden.
- **April 2027:** Albania's ban on e-scooters, Instruction 169 of October
  2025: if it is lifted for rental fleets, sweep BinBin's Tirana area (74)
  twice, a quarter of an hour apart on a weekend afternoon, and add Albania
  if its scooters are ridden. Mostar's area (41) too, which was empty on 25
  October 2026.
- **April 2027:** Turkey's season. Check for public GBFS from Martı and Hop
  and new data on İstanbul's, İzmir's and Konya's open-data portals, and run
  `node scripts/update-binbin-areas.mjs --check` for BinBin's new areas. For
  Martı and Hop, follow [the verified app hosts and access
  blockers](turkish-app-maps.md), rather than treating `gbfs.heyhop.app` as
  the investigated Hop app's endpoint.
- **1 May 2027:** Bird's other Canadian towns (Lethbridge, Red Deer, Kamloops,
  Edmonton, St. Albert, Hamilton,
  Vernon, Brampton, Oshawa, Laval and the rest listed above) and Lime's
  former Neuron towns (Red Deer, Saskatoon, Regina, Waterloo Region): probe
  the slugs again, as a public feed would replace Lime's rider map there. Windsor's one-year contract with Bird, from May 2026, ends
  then too: check that `windsor-on` still answers.
- **1 May 2027:** Hopp Egilsstaðir (`hopp_is_egilsstadir`), from 23
  scooters on 6 December 2026 to one from the 9th and none from the 15th, as
  Vestmannaeyjar and Húsavík above. Its feed answers on time, empty; no notice
  found, so it is taken for a winter pause with no season published. Its
  "feed empty" alert is silenced in Grafana until 1 May 2027, 08:00 UTC
  (`fa284698`). Since 21 December (Desk [778]) the catalog pauses it from 15
  December until 1 May, as Dalvík, so the map tells its winter break. If it is
  back earlier, move `until` to that day; its dates give the next winter's
  window.
- **1 May 2027:** Lime Mississauga (`lime_ca_mississauga`). The city's
  e-scooters "retire for the winter months and return in the spring", with no
  dates, and came back on 22 April 2026
  ([guide](canadian-scooter-feeds.md#winter)). Its feed listed at most 2
  scooters from 30 November 2026 and none from 14 December, its e-bikes still
  out, so the catalog, which sets no window there, showed an empty town, and
  "feed empty" fired on 16 December. It is silenced in Grafana until 1 May
  2027, 08:00 UTC (`d78aca88`). Since 21 December (Desk [778]) the catalog
  pauses Lime there from 14 December until the streets are clear, and since
  22 December Bird from 2 December, so the map shows the town off season. The
  day the scooters return gives the next winter's `until`.
- **Spring 2027:** Dott's six paused Finnish towns (Ekenäs, Hamina, Hanko,
  Imatra, Kalajoki, Kotka), Joe Scooter in Rauma, Hoppy in Crikvenica and Hopp
  in Omiš, Hopp's Greek island towns (Chania, Kardamena, Kalymnos and others),
  Hopp Como and Hopp Augsburg may open for the season; recheck Hopp Nafplio
  then too. Hopp Siglufjörður, out of the catalog since 15 October 2026: add
  it back if it holds about ten available scooters that are ridden. Lime Zug
  and Lime Wetzikon, left out of the Swiss collection: if either lists
  scooters, check whether the city has let rental scooters back; if so, take
  it out of `LEFT_OUT_SWISS_SYSTEMS` and put its town back in
  `data/swiss-scooter-areas.json`.
- **15 to 30 May 2027:** Dott Makkah, empty with a free plan on 15 October
  2026, during the Hajj. Add it if it lists scooters that are ridden.
- **June 2027:** Dott Tignes's summer season. The catalog pauses Tignes from
  8 September until 22 June, the dates of 2026; check Dott's announcement of
  the 2027 season and change the window if they differ.
- **January 2028:** Lime Winterthur, left out of the Swiss collection since
  15 October 2026. Winterthur's licence for Voi alone ends on 31 December
  2027: check which operators the city licenses next, and take Lime out of
  `LEFT_OUT_SWISS_SYSTEMS` if it lists scooters again.
- Every Monday, the [catalog check workflow](../.github/workflows/catalog-check.yml)
  fails when an entry of a covered country is gone.
