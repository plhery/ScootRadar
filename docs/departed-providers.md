# Providers gone from a town, or on a seasonal break

When an operator leaves a town, its chip would otherwise stay in the map's
dock and Filters there with no scooters ("Bird 0" in Zürich after Bird left
on 7 December 2026). Instead, for a while, the map lists it greyed with an
emoji in place of a count, and a tap says why:

- **👋 Left this area**: for 30 days from the day it left, counted from the
  start of that day in UTC. The tap says "Bird stopped renting scooters in
  Zürich on 7 December." The towns are in
  [`data/departed-providers.json`](../data/departed-providers.json), each with
  the day it left, its bounds, and a source: the operator's notice, the press,
  or its own feed emptying. An area's id is the id of the feed read there, or, where
  the feed goes on in the towns around, as in Holon, one of its own, with the feed in
  `emptyNearby`: its zones are still read.
  An operator that took its scooters away but still rents bikes in the town,
  as Dott in Brussels, has not left it: its area says `"bikesStay": true`, the
  answer carries it, and the map says "Dott no longer rents scooters in
  Bruxelles" and "No longer rents scooters here" instead. The apps say so from
  the first builds after 22 December 2026; those before say it has left.
  An area with an `until` is listed to the end of that day instead, whether
  its month is shorter or longer: Bird's 27 French, Portuguese, American and
  Austrian towns where mostly only its own emptied feed and its list of towns
  say it left are listed to 4 January 2027, the day those feeds are read again.
  The 14 of them where others rent too are listed since 25 December only: Bird
  stood there with 0, in Lisboa, Porto and Innsbruck, or with "No data from Bird
  right now", in Long Beach.
  So are the eight others left on 1 December whose emptied feeds are read until
  that day too, and Roma to 15 January, when its feed comes out: Bird's Dallas,
  Los Angeles and New York, and Spin's five in California. Thirty days would
  have ended on 31 December, and left them at 0 without a word over New Year.
  A day to come may be written in advance: nothing changes before it, and after it the
  operator's scooters still show for as long as it lists any in view. On 26 December 2026
  the four departures of the turn of the year were, each named by the city or the press:
  Spin from Tampa, Lime from Uppsala, Bolt's scooters from Bruxelles, and Lime, Dott and
  Bird from Holon.
- **☃️ On a seasonal break**: an operator whose scooters are away for the
  season in the town at the view's centre, from the catalogs' seasonal pauses
  (`seasonal` in the `data/*-scooter-feeds.json` catalogs) or a feed its operator closed for
  the season. When each of its areas has a day the scooters come back, the
  chip stays the whole break and the tap gives the month. When the day isn't
  known (a pause until the streets are clear, or an operator that closed its
  season), the chip shows for the break's first 30 days only, and the tap
  says so. The cache keeps the moment an operator closed a feed's season
  (`FeedSnapshot.seasonOverSince`); a feed it saved closed before it kept that
  has no known start, so it gets no chip.

Neither is listed where the operator has scooters in view, in a view of another
town (one holding that town’s centre and not the departed one’s), or where another of
its feeds is still read (Bird in Basel), unless the area names that feed as
empty too (`emptyNearby`: Bird's Porto and Matosinhos feeds, whose boxes a view
of Maia meets). Scooters only: bikes are not affected.

A fleet in store isn't back: while next to all the vehicles of a feed in this
file stand in one spot of 180 m, ten or more of them, the cache lists none
(`collectSnapshotFeed`), and it lists all again once some stand elsewhere. Spin's
143 scooters at UC San Diego came back into its feed on 29 December 2026 within 15 m
of each other, four weeks after it left. The cache's counts say 0 then, so read
the operator's feed itself before retiring it.

Its ride and parking zones go with it: from the day it left, the cache reads no
zones of a feed in this file (`zonesLeft` in `server/zoneStore.ts`), unless its
bikes stay, or the feed still lists 50 scooters or more, which the map shows: a
leaving day written ahead begins in UTC, on the evening before in Tampa. Until
24 December 2026 they were still drawn, for riders of the operators that
remained to keep to: 189 of Bird's in the middle of
Dallas, 70 in Rome, and Spin's in San Francisco.

## How it gets to riders

The cache and the Worker add `meta.departed` and `meta.onBreak` to every map
answer (`withUnsupported` in `src/lib/unsupportedProviders.ts`, `onBreakIn` in
`src/lib/scooterSnapshots.ts`), and the clients turn them into chips
(`providersAway` in `src/lib/dockModel.ts`). Neither adds a failed source, so
app builds from before see no provider down: they still show the operator with
none until riders update. The use counters are `departed_view`,
`departed_open`, `on_break_view` and `on_break_open` ([analytics](analytics.md)).

## Who decides

Since 29 December 2026 (Desk [880]) nobody is asked when a town loses its
scooters, or its last operator: whoever finds it lists the departure, or the
seasonal break, and retires the town when the message's time is over. What it
takes stays the same:

- the feed has been empty for days, and answers on time;
- the operator's own page or list of towns was read, and the city's or the local
  news: one of them says the service ended, or the town is gone from the list. An empty
  feed alone, in a town the operator still names, isn't proof;
- the next look has a date in
  [coverage gaps](coverage-gaps.md#dates-to-check-again);
- the feed stays in the catalogs while the end isn't certain, so scooters that
  come back show by themselves.

An operator whose map empties in many towns at once, with no word of an end, is
not listed as gone from any of them. The map says it has no data from the
operator there ([`data/emptied-feeds.json`](../data/emptied-feeds.json), as
[Bird in the United States](bird-app-map.md#no-scooter-in-the-united-states-since-1-january-2027)
since 1 January 2027), until each town has proof of its own.

Still asked first: taking out a whole provider that has scooters, and
anything that needs an account or a payment.

## Adding a town

Add an area under its provider in `data/departed-providers.json` with `left`
(the day the scooters went, `YYYY-MM-DD`), `checked`, a `source` (https), the
town's `bounds` (the feed's service area), and a short `note`; and
`"bikesStay": true` where the operator still rents bikes there. Give it an
`until` where its feed is to be read again before it is retired. Its feed can
leave the catalogs at once, as Bird's seven empty Italian and Spanish feeds
did on 16 December 2026: the waving hand and `meta.departed` come from this
file, not from the catalogs. Where the town then leaves the map's towns, as
Getafe did, the answer for a view outside coverage carries `meta.departed`
too, and the website and the apps list the operator as gone there rather
than sending the rider to the closest towns. Take the area out of the file
once its month is over (see
[coverage gaps](coverage-gaps.md#dates-to-check-again)).
