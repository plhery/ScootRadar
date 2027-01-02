# ScootRadar — Android app

How to build, install and publish the app is in the [repository's README](../README.md#android-app). This page
holds what concerns its code alone.

## Links to the map

A link to the map on scootradar.com opens in the app (App Links: the manifest takes `/map`, and `/` for the links
from before the landing page), and `ScooterMapLink` reads what the web map reads from it (`src/lib/clientParams.ts`):

- `origin`, the place the map opens on: a city's centre opens like the city chosen in the search;
- `minRange`, the range filter, in whole metres;
- `zones=0` or `zones=1`, the operators' zones (Settings);
- `vehicles=scooter`, `bike` or `scooter,bike` (`%2C` too, either order), the Filters' Vehicles;
- `parking=0` or `parking=1`, the Filters' Parking spots.

Each setting a link sets is shown for its visit alone, as on the website: the rider's own stays saved on the device
and comes back at the next launch, or with the next link that doesn't set it. A choice of the rider's during the
visit, in the Filters or in Settings, ends the link's and is saved, and so is Reset's. A value the web doesn't read,
as `zones=off` or `vehicles=tram`, changes nothing. The appearance and map style of a link are the website's own and
are left out, and so is the old links' `minBattery`.

## Live catalog

The brands and towns the build has come from the website's data (`scripts/generate-provider-catalog.mjs`, run by
`:core`'s build): `ScooterProvider` is a class, with a `val` for each brand of the build. From 1.5.12 the app also
reads the website's live catalog, `public/catalog/v1.json` (docs/live-catalog.md), so that a brand or town added since
shows without an update. `core`'s `LiveCatalog` installs the copy saved on the device at the first read of the
catalog, once per process, if it passes the checks: its brands follow the build's in `ScooterProvider.entries`, and
its feed IDs, areas, towns and countries take the build's place. `LiveCatalogUpdater` asks for the file again in the
background as the map opens or comes back, with the copy's ETag, at most once every 6 hours once the website has
answered and at once after an update, and saves a new copy in `filesDir/LiveCatalog` for the next launch. A brand the
map meets that the app doesn't know is asked for at once and added to the catalog in use, alone (`learn`). A failure
leaves the build's catalog, or the copy, as it was. The JVM tests run `TestScooterApplication`, which asks nothing.

## Releases

Before a release, add the providers put on the map since the last one (`git log -p -- data/providers.json`) at the end
of `PROVIDERS_SINCE_5_DECEMBER_2026` in
`core/src/main/kotlin/com/plhery/scootradar/core/map/BikeProviderChoice.kt`, one group a day, in order. The app reads a
choice of one provider's bikes kept by 1.5.20 or earlier by it, and a day left out makes it take the newer providers for
chosen ones. No longer needed once hardly anyone updates from those versions.

## Rating

The build for Google Play asks for a rating as the iPhone's does (ios/README.md, "Rating"): with Google Play's card
(`app/StoreReview`, X-AD27), and only at a calm moment on the map (`core`'s `ScooterMapReview`), never from a button.
Play decides whether its card appears, only so often and only in a copy it installed, and may show nothing. Settings ›
About's first row, **Rate ScootRadar**, is the way to rate at any time: it opens ScootRadar's page in the Play Store
app, or on a phone without it the same page on the web (`app/PlayListing`), and asks nothing of Play's card. Its tap is
counted as `review_link_open`, as the iPhone's. The page is that of Google Play's package, `com.plhery.scootradar`,
not the running copy's.

The fdroid build has neither (`STORE_RATES` in each flavor's `StoreReview`): F-Droid's catalog takes no library that
isn't free software, as Play's review library isn't, and Google Play's page rates Google Play's copies, which another
key signs. Its Settings › About begins with **Send feedback**. The screenshot tests show the play build's About, which
the fdroid build's tests compare with too.

## Smoothness

The debug build and the benchmark build, which no store ships, walk the map when launched with the extra
`MapTour <seconds>`: after that long, a finger drawn across 70% of the map pans it, two fingers spread 2.5 times
apart bring it closer and two turned by 70° turn it, each and back, three times over, 1.6 s each way, as the
iPhone's tour does (ios/README.md, "Smoothness"). The touches go to MapLibre's own gestures, so the app takes them
as a hand's, and is at rest only once each has ended; moving the camera from code would put it at rest at every
frame. The tour logs, under the tag `MapTour`:

- `MapTour done`: the main thread's frames, those that came late and how many it missed, by kind of move, and the
  longest; then the frames MapLibre drew in the same time on its own GL thread (TextureView mode), with the mean and
  longest time it took to draw one;
- `MapTour main thread busy`: the main thread's own CPU time in each kind of move, which does not depend on the GPU;
- `MapTour writes in …`: what the markers wrote to MapLibre in each kind of move, by source, the pictures they
  added, and the feature states they set.

Measure the benchmark build, minified and with the Baseline Profile as Play installs it, in Paris with bikes:

```sh
./gradlew :app:assemblePlayBenchmarkRelease   # in android/
adb install -r app/build/outputs/apk/play/benchmarkRelease/app-play-benchmarkRelease.apk
adb logcat -G 16M && adb logcat -c
adb shell am start -n com.plhery.scootradar/.MainActivity -e ScreenshotCamera 48.8590,2.3470,1200,0,0 \
  -e vehicles scooter,bike -e MapTour 60
adb logcat -s MapTour:I
```

Wait a minute before the tour, so the first data is in, and keep TalkBack and other accessibility services off. An
emulator's log is small and system services fill it within a minute: give it room (`logcat -G`) or follow it as the
tour runs. `simpleperf record --app com.plhery.scootradar -e cpu-clock -g` over the tour tells where the time goes
(the NDK's `stackcollapse.py --proguard-mapping-file` reads the benchmark build's names back).

An emulator draws with SwiftShader, on the Mac's processor, and each GL call that waits for an answer crosses to the
host and back. On 2 December 2026, on the ScootRadar_Resizable emulator (Android 17, 1080 × 2400, 60 Hz) with the
Mac under a load of 10 to 25, MapLibre's GL thread spent 45 s of a 50 s tour on the processor, 25 s of them in
`glUnmapBuffer`, 8 to 9 s in `glGenVertexArrays` and 3 to 4 s waiting on fences; it drew 190 to 380 frames, 120 to
260 ms each, and the main thread, which waits on that frame to draw the screen's (TextureView's fence), missed 250
to 1,100 of about 2,400. The markers' layers took about 60% of each GL frame: without them MapLibre drew one in
78 ms rather than 199. The main thread itself was busy 1.9 to 2.8 s of the tour. Its frames are not a phone's, then,
and they vary more from run to run than any change to the app's code moves them: compare builds by their CPU profile,
or alternate them, run for run, and on a phone where one is at hand.
