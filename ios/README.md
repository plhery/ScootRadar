# ScootRadar — iOS app

The SwiftUI and MapKit app for ScootRadar, for iOS 26 or newer. It shows the same
live data as [scootradar.com](https://scootradar.com) and is meant to
behave and read like the website, with iOS controls and Liquid Glass. It uses the
bundle identifier `com.plhery.scootradar` and appears as **ScootRadar** when
installed.

## Run it on your iPhone

1. Install Xcode 26 or newer and open `ScootRadar.xcodeproj`.
2. Select the **ScootRadar** target, open **Signing & Capabilities**, and
   choose your team. Change the bundle identifier if Xcode asks for a unique
   one. A free Personal Team cannot sign the **Associated Domains** capability
   (links from scootradar.com); remove it there for such a build.
3. Connect the iPhone, enable Developer Mode if prompted, select it as the run
   destination, and press **Run**.
4. The app opens on a map of Switzerland with city totals. Tap **Near me** and
   allow location access to see the scooters around you, or search for a city or
   an address instead.

No API keys or third-party packages are required.

To rebuild and reinstall the app on a phone while renewing its development
provisioning profile (a year with the paid team `HGC93X794T`, seven days with a
free Personal Team), set `SCOOTRADAR_DEVICE_NAME` to the iPhone's name and run
the repository-level `scripts/refresh-ios-app.sh`.

## What the app shows

One screen: a full-screen Apple map, a search bar at the top, a dock at the
bottom and a locate button above the dock. Filters and Settings open as sheets
from the search bar.

In a large window, such as an open iPhone Duo held sideways, the search bar, the
notices and the dock's card stand in a panel down the leading side instead, as
on the website on a computer, and the map centres what it shows on the part
beside the panel. Turned sideways while it is on its way to a place, as when
locating, it still lands there, in the middle of that part and as close in.
Filters then open in a popover from the panel's search bar, as tall as their
list where the window has the room, and Settings in a form at the side. A window
that goes from one layout to the other closes Filters and leaves Settings open.
The providers stand in the panel's card as
a list, one row each with its colour, its count and a check, under an "All
providers" row, where the dock of a phone has a row of chips. Like the card of
Maps, the panel's card folds down to one line under the search bar, "23 m ·
Bird · 1 min · Live" or what the card says instead, with the grabber at its foot
or a swipe on it; a tap on the line opens it again, and so does choosing a
scooter or a parking bay on the map. The notices stay while it is folded, the
map shows under it, and each window keeps it folded or open across launches.

On an iPhone Duo partly open, the controls keep off the fold. Open like a book
and held sideways, the panel keeps to the leading half and the map centres what
it shows in the trailing one, with Apple's logo past the fold. Standing like a
laptop, upright, the map takes the upright half, and the search bar, the
notices, the locate button and the dock go down to the half lying flat, within
reach; the map still runs under them. Folded or opened while the map is on its
way to a place, it still lands there, in the middle of the part in view; once
the map has been moved, what is in the middle stays there. The app reads the
fold from iOS 27.1; built with an older SDK, it lays out as on a flat screen.

With a keyboard, as in Maps: ⌘F, or / while nothing takes text, opens the
search; ⌘L locates; ⌘+ and ⌘− zoom; ⌥⌘F opens the filters; ⌘1, ⌘2 and ⌘3
choose the standard, quiet or satellite map; ⌘, opens Settings; Esc closes the
search, then the card of a scooter or a bay; and ⌘\ folds or opens the panel.
They are the screen's own, made without menus, and stand down while the
filters or Settings are open, so that what is typed there stays there.

**Map.** Zoomed out, each city shows its total; closer, clusters; from street
level, one dot per scooter in its provider's colour, at its exact place, larger
and brighter the shorter the walk to it. Scooters parked on one spot stand side
by side. The nearest scooter of each provider carries its name and the walking
time, and close up a dot is large enough for the provider's initials. Parking
bays appear as `P` from street level. Tapping a city or a cluster zooms in. The
map opens tilted by 20°, so the buildings stand up a little; two fingers tilt it
further or lay it flat. It is the least MapKit keeps: a smaller tilt is flat
again at the first zoom. A new install opens on the **Quiet** map style; a style
chosen in Settings is kept.

**Locate button.** Until the phone has been located once it is a blue **Near me**
pill; after that, a round button. Locating zooms the map to about 350 m across.
When location access was granted earlier, the app locates by itself on launch. It
asks for the scooters around the phone's last fix as it opens, before its map is
made, for the view that map comes to: how far around the rider it showed the last
time it went to them.

**Search bar.** It reads as a search field until you search a place, also once
you are located: the dot on the map says where you are. A searched place shows
in the bar with a button to clear it, and a place where no operator shares data
does not promise scooters.

**Search.** It opens on the field. Before you type: **Use my location**, the
last place you chose, with a ✕ to forget it and a **No data** tag where no
operator shares data today, and the six nearest cities with scooters. A link
to a city on the site opens it without replacing that place. Typing
two characters or more lists places with a second line and a **No data** tag
where no operator shares data; Return chooses the first. Streets and addresses
are found in every country the app covers, typed in the country's own script
too. A chosen place becomes the point walking times are measured from, until it
is cleared.

**Dock.** At street level, while you or the searched place are on the map, the
nearest of the scooters in view: how far, whose, and how long on foot. Tapping
that line opens its card. Otherwise the number of scooters nearby or on this
map. Under it, how fresh the data is (**Live**, **Updated 3 min ago**, **City
totals · refreshed hourly**; beside the nearest scooter **Live** is left out),
and one chip per provider, largest first. The chips remember each rider's own
combination between launches. When there is nothing to show, the dock says why:

- no operator shares data here: the three closest cities, with their distance;
- the filters hide everything: how many scooters, and buttons to show them all
  or edit the filters;
- the area is covered but empty: zoom out or move the map.

A provider is named as not sharing data only when one of its feeds failed, it
operates in the area on screen and none of its scooters is in view. City totals
name no one.

**Scooter card.** Selecting a dot or its name replaces the dock with the scooter:
the provider and three figures. They are the walking time and the distance from
you or from the searched place, then the price estimate for a ride of 5 to 30
minutes, or the battery or the range where there is no price; without a place
to walk from, the battery, the range and the price. What is not among the
figures is the line under the name. Under them, **Open in** the provider's app
and **Directions**. Opening the provider's app does not reserve the scooter.
Where the feed links no scooter, as Lime's, Bird's and PubliBike's never do, nor Voi's,
Dott's and Bolt's rider maps, **Open in**
opens the provider's app on its universal link, or its App Store page when the
app is not installed; the app never asks iOS which apps are installed. So does
a link to the scooter that nothing opens, as Bolt's `bolt://` without Bolt's
app. A tap that opens nothing at all, as for an operator without an App Store
page in the catalog, ends in the error haptic.
Tapping the header centres the scooter in the part of the map the card leaves
visible.

**Parking bay card.** Selecting a `P` shows the bay, whether parking there is
required in this zone, and **Directions**.

**Walking route.** **Directions** on either card draws the way on foot in the
app, from the searched place or else from you. MapKit's walking directions find
it, with no other service asked. The map fits the whole route between the search
bar and the card, and a trail of blue dots draws itself from the start to the
scooter. The button becomes **Hide route**, and the card and the map's label
count the minutes along the route. As you walk, the part behind you disappears.
Leave the route, or have the scooter move, and a new one is found, at most every
15 seconds; the camera never follows you. Within 20 m the trail fades and the
card says **You’re there.** A walk of more than 10 km opens Apple Maps as before.
When no route or no location is found, the card says so and offers **Open in
Maps**. Closing the card or choosing another scooter or bay ends the walk; until
then the scooter stays selected wherever the map goes. When two reads of its
app's data no longer list it, the card stays open with no actions and says
someone may have taken it. Operators and the server give scooters new ids now
and then: the card and the walk follow a scooter of the same app standing where
theirs stood under an id not listed before, but not one standing where another
scooter of that app was seen beside it, live or faded, since the card opened. A
walk you have arrived at stays so under the new id, and a scooter said to be
taken that is listed again, under its id or a new one, has its card and
**Directions** back.

**Ride and parking zones.** A preview, on unless turned off under Settings ›
Map, as on the website: from zoom 14 the map draws the zones the operators
publish, above the roads and under their names, the route and the scooters. No
riding is hatched red within a solid edge, no parking orange within a dashed
one and slow zones (18 km/h or less) blue within a dotted one, in the web's
colours, lighter on a dark map and on satellite. Each kind's zones are merged
into one shape, so the same rule of five operators over a street is drawn once,
within one edge, and no parking's and slow zones' edges give way within no
riding's zones and along their edge. Zones follow the provider filter: only the
providers shown are merged, so one provider shown shows its own. A legend beside
the locate button says what the colours mean, or asks to zoom in, or says that
none are known here or that they can't be had right now; where the map holds
zones of the place and none is in view, there is no legend. It names each kind
once, whether the operators or a city set it: a city's rule has a line of its
own only for its hours. A rule with hours, such as Seoul's streets, is hatched
the other way, on the map and on its line, and drawn apart from no riding at
all hours. Who sets the cities' zones is credited once each, small, at its
foot, linked to where they say so.

**Location problems.** A card under the search bar: **Location is off** with
**Open Settings** and **Search a place**; **Precise location is off**, for a
rider who allowed the approximate location only, with the same two (Android has
**Try again** in place of the second, and asks for the precise one);
restricted on this device; or not found, with **Try again**. It stays
dismissed until the next attempt.

**Links from the website.** A link to the map on scootradar.com, such as a
city's **Open the map** in a guide, opens in the app when it is installed
(universal links: `public/.well-known/apple-app-site-association` and
`ScootRadar.entitlements`). `Models/ScooterMapLink.swift` reads it as the web
map does: a city's centre opens like the city chosen in the search, any other
point moves the map there, `minRange` sets the range filter, in metres,
`zones=0` or `zones=1` turns the zones off or on, `vehicles=scooter`, `bike` or
`scooter,bike` sets the Filters' Vehicles, and `parking=0` or `parking=1` turns
Parking spots off or on, each for that visit; any other value sets nothing. The
next launch or a link without one restores the rider's saved setting. Moving the
slider, choosing the vehicles or flipping a switch saves the new choice. Reset
saves **Any** as the minimum, Scooters and the parking bays on, and leaves the
zones, which are no filter. The battery minimum of an older link,
`minBattery`, is left out. The first location
fix after a link leaves the map where the link put it. Safari's Smart
App Banner on the site names the page it is on, with the link's parameters, so
its **Open** lands in the same place. Try it with
`xcrun simctl openurl booted "https://scootradar.com/map?origin=47.3769,8.5417"`.

**Filters.** One minimum, a range slider (Any, then whole kilometres up to
30 km, or whole miles up to 20 mi where lengths are in miles, as Settings ›
Units has them), and the providers with their count in view, or a note when a
provider is not sharing data. Scooters and bikes have a set of ticks each: with
Scooters or Bikes chosen in Vehicles the list is that kind's, and with Both it
is two groups, Scooters and Bikes, so that PubliBike's bikes can be hidden and
its scooters kept (Desk [552]). The Bikes group lists the providers with bikes
in view and those of bikes alone operating there. With Bikes alone the dock and
the list leave out the providers that rent no bikes in the town, whatever their
feeds hold at the moment, and the map their parking bays
(`ScooterProviderCoverage.bikeProviders`; docs/bikes-beta.md, "Bikes alone"). A
provider's scooters and bikes are shown by their own set, its bike stations by
the bike set, and its zones and parking spots by the set of the vehicles chosen,
either with Both; until one is changed, the bike set is the scooter set as it
was (kept as `disabled-bike-providers` from the first change). One provider alone
in a set stays alone when the catalog adds others (`only-provider` and
`only-bike-provider`).
The dock's chips, All and
Reset act on both sets with Both. A scooter whose feed gives a range needs that far.
One that reports only its battery is judged pessimistically, by its battery
times how far a full battery takes its app's scooters at the least, from the
answer's `batteryRanges` (10 km for an app it does not name), in whole numbers:
6 km needs 53% of a Lime, whose full battery reads 11.5 km. One with neither is
hidden. Under the slider, while a minimum is set, one paragraph says the battery
each app's battery-only scooters need, "Scooters that only report a battery need
at least 9% (Voi), 21% (Bolt) and 53% (Lime).", the apps whose are all hidden as
even a full battery may not reach the minimum, and that scooters with neither
are hidden; VoiceOver reads it after the slider. Zoomed out, the server filters
the groups it counts by the same rule (`minRange`); zoomed in, the app filters
the scooters itself. **Reset** is in the header and the button at the bottom
says how many scooters the map will show.

**Settings.** Three choices as tiles, the first two each under a small picture of
what it gives: the appearance (Auto, dark from half an hour after sunset to half
an hour before sunrise; System, which follows the iPhone; Light; Dark), the map
style (Standard, Quiet, Satellite) and the language. Then the
units (Auto, which follows the iPhone's region, km or mi), which every
length and speed the app writes follows at once. VoiceOver reads both Autos as
the whole word, Automatic, Automatisch, as "Auto" alone also means a car in
German, Dutch, Norwegian and Italian; the map's scale, which MapKit
draws in the iPhone's own units, shows only where both are in miles. Then the
passes per provider (free unlock, free minutes, optional expiry date), listed
for the providers that operate where the map is or that already have a pass;
and About: **Rate ScootRadar**, which opens the App Store's page for writing a
review (`ScooterLinks.review`, event `review_link_open`); **Send feedback**, a
mail to hello@scootradar.com whose subject names the version, shown under it;
map and data credits, Privacy with the usage switch and the privacy notice, and
the source code on GitHub.

**Rating.** The app asks for a rating only with Apple's prompt, and only at a
calm moment on the map: once a load shows a fresh feed, after 5 seconds with
nothing over the map (no card in the dock or the panel, no search, sheet,
popover or location card) and no touch, never from a button. A touch or a link
opened ends the wait, and the next fresh load starts another. It asks from the third day
with a fresh feed, as a rider still using the app then likes it, once per
version and 30 days apart at the soonest, and never on a day a load failed, the
data was delayed as the dock says it, every provider in view was down or the
rider was outside the area any operator covers (`Models/ScooterReviewPrompt.swift`).
An answer of feeds being collected again, as the first of a view mostly is
outside Switzerland, is no delay while none of its apps is late: it counts the
day with use and leaves it free to ask. Up to 1.4.0 it
asked only when the rider came back from the operator's app 5 minutes to 2 hours
after **Open in**, which riders seldom did. iOS shows the prompt at most three
times a year, and never in TestFlight. Settings' **Rate ScootRadar** is the way
to rate at any time: it opens the App Store's page for a review, which no limit
holds back, and asks nothing of Apple's prompt. A Debug build launched with
`-ReviewPromptDue YES` asks at every calm moment, the first fresh feed's too, so
a simulator shows the prompt.

The app is translated into English, German, French, Italian, Dutch, Norwegian,
Portuguese, Spanish and Icelandic, and starts in the first of the iPhone's
languages it speaks. A language chosen in Settings changes the app's own text at
once; what iOS draws, such as the names on the map, follows the next time the
app opens. The app follows Dynamic Type up to
the accessibility sizes, labels map markers and search results for VoiceOver,
and respects Reduce Motion.

## Data and freshness

The app reads `https://scootradar.com/api/scooters` for the area on screen
and `https://scootradar.com/api/geocode` for search, to which it sends the
language it is shown in. With the zones on it reads `/api/zones` for the same
area rounded out to 1/50° (about 2 km), written as the web writes it, so both
apps ask the same addresses; an answer serves every view inside its area, and
the last eight serve for five minutes, in memory. While the server is still
reading some feeds' zones, the app asks again every 3 seconds, three times, while
the legend names the kinds of those that came. Where some are still on their way
after the last try, or a feed's zones could not be read (`meta.unavailable`), the
legend says the zones are unavailable, not that none are known: those that
came stay drawn, their kinds named beside it, the answer is not kept, and the next three refreshes of the
scooters ask for it again, as the web asks three more times; then it is asked for
when the map comes to the area anew. An answer with zones left out to keep it small
(`meta.truncated`) names the kinds drawn and asks to zoom in; it serves its own
area alone, so a closer view asks for its own, also one zoomed into while that
answer was on its way. An area across the
180° line, east of New Zealand, is asked for in one request whose west is greater
than its east, as the web map does (`GeoBounds`). The endpoint is set in `Services/ScooterAPI.swift` if a
local or preview backend is needed.

The API covers Switzerland and the towns of the catalogs of the other countries
of `data/countries.json`, which `ScooterCityCatalog` lists and counts for the card
shown where there is no scooter data.

From 1.5.12 the brands, feed IDs, areas, towns and countries are those of the live
catalog, `https://scootradar.com/catalog/v1.json` ([docs/live-catalog.md](../docs/live-catalog.md)),
where a copy kept passes its checks: a brand or town added after the release shows
without an update. The copy is read and checked once, as the app starts
(`ScooterCatalog.current`); the map asks for the
file aside as it opens and comes to the front, at most every 6 hours and with the
ETag of the copy kept, and keeps a new one that passes for the next launch
(`Services/ScooterLiveCatalogUpdater.swift`). While the app runs, only a brand the
map meets that it doesn't know is added (`ScooterCatalog.add`), from the file asked
for at once. A brand the app is built with keeps
its own name, colour, app and rental links; one the file adds is on in the filters.
Prices are in the currency of the feed's tariff, where it supplies one. The backend loads
feeds for the visible map area only.

Refreshing is automatic while the app is in front: at the interval the server
names (a minute, an hour for city totals) or shortly before the data expires,
and at once when the app returns to the foreground with data that is due.
Individual scooter positions have a fifteen-minute maximum age, measured from the
source timestamp. Parking availability has its own five-minute expiry.
There is no refresh button. **Try again** appears only when something failed:

- a refresh failed and the data is still valid: the dock says so and keeps the
  markers;
- nothing has loaded yet: a banner under the search bar gives the reason;
- the data expired and the refresh after that failed: the map is cleared and the
  dock says the positions are out of date.

What failed is asked for again ten seconds later, whatever was loaded before it,
and at once when the app comes back to the front or the phone is online again or
on another network (`networkCameBack`, at most once in ten seconds). The Android
app and the website do the same.

While the server behind the data is down, for maintenance or a reboot, the
Worker says so (`X-Scooter-Origin: down`; DEPLOY.md, "Maintenance") and none of
this applies: a calm notice under the search bar, with a clock and no button,
says "Scooter data is paused for a few minutes of maintenance. Showing scooters
from 22:02." over the scooters the Worker kept, or "ScootRadar is down for a few
minutes of maintenance. Scooters will be back shortly." without any, and adds
"Scheduled maintenance, back around 22:20." when it was announced, or, once that
time has passed, "Scheduled maintenance is taking longer than planned." The dock
reads "Data delayed" without **Try again**, the out-of-date card waits, and the
map asks again when `Retry-After` says (ten seconds to five minutes), dropping
the notice once the server answers.

The server collects feeds only for its own maps and apps. When an answer for
scooters says the app holds no pass (`X-Scooter-Pass: none`), the app asks for
one aside, never holding the scooters up, at most every 10 minutes and one ask
at a time: it signs a challenge from `/api/pass/challenge` with App Attest, the
first time by attesting a new key, then with an assertion of that key, and
sends it to `/api/pass`. A key Apple fails to attest is attested again on the
next ask only if Apple's service was out of reach (`serverUnavailable`); after
any other error the next ask makes a new key, as Apple's guide asks. The pass
goes with each request for scooters, not for zones or files, as
`X-Scooter-Pass` until it expires a day later, and works only from the network
it was given on. Nothing is enforced yet: where App Attest is not supported,
as on the Simulator, or an ask fails, the app asks as before
(`Services/ScooterPass.swift`).

## What stays on the phone

The filters, the appearance, the map style, whether the zones are shown, the language, the passes, the ride
length used for price estimates, the usage choice, whether the phone was
ever located, how far around you the map showed when it last went to you (not
where), the server's pass with its expiry and the App Attest key's
identifier with the server's signed copy of it are kept in the app's settings, and for the rating prompt the
number of days with a fresh feed, the last day something went wrong, the
version and day of the last ask (up to 1.4.0 also the time of the last **Open in**,
which later versions delete). The last
place chosen in the search is kept in its own file in Application Support, left
out of backups, until another is chosen or it is forgotten with its ✕. The live
catalog, its ETag and the time it was last asked for are kept in Application
Support's `LiveCatalog/`, out of backups: not in Caches, which iOS empties when space
runs short, as a launch without the copy would lose the brands it adds and a rider's
filter on them. Your location, the other places you searched and the text you typed
are never stored.

## Usage analytics

Screen views and action events go to the self-hosted Umami, under "ScootRadar
iOS" with the `ios` tag; the site's are under "ScootRadar". Settings › About ›
Privacy lets riders turn this off. No address text, precise locations, vehicle
IDs or advertising IDs are sent. Simulators, previews and tests are excluded by
default. See [the analytics event catalog](../docs/analytics.md). An installed
app only changes when it is rebuilt and reinstalled; a web deployment does not
update it.

## Code

- `Models/` — `ScooterModels.swift` holds the data types and the rules the dock,
  cards and status lines are built from; `ScooterFiltering.swift` the filters and
  counts; `ScooterMapLook.swift` the look of the map as plain rules: the size of
  a dot, the names and where they stand, scooters on one spot, the nearest
  scooter of the dock and the figures of the card. `WalkRoute.swift` holds the
  walking route: how far is left, where the rider is along it, when they left it
  or arrived, and the walk's states.
  `ScooterCatalog.swift` holds `ScooterProvider`, a struct over the brand's key, and
  the catalog in use; `ScooterLiveCatalog.swift` reads, checks and merges the live
  catalog. `ProviderCatalog.generated.swift` (the build's providers as data,
  service areas, covered cities), `CityZones.generated.json` (the cities' zones built in, read by
  `BuiltInCityZones`, a city at a time) and `ScooterAPIContract.generated.swift` (the API's shape) are written
  by `npm run generate:providers` and `npm run generate:api-contract` from the
  repository's shared data; do not edit them by hand.
- `Services/` — the scooter API and its pass, the live catalog's fetch, the address
  search, MapKit's walking directions and analytics.
- `ViewModels/ScooterMapModel.swift` — the state of the screen: loading and
  refreshing, location, the selection, filters, passes, and what the dock shows.
- `Views/` — `ScooterMapScreen.swift` lays the screen out; `ScooterMapView.swift`
  is the MapKit map and its markers, `ScooterMarkerArt.swift` their pictures,
  `WalkTrailOverlay.swift` the dotted walking trail,
  `ScooterZoneOverlay.swift` the operators' zones (`Models/ScooterZones.swift`
  reads them and holds their look);
  `ScooterControls.swift` the dock, cards,
  sheets and notices; `SwissAddressSearch.swift` the search bar and panel.
- `en.lproj`, `de.lproj`, `fr.lproj`, `it.lproj`, `nl.lproj`, `nb.lproj`,
  `pt.lproj`, `es.lproj`, `is.lproj` — every string, keyed by its English text.
  A new string needs an entry in all nine.

The Xcode project lists its files one by one, so a new Swift file has to be added
to `ScootRadar.xcodeproj` as well.

## Tests

`ScootRadarTests` covers the models, the filters, both API clients, the screen
model and that the main states render. Run them in Xcode with **Product › Test**,
or from the repository root:

```sh
xcodebuild test -project ios/ScootRadar.xcodeproj -scheme ScootRadar \
  -destination 'platform=iOS Simulator,name=iPhone 17' \
  -parallel-testing-enabled NO CODE_SIGNING_ALLOWED=NO
```

Keep `-parallel-testing-enabled NO` (or `-parallel-testing-worker-count 2` at most).
The scheme tests in parallel on clones of the simulator, and each clone downloads
about 1.9 GB of Siri and Apple Intelligence assets: on 26 October 2026 a run made
five and filled 9 GB of the Mac's disk in ten minutes. CI runs without them too.

Boot the simulator and wait for it before the first run, with its id from
`xcrun simctl list devices`: `xcrun simctl boot <id>` then
`xcrun simctl bootstatus <id> -b`. Started cold by `xcodebuild`, the test host
once failed to launch ("did not return a process handle") and no test ran.

### Smoothness

A DEBUG build walks the map's camera when launched with `-MapTour <seconds>`: after that long it pans, zooms and
turns the map three times over and logs how many frames came late (`MapTour done: … missed (pan, zoom, turn) …`).
Measure in Paris with bikes, where about 900 markers are on the map: build Release with
`SWIFT_ACTIVE_COMPILATION_CONDITIONS=DEBUG CODE_SIGNING_ALLOWED=NO`, then launch it under the Time Profiler, which
also tells where the time went:

```sh
xcrun xctrace record --device <id> --template 'Time Profiler' --time-limit 60s --output tour.trace \
  --launch -- "$(xcrun simctl get_app_container <id> com.plhery.scootradar app)" \
  -ScreenshotCamera 48.8590,2.3470,1200,0,0 -vehicles both -MapTour 12
xcrun simctl spawn <id> log show --last 2m --predicate 'eventMessage CONTAINS "MapTour"'
```

Launched by device automation instead, the simulator's accessibility runs in the app and stops it for about a second
some 23 s after launch, which a phone without VoiceOver never does. The automation also leaves it switched on across
restarts, and a full test run then fails the parking bay's and the station's VoiceOver hints ("Shows more info"): before
testing, switch it off with `xcrun simctl spawn <id> defaults write com.apple.Accessibility <key> -bool false` for
`AccessibilityEnabled`, `ApplicationAccessibilityEnabled` and `AutomationEnabled`, and shut the simulator down.

On 2 December 2026 the walk (about 850 markers, 2,600 frames) missed 294 and 382 frames, 203 and 281 of them in the
zooms, with frames up to 125 ms, before a marker's spread was drawn inside it rather than by its centerOffset (MapKit
placed every marker in depth again on each change of one); and 29 and 42 after, 3 and 7 in the zooms, the longest
frame 55 to 68 ms.

Look at the map at rest too: launched without `-MapTour`, the main thread should be idle once the markers are in. On
3 December 2026 it was not while the dock said Live: the live dot's ring pulsed by a SwiftUI animation that never
ends, so SwiftUI drew the dock again at each frame of the screen, its shadow with it, 66 ms of the main thread in each
second with the map still. Core Animation plays the ring now (LivePulseView) and the main thread does nothing at rest.
A SwiftUI `repeatForever` anywhere on the map screen does the same: give it to Core Animation.
