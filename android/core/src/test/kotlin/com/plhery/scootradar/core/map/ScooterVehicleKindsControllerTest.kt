package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.ScooterAPIError
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.RentalCurfew
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterCountContext
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockHint
import com.plhery.scootradar.core.model.ScooterDockLine
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterSearchBarState
import com.plhery.scootradar.core.model.ScooterSeasonalPause
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import com.plhery.scootradar.core.model.addingTimeInterval
import java.time.Instant
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// Bikes beside scooters, in beta (docs/bikes-beta.md): the choice of Scooters, Bikes or Both, what it asks the server
// for, what it shows, and the words and notices that follow it.
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterVehicleKindsControllerTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val zurich = MapRegion(GeoPoint(47.3769, 8.5417), latitudeDelta = 0.01, longitudeDelta = 0.01)

    @Before
    fun showEnglish() {
        ScooterLanguage.launchLocale = { Locale.US }
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun showTheLaunchLanguage() {
        ScooterLanguage.current = ScooterLanguage.atLaunch
        ScooterLanguage.launchLocale = launchLocale
    }

    @Test
    fun theChoiceIsKeptAndAskedForOnlyWhenItIsNotScooters() = runTest {
        val defaults = InMemoryScooterDefaults()
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter(id = "s", provider = "lime"))))
        val model = makeController(api, defaults = defaults)
        assertEquals(Scooters, model.vehicleKinds.value)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        // Scooters is asked for as every build before bikes asks: with no vehicles at all.
        assertEquals(Scooters, api.lastKinds)
        assertNull(Scooters.query)

        model.setVehicleKinds(Bikes)
        assertEquals("bike", defaults.string(forKey = "vehicles"))
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(Bikes, api.lastKinds)

        // The same choice again asks for nothing.
        model.setVehicleKinds(Bikes)
        settle()
        assertEquals(2, api.calls)

        model.setVehicleKinds(Both)
        assertEquals("scooter,bike", defaults.string(forKey = "vehicles"))
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(Both, api.lastKinds)

        // The next start reads it back.
        assertEquals(Both, makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults).vehicleKinds.value)

        // Scooters is no choice to keep: the key goes, as no build before bikes wrote it.
        model.setVehicleKinds(Scooters)
        assertNull(defaults.string(forKey = "vehicles"))
        assertTrue(waitUntil { api.calls == 4 && !model.isLoading.value })
        assertEquals(Scooters, api.lastKinds)

        // A kind a later build may keep reads as Scooters here.
        defaults.set("tram", forKey = "vehicles")
        assertEquals(Scooters, makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults).vehicleKinds.value)
    }

    /** The range judges scooters alone: with Bikes alone it is not sent, and it is kept for when they come back. */
    @Test
    fun bikesAloneAskForNoMinimumRange() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api)
        model.updateViewport(zurich, zoom = 12)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })

        // 3 mi, as the US writes lengths.
        model.setMinimumRange(4_828)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(4_828, api.lastMinimumRange)

        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(Bikes, api.lastKinds)
        assertEquals(0, api.lastMinimumRange)
        assertEquals(4_828, model.minimumRange.value)

        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.calls == 4 && !model.isLoading.value })
        assertEquals(Both, api.lastKinds)
        assertEquals(4_828, api.lastMinimumRange)
    }

    /** The map shows the kinds chosen, whatever the answer holds; every bike passes the range, flat or pedalled. */
    @Test
    fun theKindsFilterTheMapAndEveryBikePassesTheRange() = runTest {
        val short = scooter(id = "short", provider = "lime", battery = null, rangeMeters = 2_000)
        val long = scooter(id = "long", provider = "lime", battery = null, rangeMeters = 20_000)
        val flat = bike(id = "flat", battery = 3)
        val pedal = bike(id = "pedal", type = "bike", battery = null)
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(short, long, flat, pedal)))
        val model = makeController(api)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })

        assertEquals(setOf("short", "long"), shown(model))
        assertEquals("Show 2 scooters", model.showResultsTitle)

        // At once, before the answer for bikes comes.
        model.setVehicleKinds(Bikes)
        assertEquals(setOf("flat", "pedal"), shown(model))
        assertEquals("Show 2 bikes", model.showResultsTitle)

        // Changed again before its request leaves, as a move does: one request, for both.
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(Both, api.lastKinds)
        assertEquals(setOf("short", "long", "flat", "pedal"), shown(model))
        assertEquals("Show 4 vehicles", model.showResultsTitle)

        model.setMinimumRange(4_828)
        assertEquals(setOf("long", "flat", "pedal"), shown(model))
        assertEquals("Show 3 vehicles", model.showResultsTitle)

        model.setVehicleKinds(Bikes)
        assertEquals(setOf("flat", "pedal"), shown(model))
        assertEquals("Show 2 bikes", model.showResultsTitle)
    }

    @Test
    fun aChoiceOtherThanScootersIsAnActiveFilterThatResetPutsBack() = runTest {
        val defaults = InMemoryScooterDefaults()
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter(id = "s", provider = "lime"), bike(id = "b"))))
        val model = makeController(api, defaults = defaults)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        assertFalse(model.hasActiveFilters)

        model.setVehicleKinds(Bikes)
        assertTrue(model.hasActiveFilters)
        model.resetFilters()
        assertEquals(Scooters, model.vehicleKinds.value)
        assertNull(defaults.string(forKey = "vehicles"))
        assertFalse(model.hasActiveFilters)
        assertEquals(setOf("s"), shown(model))

        model.setVehicleKinds(Both)
        model.setMinimumRange(4_828)
        assertTrue(model.hasActiveFilters)
        model.resetFilters()
        assertEquals(Scooters, model.vehicleKinds.value)
        assertEquals(0, model.minimumRange.value)
        assertFalse(model.hasActiveFilters)
        assertTrue(waitUntil { !model.isLoading.value && api.lastKinds == Scooters })
    }

    // The dock's "Show all" shows the bikes the filters hide: it went back to scooters, so that they stayed hidden, and
    // turned the parking spots back on.
    @Test
    fun showAllKeepsTheVehiclesChosenAndTheParkingSpots() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(bike(id = "b1"), bike(id = "b2"))))
        val model = makeController(api)
        model.setVehicleKinds(Bikes)
        model.chooseShowsParking(false)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        model.toggle(ScooterProvider.Lime)
        assertEquals(emptySet<String>(), shown(model))

        model.resetFilters(keepsVehicles = true)
        assertEquals(Bikes, model.vehicleKinds.value)
        assertFalse(model.showsParking.value)
        assertEquals(setOf("b1", "b2"), shown(model))
    }

    // Scooters chosen in a town of bikes alone, as Paris: the dock offers its bikes rather than the closest cities, as
    // the website's, and Show bikes shows them (docs/bikes-catalog-plan.md).
    @Test
    fun aTownOfBikesAloneOffersItsBikesWithScootersChosen() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api)
        model.updateViewport(MapRegion(GeoPoint(48.8566, 2.3522), latitudeDelta = 0.02, longitudeDelta = 0.02), zoom = 14)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })

        assertEquals(Scooters, model.vehicleKinds.value)
        assertTrue(model.availableProviders.isEmpty())
        assertTrue(model.bikesHere)
        assertEquals(ScooterDockContent.BikesHere, model.dock)
        assertEquals(
            ScooterDockLine(mark = ScooterDockLine.Mark.Symbol("bicycle"), title = "No scooters here, but bikes"),
            model.dockLine(at = Instant.now()),
        )

        model.chooseVehicleKinds(Bikes)
        assertEquals(Bikes, model.vehicleKinds.value)
        assertFalse(model.bikesHere)
        assertEquals(listOf(Dott, Voi), model.availableProviders)
        assertFalse(model.dock == ScooterDockContent.BikesHere || model.dock is ScooterDockContent.OutsideCoverage)

        // Where nothing is shared, the closest cities still.
        model.chooseVehicleKinds(Scooters)
        model.updateViewport(MapRegion(GeoPoint(46.7741, 8.1558), latitudeDelta = 0.02, longitudeDelta = 0.02), zoom = 14)
        assertFalse(model.bikesHere)
    }

    /**
     * "12 bikes on this map", "Finding vehicles…": the dock's words in each mode, Scooters keeping its own, and the count's
     * symbol, a bicycle for bikes alone as on iOS.
     */
    @Test
    fun theDocksWordsFollowTheKinds() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(vehicles = listOf(scooter(id = "s1", provider = "lime"), scooter(id = "s2", provider = "lime"), bike(id = "b"))),
        )
        val model = makeController(api)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        val now = Instant.now()

        fun summary() = (model.dock as ScooterDockContent.Summary).summary
        assertEquals(ScooterCountContext.OnThisMap, summary().countContext)
        assertEquals("scooters on this map", summary().countLabel)
        assertEquals("2 scooters", model.dockLine(at = now).title)
        assertEquals(ScooterDockLine.Mark.Symbol("scooter"), model.dockLine(at = now).mark)
        assertEquals("Finding scooters…", model.findingTitle)
        assertEquals("No scooter data here yet", model.noDataTitle)
        assertEquals("Waiting for scooter data", model.waitingTitle)

        model.setVehicleKinds(Bikes)
        assertEquals(Bikes, summary().kinds)
        assertEquals("bike on this map", summary().countLabel)
        assertEquals("1 bike", model.dockLine(at = now).title)
        assertEquals(ScooterDockLine.Mark.Symbol("bicycle"), model.dockLine(at = now).mark)
        assertEquals("Finding bikes…", model.findingTitle)
        assertEquals("No bike data here yet", model.noDataTitle)
        assertEquals("Waiting for bike data", model.waitingTitle)

        model.setVehicleKinds(Both)
        assertEquals("vehicles on this map", summary().countLabel)
        assertEquals("3 vehicles", model.dockLine(at = now).title)
        assertEquals(ScooterDockLine.Mark.Symbol("scooter"), model.dockLine(at = now).mark)
        assertEquals("Finding vehicles…", model.findingTitle)
        assertEquals("No vehicle data here yet", model.noDataTitle)
        assertEquals("Waiting for vehicle data", model.waitingTitle)
    }

    /**
     * Bikes whose answer is still refreshing, as a Lime group's first sweep for its e-bikes, are still being found: "No bikes
     * here" waits for an answer that is not refreshing. Scooters keep their words.
     */
    @Test
    fun anEmptyViewOfBikesIsStillFindingWhileItsAnswerIsRefreshing() = runTest {
        val refreshing = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList(), refreshing = true, followUpMs = 60_000)
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = refreshing))
        val model = makeController(api)
        model.updateViewport(zurich, zoom = 16)
        assertTrue(waitUntil { api.calls >= 1 && !model.isLoading.value })
        assertEquals(ScooterDockHint.EmptyArea, (model.dock as ScooterDockContent.Summary).summary.hint)

        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { api.lastKinds == Bikes && !model.isLoading.value })
        assertTrue("Expected Finding bikes…, not ${model.dock}", model.dock is ScooterDockContent.Finding)
        assertEquals("Finding bikes…", model.findingTitle)

        // Its sweep over, none: no bikes here.
        api.setResponse(ScooterResponse(vehicles = emptyList(), meta = ScooterResponseMetadata(partial = false, stale = false, failedSources = emptyList())))
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.lastKinds == Both && !model.isLoading.value })
        assertEquals(ScooterDockHint.EmptyArea, (model.dock as ScooterDockContent.Summary).summary.hint)
    }

    @Test
    fun theSearchBarSaysWhatIsShownNearThePlace() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val place = MapDestination(title = "Bahnhofstrasse", point = zurich.center, isCovered = true)
        fun bar(kinds: ScooterVehicleKinds) = ScooterSearchBarState.Place(place, kinds = kinds)

        assertEquals("Scooters near this place", bar(Scooters).subtitle)
        assertEquals("Showing scooters near Bahnhofstrasse", bar(Scooters).accessibilityLabel)
        assertEquals("Bikes near this place", bar(Bikes).subtitle)
        assertEquals("Showing bikes near Bahnhofstrasse", bar(Bikes).accessibilityLabel)
        assertEquals("Vehicles near this place", bar(Both).subtitle)
        assertEquals("Showing vehicles near Bahnhofstrasse", bar(Both).accessibilityLabel)

        // A town of bikes alone: the dock says there are no scooters there, and the bar promises none.
        val paris = MapDestination(title = "Châtelet", point = GeoPoint(latitude = 48.8584, longitude = 2.3470))
        assertTrue(paris.isCovered)
        val scooters = ScooterSearchBarState.Place(paris, kinds = Scooters)
        assertEquals("Tap to search a city or address", scooters.subtitle)
        assertEquals("Châtelet", scooters.accessibilityLabel)
        assertEquals("Bikes near this place", ScooterSearchBarState.Place(paris, kinds = Bikes).subtitle)
        assertEquals("Vehicles near this place", ScooterSearchBarState.Place(paris, kinds = Both).subtitle)

        model.setVehicleKinds(Both)
        model.setSearchedDestination(place)
        assertEquals(bar(Both), model.searchBarState)
    }

    /** With Bikes just chosen, the groups of Zürich's scooters read as 850 bikes until the bikes came, for good offline. */
    @Test
    fun theGroupsOfAnAnswerForScootersAreNoBikes() = runTest {
        fun groups(vararg groups: ScooterCluster) = ScooterResponse(
            vehicles = emptyList(),
            clusters = groups.toList(),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 13),
        )
        // A group counts its bikes apart only where it holds some (src/lib/clustering.ts).
        val scooters = ScooterCluster(
            id = "scooters", latitude = 47.3769, longitude = 8.5417, count = 850, providers = mapOf("dott" to 500, "voi" to 350),
        )
        val bikes = ScooterCluster(
            id = "bikes", latitude = 47.3770, longitude = 8.5418, count = 40, providers = mapOf("publibike" to 40),
            bikeProviders = mapOf("publibike" to 40),
        )
        val api = StubScooterAPI(groups(scooters))
        val model = makeController(api)
        model.updateViewport(zurich, zoom = 13)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        assertEquals(850, model.visibleCount)

        // Bikes, with no connection: none is known, at once and once the request has failed.
        api.setFailure(ScooterAPIError.Offline())
        model.setVehicleKinds(Bikes)
        assertEquals(0, model.visibleCount)
        assertTrue(model.mapClusters.value.isEmpty())
        assertTrue(model.dock is ScooterDockContent.Finding)
        assertTrue(waitUntil { model.loadIssue.value != null })
        assertEquals(0, model.visibleCount)
        assertTrue(model.mapClusters.value.isEmpty())

        // Back to Scooters, the answer on the map is theirs.
        model.setVehicleKinds(Scooters)
        assertEquals(850, model.visibleCount)

        // With both, then Bikes: the scooters' group is not one of bikes.
        api.setFailure(null)
        api.setResponse(groups(scooters, bikes))
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.lastKinds == Both && !model.isLoading.value && model.visibleCount == 890 })
        api.setFailure(ScooterAPIError.Offline())
        model.setVehicleKinds(Bikes)
        assertEquals(0, model.visibleCount)
        assertTrue(model.mapClusters.value.isEmpty())
    }

    /** With both kinds, a shared bike in view took the scooters' season line away. */
    @Test
    fun aBikeInViewDoesNotTakeTheScootersSeasonAway() = runTest {
        val winter = TestClock()
        winter.now = date("2027-03-20T12:00:00Z")
        val skien = GeoPoint(59.2075, 9.6107)
        val here = bike(id = "bike", provider = "nextbike", type = "bike", battery = null)
            .copy(latitude = skien.latitude, longitude = skien.longitude)
        val api = StubScooterAPI(answer(listOf(here), winter.now))
        val model = makeController(api, clock = winter)
        model.setVehicleKinds(Both)
        model.updateViewport(MapRegion(skien, latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(1, model.visibleCount)
        val season = ScooterSeasonalPause.Active(city = "Skien", back = ScooterSeasonalPause.Return.Clear(from = "12-15"))
        assertEquals(listOf(ScooterDockNotice.Season(season)), model.dockNotices)

        // A scooter in view: the streets are clear again.
        val ryde = scooter(id = "ryde", provider = "ryde", latitude = skien.latitude, longitude = skien.longitude)
        api.setResponse(answer(listOf(here, ryde), winter.now))
        model.refresh()
        assertTrue(waitUntil { api.calls == 2 && model.visibleCount == 2 && !model.isLoading.value })
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
    }

    /** The season of a town's bike shares, for a rider looking for bikes: the dock said "No bikes here right now". */
    @Test
    fun theSeasonOfTheBikesIsToldWithBikesChosenWhileNoneIsInView() = runTest {
        val winter = TestClock()
        winter.now = date("2027-01-20T12:00:00Z")
        suspend fun notices(at: GeoPoint, kinds: ScooterVehicleKinds, vehicles: List<Scooter> = emptyList()): List<ScooterDockNotice> {
            val api = StubScooterAPI(answer(vehicles, winter.now))
            val model = makeController(api, clock = winter)
            model.setVehicleKinds(kinds)
            model.updateViewport(MapRegion(at, latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
            assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
            return model.dockNotices
        }
        fun season(city: String, month: Int) = listOf(
            ScooterDockNotice.Season(
                ScooterSeasonalPause.Active(city = city, back = ScooterSeasonalPause.Return.Month(month), bikes = true),
            ),
        )
        // Berlin's scooters run all winter: with them chosen too, nothing is said of its bikes.
        val berlin = GeoPoint(52.52, 13.405)
        assertEquals(season("Berlin", 4), notices(berlin, Bikes))
        assertEquals(emptyList<ScooterDockNotice>(), notices(berlin, Both))
        assertEquals(emptyList<ScooterDockNotice>(), notices(berlin, ScooterVehicleKinds.Scooters))
        // Any bike in view ends it.
        val here = bike(id = "bike", provider = "nextbike", type = "bike", battery = null)
            .copy(latitude = berlin.latitude, longitude = berlin.longitude)
        assertEquals(emptyList<ScooterDockNotice>(), notices(berlin, Bikes, listOf(here)))
        // Kladno has bikes alone: with Both too.
        assertEquals(season("Kladno", 3), notices(GeoPoint(50.1416, 14.0987), Both))
    }

    /**
     * Night bans are scooter rules: nothing of them with Bikes alone, all of them with Both. A season is that of the
     * vehicles chosen, the scooters' first.
     */
    @Test
    fun bikesAloneHearNothingOfNightBansAndTheBikesSeason() = runTest {
        val clock = TestClock()
        // 23:30 in Oslo, during its night ban.
        clock.now = date("2026-10-12T21:30:00Z")
        val oslo = GeoPoint(59.9139, 10.7522)
        val api = StubScooterAPI(answer(listOf(scooter(id = "voi", provider = "voi", latitude = oslo.latitude, longitude = oslo.longitude)), clock.now))
        val model = makeController(api, clock = clock)
        model.updateViewport(MapRegion(oslo, latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        val curfew = ScooterDockNotice.Curfew(
            requireNotNull(RentalCurfew.active(at = model.viewport.value.center, on = clock.now, among = TestCatalog.catalog.curfews)),
        )
        assertTrue(curfew in model.dockNotices)

        model.setVehicleKinds(Bikes)
        assertFalse(model.dockNotices.any { it is ScooterDockNotice.Curfew })
        model.setVehicleKinds(Both)
        assertTrue(curfew in model.dockNotices)

        // Skien in March, still in its winter pause, with nothing in view.
        val winter = TestClock()
        winter.now = date("2027-03-20T12:00:00Z")
        val skienAPI = StubScooterAPI(answer(emptyList(), winter.now))
        val skien = makeController(skienAPI, clock = winter)
        skien.updateViewport(MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { skienAPI.calls == 1 && skien.lastUpdated.value != null && !skien.isLoading.value })
        val season = ScooterSeasonalPause.Active(city = "Skien", back = ScooterSeasonalPause.Return.Clear(from = "12-15"))
        assertEquals(listOf(ScooterDockNotice.Season(season)), skien.dockNotices)

        skien.setVehicleKinds(Bikes)
        assertEquals(listOf(ScooterDockNotice.Season(season.copy(bikes = true))), skien.dockNotices)
        skien.setVehicleKinds(Both)
        assertEquals(listOf(ScooterDockNotice.Season(season)), skien.dockNotices)
    }

    private fun shown(model: ScooterMapController): Set<String> = model.mapScooters.value.mapNotNull { it.vehicleID }.toSet()

    private fun bike(id: String, provider: String = "lime", type: String = "ebike", battery: Int? = 60): Scooter =
        scooter(id = id, provider = provider, battery = battery).copy(vehicleType = type)

    private fun answer(vehicles: List<Scooter>, at: Instant) = ScooterResponse(
        vehicles = vehicles,
        meta = ScooterResponseMetadata(
            partial = false, failedSources = emptyList(), generatedAt = iso(at),
            refreshAfterSeconds = 60, expiresAt = iso(at.addingTimeInterval(300.0)),
        ),
    )

    private fun iso(date: Instant): String = DateTimeFormatter.ISO_INSTANT.format(date.truncatedTo(ChronoUnit.SECONDS))

    private fun date(text: String): Instant = OffsetDateTime.parse(text).toInstant()
}
