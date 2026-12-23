# The live catalog: brands and towns without an app update

From release 1.5.12, the iPhone and Android apps learn the brands and towns added after their
release from the website, so that a brand whose feeds go on (MOIN, on 16 December 2026) shows
in its colour, with its name, chip, counts, filters and app, without waiting for the next release.
Until 1.5.12, a vehicle of a brand an app doesn't know is drawn as a marker in no colour, in no
chip, group or count, with no app to open (docs/german-italian-scooter-feeds.md, "MOIN, December
2026"), and the outside-coverage state lists only the towns it was built with.

## The file

`https://scootradar.com/catalog/v1.json`, written by `scripts/generate-provider-catalog.mjs` with
the website's files (`npm run generate:providers`) and checked by `npm run check:providers`, so it
changes with data/providers.json, the countries' catalogs and data/swiss-scooter-areas.json and
deploys with the website. It is served with the static assets' ETag and
`Cache-Control: public, max-age=0, must-revalidate`: an app asking again with `If-None-Match`
gets a 304. About 746 KB, 174 KB compressed.

```jsonc
{
  "revision": "5d87fdabc198f49e",  // the first 16 hex digits of the SHA-256 of the rest
  "schema": 1,                     // this file's format; one an app of today could not read is v2.json
  "providers": [                   // every brand, in data/providers.json's order
    {"key": "moin", "name": "MOIN", "initials": "Mn", "color": "#055169",
     "app": {"link": "https://ridemoin.app.link/", "appStoreId": 1523833058, "googlePlayId": "moin.app"},  // optional; googlePlayId optional
     "systemIds": {"exact": [], "prefixes": ["moin"]},
     "rental": {"schemes": [], "hosts": ["ridemoin.app.link", "moin-sharing.app"]},  // optional: the apps' part, without the website's
     "switzerland": true},         // only on the Swiss operators
    {"key": "esel", "name": "esel.ac", "initials": "Es", "color": "#2975d1",
     "site": "https://esel.ac/",   // since 23 December 2026: of a brand without an app, in place of app and rental
     "systemIds": {"exact": [], "prefixes": ["esel_de"]}}
  ],
  "matcherOrder": ["bolt_hopp", "…"],  // every key, in the order feed IDs are matched: the longest prefix first
  "swissAreas": [{"center": [lat, lng], "bounds": [s, w, n, e], "providers": ["bolt", "lime", "…"],
                  "bikes": ["lime"]}],                     // since 22 December 2026: those of them that rent bikes there
  "regionalSystems": [["moin", s, w, n, e]],
  "systemsWithBikes": [0, 3, "…"],  // since 22 December 2026: the rows of regionalSystems, from 0, whose app rents bikes there too
  "bikeAreas": [["nextbike", s, w, n, e]],
  "cities": [{"id": "de:Stralsund", "name": "Stralsund", "countryCode": "DE",  // the country upper-case; anchors' keys lower-case
              "center": [lat, lng], "bounds": [s, w, n, e],
              "pauses": [{"from": "…", "until": "…", "timeZone": "…"}],              // optional
              "feeds": [{"id": "…", "pause": {"from": "…", "until": "…", "timeZone": "…"}}]}],  // optional; pause optional
  "bikeCities": [{"id": "…", "name": "…", "countryCode": "…", "center": [lat, lng], "bounds": [s, w, n, e]}],
  "bikeSeasons": [{"id": "lt:Vilnius", "…": "…", "pauses": ["…"], "feeds": ["…"]}],  // since 23 December 2026: as in cities
  "countries": {"anchors": {"de": [lat, lng]}, "credits": [{"title": "…", "url": "…"}],
                "regionTotals": {"us": {"ca": {"name": "California", "names": {"fr": "Californie"}, "latitude": 0, "longitude": 0}}}}
}
```

The sections after `matcherOrder` are those of the Android app's bundled catalog.json, in the same
shapes, which its parser reads (CatalogData.kt); the iPhone app has them as Swift literals in
ProviderCatalog.generated.swift.

`bikes` and `systemsWithBikes` say which apps the maps list with Bikes alone chosen
(docs/bikes-beta.md, "Bikes alone"). Both are optional to an app: one of a file without them lists
every app of the view, as the apps released before do, which pass over them. A position is counted
in the file's rows, before the app leaves out those of brands it doesn't know.

`bikeSeasons` are the towns whose every bike share closes for the season, with their `pauses`: with
bikes chosen, the dock says when they are back ("Off season in Vilnius: bikes are back in April").
`feeds` are those of the apps that rent bikes beside their scooters there, each with its own pause,
which has to hold too. Optional to an app: one of a file without it says nothing of the bikes'
season, as the apps up to 1.5.16, which pass over it.

Not in it: the night bans (data/rental-curfews.json), the rule zones and the city zones. A brand's
town with a night ban added after a release gets it with the next release.

## What the apps do with it

- **At launch**, before the map is drawn, an app reads the copy it saved, checks it (below) and
  uses it in place of the bundled catalog for what follows. A catalog fetched during a session is
  saved for the next launch; while the app runs, it takes from it only a brand the map meets that it
  doesn't know (below).
- **Then**, as the map shows and comes back to the front, at most once every 6 hours, it asks for
  the file again in the background, with the ETag of the copy it has, and saves a new one that
  passes the checks. Only an answer counts toward the 6 hours (a 304, or a file, one that fails the
  checks included): a failure is silent, the same session waits 6 hours, and the next launch asks
  again. An update of the app asks at once (by build number on the iPhone, version code on
  Android), and so does a clock set back before the last answer. The copy and the time of the last
  answer are kept with the app's files (Application Support, filesDir), out of backups and of the
  caches the system empties.
- **Brands**: a key the app was built with keeps its bundled name, initials, colour, app and
  rental links; the file adds the keys it doesn't know, which are shown, counted and filtered like
  the others and on in the filters (as a brand new to an update is).
- **A brand in neither the bundled catalog nor the saved copy** (the first time the app is opened after an install from
  before the brand, or after its feeds went on): from the releases after 1.5.16 on, an answer of the map that names one
  makes the app take that brand from the website's file at once: the file this session has read, or is reading, or one
  asked for now, whatever the 6 hours, but at most every 10 minutes while the website's lacks the brand and a minute
  after a failure. The brand comes with its name, initials, colour, app or site, rental links, feed IDs and areas; its
  markers and an open card change where they are, its chip comes, and it is on in the filters as at a launch that knows
  it (not beside an app chosen alone, nor if the rider had switched it off). Every brand the app knows stays as it is,
  and the rest of the file, towns included, waits for the next launch. Until the file comes, and without one, its
  vehicles, groups and station signs are drawn in no colour and counted while every app is on, and leave with the first
  one switched off; its name is made of its key ("Velo Star"), and it has no chip and no button. Up to 1.5.16 the brand
  comes with the next launch; until then its groups are neither drawn nor counted, Android leaves out its station signs
  too, and its name is the key ("Velo_Star").
- **Feed IDs**: the file's matchers, in `matcherOrder`, replace the bundled ones, so a new prefix of
  a known brand works too.
- **Areas, towns and countries**: the file's replace the bundled ones whole, so a town added or
  gone since the release is listed or not in the outside-coverage state, the search's "Cities with
  scooters" and the zoomed-out totals. An area or town that names a brand the app doesn't know
  after the merge is dropped.
- **Rental links of a new brand**: its schemes and hosts are kept only if each passes the checks
  scripts/rental-links.mjs makes on data/providers.json (a lower-case scheme of the operator's app,
  none of `NOT_APP_SCHEMES`; a lower-case host name of two labels at least, none of
  `LINK_SERVICES`); a brand with none that pass opens its app's store page, as a brand without a
  rental link does.

- **A brand without an app** (LastenVelo Freiburg, esel.ac and WhiteBikes, 23 December 2026) gives its `site`: its cards'
  button says "Open …’s website" and opens that address in the browser, never a link of its feed. The apps have the
  button from 1.5.16 on, and keep a site only if it is https on a host name, with no port, user or query, and none of
  `LINK_SERVICES`; one that is not is left out and the file kept. From 1.5.12 to 1.5.15 they pass over the field, and
  the brand's cards have Directions alone: each release's own reader was run on the file before it went live.

## Checks

An app uses a file only if all of these hold, and otherwise keeps the bundled catalog (and the copy
it had, if that one passed):

- `schema` is 1 and `revision` is a string;
- every provider has a key matching `^[a-z][a-z0-9_]*$`, used once, a name and initials, a colour
  `#rrggbb`, and a matcher (an exact ID or a prefix); an `app` has an `https://` link on a host
  name and a positive App Store id;
- `matcherOrder` lists each provider once;
- every coordinate is a finite number, every box has south ≤ north and west ≤ east, and every town
  has an id, a name and a two-letter country code;
- every position in `systemsWithBikes`, where there is one, is a row of `regionalSystems`;
- there are at least as many towns as the bundled catalog has, less a tenth: a file that lost
  most of its towns is a mistake, not news.

## Use counter

`vehicle_select`, `station_select` and `rental_open` carry `kind: live` when the brand is one the
app learned from the file (not one it was built with): the cards of such brands opened, and the
taps on Open in. A catalog saved sends `catalog_update` with `result: saved` and the number of
brands learned as `value`; a file that failed the checks sends `result: invalid`. Grafana's
"ScootRadar — Feature use" dashboard has the panel "Brands from the live catalog: cards opened and
rental taps, by brand" (docs/analytics.md, "Feature use").

## Changing the format

A change an app of today can read (a field added, which the apps ignore) stays in v1.json. One it
could not read raises `LIVE_CATALOG_SCHEMA` in the generator: the file goes to v2.json, and v1.json
must keep being written as it is, for the apps that read it, until they are gone.
