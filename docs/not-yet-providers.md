# Brands not on ScootRadar yet

[`data/not-yet-providers.json`](../data/not-yet-providers.json) lists brands
that rent shared kick e-scooters in a town where the map shows none of theirs:
the map lists each one greyed out, as not on ScootRadar yet, and a tap says
the scooters are in the brand's own app.

A town is listed only when a first-party source read on the day says the brand
rents e-scooters there now: the operator's own site or town list, or the city
or permit authority naming it as a current operator. News is supporting
evidence only, never enough alone. A town with any doubt is left out (see
[Excluded](#excluded)). Ryde's towns are in
[`data/unsupported-providers.json`](../data/unsupported-providers.json)
instead.

Checked on 14 December 2026: 5 brands, 16 towns.

## How each town was checked

- **Source:** read on 14 December 2026, with WebFetch or Chrome. No operator
  API, rider app or GBFS feed was called.
- **Not on the map:** `providersForViewport(bounds)` from
  `src/lib/catalogCoverage.ts` was run on each town's bounds that day. None of
  the five brand ids is a key of `data/providers.json`, and none of the brands
  has a feed read under another name (the result for each town is given
  below). The catalog test in `src/lib/unsupportedProviders.test.ts` checks
  the same for every town on each run.
- **Bounds:** the municipality's bounding box from OpenStreetMap Nominatim
  (`boundary=administrative`), rounded to 5 decimals, except where noted.

## Towns

### BIT (BIT Mobility), Italy

Source: [BIT's town list](https://www.bitmobility.it/dove-siamo/), which
gives each town's start date and fleet. Its footer still says © 2023, but the
list is kept up to date: it added Massa in June 2026 and has dropped Prato,
which ended on 31 December 2025, and Firenze, which ended on 31 March 2026.
BIT stopped across Italy on 16 July 2026 while its new compulsory insurance
was activated, and started again on 18 July
([Città della Spezia, 17 July](https://www.cittadellaspezia.com/2026/07/17/monopattini-a-noleggio-fermi-in-citta-bit-mobility-costretti-a-sospendere-il-servizio-ritardi-sullattivazione-delle-polizze-663695),
[18 July 2026](https://www.cittadellaspezia.com/2026/07/18/ritardi-nellattivazione-delle-polizze-sui-monopattini-a-noleggio-servizio-ripartito-in-citta-dopo-il-blocco-663728)).
BIT is not a key of `data/providers.json`, and no BIT feed is read.

| Town | BIT's list | Map's providers there | Supporting evidence |
|---|---|---|---|
| Bari | since July 2020, 500 e-scooters | Dott, Lime | [Kyoto Club, 16 Sep 2026](https://www.kyotoclub.org/it/news/news-dal-mondo/2026/09/16/bari-amplia-la-micromobilita-condivisa-monopattini-anche-nei-quartieri-periferici-e-vicino-alle-stazioni/): BIT, Lime and Dott |
| Bergamo | since August 2020, 595 e-scooters, 200 mopeds | Dott | [Bergamonews, 16 Sep 2026](https://www.bergamonews.it/2026/09/16/bergamo-mette-la-sicurezza-su-due-ruote-bit-mobility-porta-in-strada-la-mobilita-consapevole/922644) |
| La Spezia | since June 2020, 300 e-scooters | none | Città della Spezia, July 2026 (above) |
| Lecce | since August 2020, 250 e-scooters, 50 e-bikes, 100 mopeds | RideMovi | list only |
| Mestre | "Mestre, Venezia", since November 2021, 300 e-scooters | none | list only |
| Novara | since October 2021, 300 e-scooters | none | BIT at European Mobility Week, September 2026 (press) |
| Pescara | since July 2022, 500 e-scooters, 250 e-bikes | none | [Pescara Pescara, 11 June 2026](http://www.pescarapescara.it/2026/06/11/presentati-a-pescara-i-nuovi-mezzi-elettrici-di-bit-mobility-attivi-dal-9-luglio/): a new three-year contract, new fleet from 9 July |
| Pisa | since October 2020, 300 e-scooters | none | [La Nazione, June 2026](https://www.lanazione.it/pisa/cronaca/pisa-noleggio-bici-sostenibilit--13d08ac3) |
| Rimini | since January 2023, 500 e-scooters, 400 e-bikes | Lime | [il Resto del Carlino](https://www.ilrestodelcarlino.it/rimini/cronaca/bici-monopattini-sharing-alcoltest-jiqyzn90): Lime and BIT, the city's 2025 ride counts |
| Taranto | since October 2020, 300 e-scooters | none | [Ecosistema Taranto](https://www.ecosistemataranto.it/en/web/bitmobility/monopattini), the city's own platform, lists BIT's e-scooters (undated) |
| Viareggio | since July 2023, 100 e-scooters, 70 e-bikes | none | list only |

Mestre's bounds are Nominatim's box for the Mestre place node, as Mestre has
no boundary of its own and the city of Venezia's box takes in the whole
lagoon, where no scooter runs.

### Neuron, Australia

Neuron's own site names Australia but no towns. Beam and Neuron have been one
company since September 2025, but Beam's reader leaves Neuron's vehicles out
(docs/beam-app-map.md), so the map shows none of them.

- **Adelaide.** Source:
  [the City of Adelaide's e-scooter page](https://www.cityofadelaide.com.au/transport-parking/public-transport/e-scooters/)
  (© 2026): "Beam and Neuron operate shared E-Scooters in the City of
  Adelaide"; an expression of interest for the operators that follow is under
  way. Map: Beam. Bounds: Adelaide City Council.
- **Brisbane.** Source:
  [Brisbane City Council's e-mobility strategy page](https://www.brisbane.qld.gov.au/traffic-and-transport/transport-plan-for-brisbane/transport-plan-for-brisbane-implementation-plan/brisbanes-e-mobility-strategy)
  (© 2026): access to its shared e-scooter and e-bike scheme is provided by
  Lime and Neuron Mobility. Map: Lime. Bounds: the City of Brisbane.
  docs/coverage-gaps.md (13 December 2026) records that Neuron's Brisbane
  scooters exist but wait for the apps to know the brand.

### Sitycleta (Sítyneta), Spain

- **Las Palmas de Gran Canaria.** Source:
  [Moxsi](https://www.moxsi.es/es/) (© 2026 nextbike GmbH): Sítyneta, the
  city's public e-scooters, next to its Sítycleta bikes, daily from 6:00 to
  23:00, rented in the Sitycleta app. A pilot since September 2023, 87
  scooters at 13 stations at its start
  ([RTVC](https://rtvc.es/la-patineta-publica-llega-a-las-palmas-de-gran-canaria/)).
  Map: none. nextbike's Las Palmas feed is read for bikes only and has no
  scooter (data/spanish-scooter-feeds.json), so the brand id is `sitycleta`,
  not `nextbike`. Listed by the app's name, Sitycleta, rather than the
  scooters' own, as the map's explanation says to find them in the brand's app.

### Skurtt, United Arab Emirates

- **Dubai.** Source:
  [the RTA's e-scooter page](https://rta.ae/wps/portal/rta/ae/home/about-rta/escooter):
  Skurtt is among the approved e-scooter operators, and riders rent through
  the Dott, Skurtt and Lime apps. Skurtt's app (Skurtt Scooters Rental LLC,
  App Store id1450159106) was updated on 15 October 2026. Map: Dott, Lime.
  Bounds: drawn by hand around the city from Jebel Ali to Al Mamzar and
  Mirdif (24.95° to 25.30° N, 55.02° to 55.45° E), as the emirate's box
  takes in Sharjah and Ajman.

### Trott’, Switzerland

- **Bulle.** Source: [the town's mobility page](https://www.bulle.ch/mobilite/27914):
  JM Fleets Intl rents shared e-scooters in Bulle through its Trott’ app,
  since July 2020. The app (App Store id6499127730) was updated in 2026.
  Map: none.

## Excluded

42 candidates, from docs/coverage-gaps.md, the operators' own lists and city
pages, were checked and left out.

**Operator left, or the service ended or is ending (8)**

- Lime, Le Havre (FR): Voi replaced Lime from 6 January 2025, and Lime's region
  there is dormant (docs/lime-app-map.md).
- Bolt, Catania (IT): it won 400 of the city's new permits, but on 14 May
  2026 the city's mobility assessor said he had no news of it, and the paper
  added that Bolt had closed in all its towns
  ([La Sicilia](https://www.lasicilia.it/news/cronaca/3039976/monopattini-in-estate-a-catania-altri-operatori-per-lo-sharing-ma-il-casco-e-un-problema.html)).
- BIT, Massa (IT): on BIT's list since June 2026, but its service there is a
  six-month trial from 16 June 2026
  ([La Nazione](https://www.lanazione.it/massa-carrara/cronaca/mobilita-parte-il-nuovo-servizio-cf531255)),
  due to end about now; no extension found.
- BIT, Verona (IT): still on BIT's list, but the city will leave scooters out
  of its next tender ([Avvenire](https://www.avvenire.it/attualita/nelle-citta-italiane-si-vedono-sempre-meno-monopattini-elettrici_111776)),
  date unknown.
- BIT, Prato (IT), ended 31 December 2025, and BIT, Firenze (IT), ended
  31 March 2026: both gone from BIT's list.
- Neuron, Ballarat (AU): the scheme ended on 31 March 2026.
- Beam, Tulsa (US): Beam stopped there in December 2025.

**No first-party source found or readable (8)**

- Go Mobility, Cottbus (DE): its site fails (SSL), and the press shows e-bikes.
- Elerent, Ragusa and Siracusa (IT): elerent.it times out; press only.
- E-wings, Ukrainian towns: no town list of its own, an Uklon takeover, and
  winter.
- Islaride, Tenerife (ES): no locations of its own.
- Kvik, Slovenia: kvik.si now redirects to an unrelated business.
- Hop, Türkiye: no town list of its own (heyhop.app is an unrelated app).
- Neuron, Port Phillip (AU): the council's e-scooter pages answer 404 now.

**No kick scooters shown, or not split by vehicle (11)**

- Ride Mobility, Vilnius, Kaunas and Tallinn: its list doesn't split towns by
  vehicle, and Tallinn is mopeds.
- blinkee, Poland: no split between mopeds and e-scooters by town.
- Skok, Latvia: mopeds only.
- Martı, İstanbul, Ankara, Bursa, Kocaeli, İzmir and Antalya: its list doesn't say
  which of its scooters, mobilets and mopeds run in each. Its Turkish App Store
  listing still rents scooters, but a review says only in a small part of
  İstanbul, and the province's box would grey Martı across all of it.

**Source stale or doubtful (9)**

- Zeus, German towns: its list says © 2024, and its feeds there are disabled.
- Svišť, Bratislava, Topoľčany and Piešťany (SK): site © 2024, nothing from
  2026.
- Dott's own locations list: it still names Hungary, which Dott left, and
  doesn't split by vehicle; no town was taken from it.
- BIT, Riccione (IT): its card repeats Rimini's figures and links to Rimini's
  page; nothing else names BIT there.
- BIT, Riviera Romagnola (IT): 18 scooters, area unclear (San Giovanni in
  Marignano).
- Beam, New Zealand: not on Beam's own list, and its regions there were empty.
- Beam, Albuquerque (US): the city's program page lists only Lime.

**Permitted, but not shown renting now (5)**

- Hoppy, Athens (GR): the City of Athens gave it 295 parking places on
  6 August 2026
  ([announcement](https://www.cityofathens.gr/anakoinosi/oloklirothike-o-elegchos-ton-aitiseon-gia-tis-etaireies-ekmisthosis-e-p-i-o-egkrithikan-1-574-theseis-stathmefsis/)),
  but Hoppy's own town list names only Rhodes, Kos and Rethymno in Greece.
- Hop Greece Technology, Athens (GR): approved in the same announcement, but
  which app it is can't be told; Hopp's Kifisia area is already read.
- Dott, Athens (GR): approved in the same announcement, but Dott's own Athens
  region answers `ERR_REGION_OFFLINE` (docs/greek-scooter-feeds.md).
- Arnab, Dubai (AE): approved by the RTA, but not among the apps it says to
  rent through.
- Joe Scooter, Rauma (FI): permitted from 2026
  ([City of Rauma, 14 March 2026](https://www.rauma.fi/en/blog/shared-e-scooters-arrive-in-rauma-on-16-17-march-2026-use-regulated-by-a-micromobility-permit/)),
  but its feed listed no scooter in any poll (docs/finnish-scooter-feeds.md),
  and it is winter.

**Already on the map (1)**

- Copenhagen (DK): Lime holds the only scooter permit and is shown.

Voi's and Bolt's own town lists could not be read (403, or no towns), so
neither gave a candidate.

## Check again

On 14 March 2027: each source above, BIT's list for exits, Adelaide's
operators after its expression of interest, and the excluded towns that open
for spring (Joe Scooter in Rauma, the Athens permits).
