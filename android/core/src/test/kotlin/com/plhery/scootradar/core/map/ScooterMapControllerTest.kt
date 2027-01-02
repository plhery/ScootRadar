package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.api.AddressSearchResult
import com.plhery.scootradar.core.api.ScooterAPIError
import com.plhery.scootradar.core.api.ScooterAPIJson
import com.plhery.scootradar.core.api.ScooterLoadFailure
import com.plhery.scootradar.core.api.ScooterMaintenance
import com.plhery.scootradar.core.api.WalkingDirectionsClient
import com.plhery.scootradar.core.api.WalkingDirectionsError
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bird
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Hopp
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Pony
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Publibike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Whoosh
import com.plhery.scootradar.core.model.AppleMapStyle
import com.plhery.scootradar.core.model.CatalogData
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.MapDestination
import com.plhery.scootradar.core.model.MapFocusRequest
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.PartsFlow
import com.plhery.scootradar.core.model.ProviderRidePass
import com.plhery.scootradar.core.model.RecentPlaceStore
import com.plhery.scootradar.core.model.RentalCurfew
import com.plhery.scootradar.core.model.RideEstimateDuration
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterAppearance
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterChromeLayout
import com.plhery.scootradar.core.model.ScooterCity
import com.plhery.scootradar.core.model.ScooterCityCatalog
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterClusteringPolicy
import com.plhery.scootradar.core.model.ScooterCountContext
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockHint
import com.plhery.scootradar.core.model.ScooterDockLine
import com.plhery.scootradar.core.model.ScooterDockNotice
import com.plhery.scootradar.core.model.ScooterDockStatus
import com.plhery.scootradar.core.model.ScooterDockSummary
import com.plhery.scootradar.core.model.ScooterFadedCount
import com.plhery.scootradar.core.model.ScooterFilterSummary
import com.plhery.scootradar.core.model.ScooterFiltering
import com.plhery.scootradar.core.model.ScooterFold
import com.plhery.scootradar.core.model.ScooterKeyCommand
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLanguageChoice
import com.plhery.scootradar.core.model.ScooterLastSeenProvider
import com.plhery.scootradar.core.model.ScooterLastSeenStatus
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.ScooterLoadIssue
import com.plhery.scootradar.core.model.ScooterLocationIssue
import com.plhery.scootradar.core.model.ScooterMapCameraPolicy
import com.plhery.scootradar.core.model.ScooterMapCameraPolicy.FoldSide
import com.plhery.scootradar.core.model.ScooterMapLink
import com.plhery.scootradar.core.model.ScooterMenuBar
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterProviderHealth
import com.plhery.scootradar.core.model.ScooterRangeFilter
import com.plhery.scootradar.core.model.ScooterRefreshPolicy
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterReviewPrompt
import com.plhery.scootradar.core.model.ScooterRidePricing
import com.plhery.scootradar.core.model.ScooterSearchBarState
import com.plhery.scootradar.core.model.ScooterSeasonalPause
import com.plhery.scootradar.core.model.ScooterUnits
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.core.model.ScreenSize
import com.plhery.scootradar.core.model.UserInterfaceStyle
import com.plhery.scootradar.core.model.addingTimeInterval
import com.plhery.scootradar.core.model.city
import com.plhery.scootradar.core.model.formatted
import com.plhery.scootradar.core.model.isolated
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.core.search.KeyboardOverlap
import java.time.Instant
import java.time.OffsetDateTime
import java.time.format.DateTimeFormatter
import java.time.temporal.ChronoUnit
import java.util.Locale
import java.util.TimeZone
import kotlin.math.ceil
import kotlin.math.roundToInt
import kotlin.time.Duration.Companion.milliseconds
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.advanceTimeBy
import kotlinx.coroutines.test.currentTime
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.builtins.ListSerializer
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Test

// ios/ScootRadarTests/ScooterMapModelTests.swift.
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterMapControllerTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val atLaunch = ScooterLanguage.atLaunch

    @Before
    fun pinTheLocale() {
        ScooterLanguage.launchLocale = { Locale.US }
    }

    @After
    fun showTheLaunchLanguage() {
        ScooterLanguage.atLaunch = atLaunch
        ScooterLanguage.current = atLaunch
        ScooterLanguage.launchLocale = launchLocale
        ScooterUnits.current = ScooterUnits.Automatic
    }

    @Test
    fun parkingFollowsZoomAndProviderFiltersWithoutChangingScooterCounts() = runTest {
        val location = ScooterParking(
            id = "dott:bay", provider = "dott", name = "Place test",
            latitude = 45.75, longitude = 4.85, mandatory = true,
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), parking = listOf(location)))
        val model = makeController(api)
        val region = MapRegion(location.coordinate, latitudeDelta = 0.01, longitudeDelta = 0.01)
        model.updateViewport(region, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(listOf(location), model.mapParking)
        assertEquals(0, model.visibleCount)
        model.setMinimumRange(30_000)
        assertEquals(listOf(location), model.mapParking)
        model.toggle(Dott)
        assertTrue(model.mapParking.isEmpty())
        model.toggle(Dott)
        model.updateViewport(region, zoom = 15)
        assertTrue(model.mapParking.isEmpty())
    }

    @Test
    fun germanAndItalianProviderCoveragePreservesSelection() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val selected = model.enabledProviders.value
        model.setViewport(GeoBounds(south = 52.49, west = 13.37, north = 52.55, east = 13.44))
        assertEquals(listOf(Bolt, Dott, Lime, Voi), model.availableProviders)
        model.setViewport(GeoBounds(south = 41.88, west = 12.46, north = 41.93, east = 12.53))
        assertEquals(listOf(Bird, Dott, Lime), model.availableProviders)
        assertEquals(selected, model.enabledProviders.value)
        model.setViewport(GeoBounds(south = 48.19, west = 9.16, north = 48.21, east = 9.19))
        assertFalse(Lime in model.availableProviders)
    }

    @Test
    fun limeCoverageReachesTheCompleteMarketsIncludingBrisbanesOuterServiceAreas() = runTest {
        // Every one of Lime's areas in the generated catalog, Brisbane's outer ones beyond its centre among them: data/
        // adds and moves them, so the test reads where they are rather than naming places (LOG-370).
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), catalog = ScooterCatalog.Generated)
        val areas = CatalogData.value.regionalSystems.filter { it.first == Lime }.map { it.second }
        assumeTrue("The catalog has no Lime area outside Switzerland", areas.isNotEmpty())
        for (area in areas) {
            val (lat, lng) = area.center.let { it.latitude to it.longitude }
            model.setViewport(GeoBounds(south = lat - 0.0002, west = lng - 0.0002, north = lat + 0.0002, east = lng + 0.0002))
            assertTrue("Lime coverage at $lat, $lng", Lime in model.availableProviders)
        }
    }

    @Test
    fun frenchViewportHidesSwissProvidersWithoutChangingSavedSelection() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val selected = model.enabledProviders.value
        model.setViewport(GeoBounds(south = 45.72, west = 4.79, north = 45.80, east = 4.90))
        assertEquals(listOf(Dott), model.availableProviders)
        assertFalse(model.dockChips.any { it.provider == Publibike })
        assertEquals(selected, model.enabledProviders.value)
        model.setViewport(GeoBounds(south = 47.3, west = 8.4, north = 47.5, east = 8.7))
        assertTrue(Publibike in model.availableProviders)
    }

    /**
     * A provider with scooters in view is listed though the catalog names it nowhere there, at 0 too where the rider's
     * range minimum hides them all, as on the website: Bird's last scooter in Zürich, which it left on 7 December 2026,
     * since the catalog lists each Swiss town's own operators. Here Lime in Lyon, where the test catalog has Dott alone.
     */
    @Test
    fun aProviderWhoseScootersInViewTheRangeMinimumHidesIsListedAtZero() = runTest {
        val lyon = MapRegion(GeoPoint(45.7578, 4.832), latitudeDelta = 0.01, longitudeDelta = 0.01)
        // At 40% of a full battery's 10 km: 4 km.
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "dott", provider = "dott", latitude = 45.7578, longitude = 4.832, battery = null, rangeMeters = 20_000),
                    scooter(id = "lime", provider = "lime", latitude = 45.758, longitude = 4.833, battery = 40),
                ),
            ),
        )
        val model = makeController(api)
        model.updateViewport(lyon, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf(Dott, Lime), model.availableProviders)

        // 3 mi, as the US writes lengths.
        model.setMinimumRange(4_828)
        assertTrue(waitUntil { model.visibleProviderCounts.value == mapOf(Dott to 1) && !model.isLoading.value })
        assertEquals(listOf(Dott, Lime), model.availableProviders)
        assertEquals(listOf(Dott, Lime), model.filterProviders.map { it.provider })
    }

    @Test
    fun providerCountsRemainAvailableWhenAProviderIsHidden() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "city:ch:zurich", latitude = 47.38, longitude = 8.54, count = 100,
                        providers = mapOf("lime" to 80, "bird" to 20), city = "Zürich",
                    ),
                ),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 8, overview = true),
            ),
        )
        val model = makeController(api)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        model.toggle(Bird)
        assertEquals(20, model.count(Bird))
        assertEquals(80, model.visibleCount)
        assertEquals(100, model.allProviderCount)
        assertTrue(ScooterClusteringPolicy.representationsMatch(6, 10))
        assertFalse(ScooterClusteringPolicy.representationsMatch(10, 11))
    }

    @Test
    fun countryTotalsAreNamedInTheLanguageShownAndACodeWithoutANameInCapitals() = runTest {
        fun city(id: String, latitude: Double, longitude: Double, count: Int) = ScooterCluster(
            id = id, latitude = latitude, longitude = longitude, count = count, providers = mapOf("lime" to count), city = id,
        )
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(city("city:de:Berlin", 52.52, 13.405, 40), city("city:c1:Somewhere", 10.0, 10.0, 5)),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 2, overview = true),
            ),
        )
        val model = makeController(api)
        model.updateViewport(MapRegion(GeoPoint(40.0, 10.0), latitudeDelta = 60.0, longitudeDelta = 90.0), zoom = 2, zoomLevel = 2.0)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(listOf("Germany", "C1"), model.mapClusters.value.map { it.city })

        // At once in the language chosen, without asking the server again.
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.Fr))
        assertEquals(listOf("Allemagne", "C1"), model.mapClusters.value.map { it.city })
        assertEquals(1, api.calls)

        // A city's country, as its subtitle: the code as it is where it has no name.
        val bounds = GeoBounds(south = 9.9, west = 9.9, north = 10.1, east = 10.1)
        assertEquals("Suisse", ScooterCity(id = "ch:x", name = "X", countryCode = "CH", center = GeoPoint(10.0, 10.0), bounds = bounds).countryName)
        assertEquals("c1", ScooterCity(id = "c1:x", name = "X", countryCode = "c1", center = GeoPoint(10.0, 10.0), bounds = bounds).countryName)
    }

    @Test
    fun supersededFetchIsCancelled() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()), delaysFirstRequest = true)
        val model = makeController(api)

        model.refresh()
        val firstRequestStarted = waitUntil { api.calls == 1 }
        assertTrue(firstRequestStarted)

        model.refresh()

        val replacementFinished = waitUntil { api.calls == 2 && api.cancellations == 1 }
        assertTrue(replacementFinished)
        val loadingFinished = waitUntil { api.calls == 2 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loadingFinished)
    }

    @Test
    fun partialRefreshAcceptsHealthyResultsAndShowsHealthNotice() = runTest {
        val completeScooters = listOf(
            scooter(id = "lime", provider = "lime"),
            scooter(id = "voi", provider = "voi"),
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = completeScooters))
        val model = makeController(api)

        model.refresh()
        val initialLoadFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(initialLoadFinished)

        api.setResponse(
            ScooterResponse(
                vehicles = listOf(scooter(id = "voi-new", provider = "voi")),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("national")),
            ),
        )
        model.refresh()

        val partialRefreshFinished = waitUntil { api.calls == 2 && model.dockNotices.isNotEmpty() && !model.isLoading.value }
        assertTrue(partialRefreshFinished)
        assertEquals(listOf("voi-new"), model.mapScooters.value.map { it.vehicleID })
        assertNull(model.loadIssue.value)
        assertEquals(listOf(ScooterDockNotice.SomeProvidersDown), model.dockNotices)
    }

    @Test
    fun acceptedDegradedResponseExposesADataHealthMessage() = runTest {
        val response = ScooterResponse(
            vehicles = listOf(scooter(id = "lime", provider = "lime")),
            meta = ScooterResponseMetadata(
                partial = true,
                stale = true,
                failedSources = listOf("national"),
                truncated = true,
                totalVehicles = 5_100,
            ),
        )
        val api = StubScooterAPI(response)
        val model = makeController(api)

        model.refresh()

        val loadingFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loadingFinished)
        assertEquals(
            listOf(ScooterDockNotice.SomeProvidersDown, ScooterDockNotice.Truncated(shown = 1, total = 5_100)),
            model.dockNotices,
        )
        val message = unwrap(model.dockNotices.lastOrNull()?.text)
        assertTrue(message.contains(1.formatted(ScooterLanguage.launchLocale())))
        assertTrue(message.contains(5_100.formatted(ScooterLanguage.launchLocale())))
    }

    @Test
    fun countryScaleResponseRepresentsThousandsWithOneServerClusterAnnotation() = runTest {
        val cluster = ScooterCluster(
            id = "8:134:89",
            latitude = ScooterMapController.switzerlandCenter.latitude,
            longitude = ScooterMapController.switzerlandCenter.longitude,
            count = 9_000,
            providers = mapOf("lime" to 6_000, "bird" to 3_000),
        )
        val response = ScooterResponse(
            vehicles = emptyList(),
            clusters = listOf(cluster),
            providers = mapOf("lime" to 6_000, "bird" to 3_000),
            meta = ScooterResponseMetadata(
                partial = false,
                failedSources = emptyList(),
                totalVehicles = 9_000,
                mode = "clusters",
                zoom = 8,
            ),
        )
        val api = StubScooterAPI(response)
        val model = makeController(api)

        model.refresh()
        val loadingFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loadingFinished)
        assertTrue(model.mapScooters.value.isEmpty())
        assertEquals(1, model.mapClusters.value.size)
        assertEquals(1, model.mapScooters.value.size + model.mapClusters.value.size)
        assertEquals(9_000, model.visibleCount)
        assertEquals(8, api.lastZoom)
        assertEquals(0, api.lastMinimumRange)

        model.toggle(Bird)
        assertEquals(6_000, model.mapClusters.value.firstOrNull()?.count)
        assertEquals(6_000, model.visibleCount)
    }

    @Test
    fun resettingTheFiltersAsksAgainForTheGroupsTheMinimumHid() = runTest {
        val group = ScooterCluster(
            id = "8:134:89",
            latitude = ScooterMapController.switzerlandCenter.latitude,
            longitude = ScooterMapController.switzerlandCenter.longitude,
            count = 100,
            providers = mapOf("lime" to 100),
        )
        // A group seen a while ago, which the map shows faded.
        val faded = group.copy(id = "8:135:89", count = 12)
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(group),
                lastSeenClusters = listOf(faded),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 8),
            ),
        )
        val model = makeController(api)
        model.refresh()
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf(faded), model.lastSeenClusters.value)
        // Providers alone are filtered on the phone: the groups stay, and nothing is asked for.
        model.toggle(Lime)
        model.resetFilters()
        settle()
        assertEquals(1, api.calls)
        assertEquals(listOf(group), model.clusters.value)

        // 3 mi, as the US writes lengths.
        model.setMinimumRange(4_828)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(4_828, api.lastMinimumRange)

        // The server left out the groups' short ranges: they are asked for again with all, 180 ms later, as after a
        // move, and the groups of 3 mi, the faded ones too, stay until they come.
        model.resetFilters()
        assertEquals(listOf(group), model.clusters.value)
        assertEquals(listOf(faded), model.lastSeenClusters.value)
        advanceTimeBy(179)
        assertEquals(2, api.calls)
        advanceTimeBy(1)
        runCurrent()
        assertEquals(3, api.calls)
        assertTrue(waitUntil { !model.isLoading.value })
        assertEquals(0, api.lastMinimumRange)
        assertEquals(listOf(group), model.clusters.value)
        assertEquals(listOf(faded), model.lastSeenClusters.value)
    }

    /** A scooter that reports only its 40%, of a full battery's 10 km: 4 km. */
    @Test
    fun rangeFilterSnapsToAWholeStepPersistsItAndClearsHiddenSelection() = runTest {
        val scooter = Scooter(
            provider = "lime",
            latitude = 47.3769,
            longitude = 8.5417,
            battery = 40,
            rangeMeters = null,
            vehicleID = "selected",
            deepLink = null,
            rentalURIs = null,
            distanceMeters = 0.0,
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter)))
        val defaults = InMemoryScooterDefaults()
        val model = makeController(api, defaults = defaults)
        model.refresh()
        val loadingFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null }
        assertTrue(loadingFinished)

        model.selectScooter(scooter.id)
        // 2 mi, as the US writes lengths: 3 219 m.
        model.setMinimumRange(3_500)

        assertEquals(3_219, model.minimumRange.value)
        assertEquals(scooter.id, model.selectedScooterID.value)

        model.setMinimumRange(4_828)

        assertEquals(4_828, model.minimumRange.value)
        assertEquals(4_828, defaults.integer(forKey = "minimum-range"))
        assertNull(model.selectedScooterID.value)
        assertTrue(model.mapScooters.value.isEmpty())
    }

    /**
     * A range chosen where the server groups the scooters: the groups are asked for again, filtered there. Until they
     * come, the map keeps those it had and every count with them, not the scooters standing alone: Zürich's overview
     * said "Show 1 scooter" for a second or two. Reset asks again too.
     */
    @Test
    fun aRangeKeepsTheGroupsAndTheirCountsUntilTheFilteredOnesCome() = runTest {
        val lone = scooter(id = "lone", provider = "lime", battery = null, rangeMeters = 20_000)
        fun grouped(count: Int) = ScooterResponse(
            vehicles = listOf(lone),
            clusters = listOf(
                ScooterCluster(id = "z", latitude = 47.377, longitude = 8.542, count = count, providers = mapOf("lime" to count)),
            ),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 13),
        )
        val api = HeldScooterAPI(grouped(120))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 13)
        assertTrue(waitUntil { api.callCount() == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(121, model.visibleCount)

        api.holdNextRequest()
        api.response = grouped(80)
        model.setMinimumRange(4_828)
        assertTrue(waitUntil { api.isHolding })
        assertEquals(121, model.visibleCount)
        assertEquals("Show 121 scooters", model.showResultsTitle)
        assertEquals(121, model.dockChips.first { it.provider == Lime }.count)
        assertEquals(121, (model.dock as ScooterDockContent.Summary).summary.count)

        api.release()
        assertTrue(waitUntil { !model.isLoading.value && model.visibleCount == 81 })
        assertEquals("Show 81 scooters", model.showResultsTitle)

        api.holdNextRequest()
        api.response = grouped(120)
        model.resetFilters()
        assertTrue(waitUntil { api.isHolding })
        assertEquals(81, model.visibleCount)
        api.release()
        assertTrue(waitUntil { !model.isLoading.value && model.visibleCount == 121 })
    }

    @Test
    fun providerTogglesComposeAndResetTogether() = runTest {
        val scooters = listOf(
            scooter(id = "lime", provider = "lime"),
            scooter(id = "bird", provider = "bird"),
            scooter(id = "voi", provider = "voi"),
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = scooters))
        val model = makeController(api)
        model.refresh()
        val loadingFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null }
        assertTrue(loadingFinished)

        model.toggle(Voi)
        model.toggle(Bird)

        assertEquals(listOf("lime"), model.mapScooters.value.map { it.provider })
        assertTrue(model.hasActiveFilters)

        model.resetFilters()

        assertEquals(setOf("lime", "bird", "voi"), model.mapScooters.value.map { it.provider }.toSet())
        assertFalse(model.hasActiveFilters)
    }

    @Test
    fun quickProviderTogglesBuildAnyCombinationAndReturnToAll() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))

        model.toggleQuickProvider(Bird)
        assertEquals(setOf(Bird), model.enabledProviders.value)

        model.toggleQuickProvider(Dott)
        assertEquals(setOf(Bird, Dott), model.enabledProviders.value)

        model.toggleQuickProvider(Bird)
        assertEquals(setOf(Dott), model.enabledProviders.value)

        model.toggleQuickProvider(Dott)
        assertTrue(model.allProvidersSelected)
    }

    @Test
    fun selectionUsesLatestVehicleIndexAndMapRevisionOnlyChangesWithData() = runTest {
        val first = scooter(id = "first", provider = "lime")
        val second = scooter(id = "second", provider = "voi")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(first, second)))
        val model = makeController(api)

        model.refresh()
        val loadingFinished = waitUntil { api.calls == 1 && model.lastUpdated.value != null }
        assertTrue(loadingFinished)
        val loadedRevision = model.mapScootersRevision.value

        model.selectScooter(second.id)

        assertEquals(second, model.selectedScooter)
        assertEquals(loadedRevision, model.mapScootersRevision.value)

        api.setResponse(ScooterResponse(vehicles = listOf(first)))
        model.refresh()
        val refreshed = waitUntil { api.calls == 2 && model.mapScootersRevision.value > loadedRevision && !model.isLoading.value }
        assertTrue(refreshed)
        assertNull(model.selectedScooter)
    }

    @Test
    fun locationPolicyRejectsStaleAndInaccurateSamplesAndChoosesBestFallback() {
        val now = Instant.now()
        val preferred = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 50.0, timestamp = now)
        val fallback = ScooterLocationFix(GeoPoint(47.37, 8.54), horizontalAccuracy = 500.0, timestamp = now)
        val stale = ScooterLocationFix(GeoPoint(47.37, 8.54), horizontalAccuracy = 10.0, timestamp = now.addingTimeInterval(-31.0))

        assertTrue(ScooterLocationPolicy.isAcceptable(preferred, maximumAccuracy = ScooterLocationPolicy.preferredAccuracy))
        assertFalse(ScooterLocationPolicy.isAcceptable(fallback, maximumAccuracy = ScooterLocationPolicy.preferredAccuracy))
        assertFalse(ScooterLocationPolicy.isAcceptable(stale, maximumAccuracy = ScooterLocationPolicy.fallbackAccuracy))
        assertSame(preferred, ScooterLocationPolicy.bestCandidate(listOf(fallback, stale, preferred)))
    }

    @Test
    fun aLastFixOfAFewMinutesIsOneToOpenOnButNotTheRidersPosition() {
        val now = Instant.now()
        fun fix(accuracy: Double, age: Double) =
            ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = accuracy, timestamp = now.addingTimeInterval(-age))

        assertTrue(ScooterLocationPolicy.isRecent(fix(accuracy = 50.0, age = 240.0), now))
        assertTrue(ScooterLocationPolicy.isRecent(fix(accuracy = 200.0, age = 600.0), now))
        assertFalse(ScooterLocationPolicy.isAcceptable(fix(accuracy = 50.0, age = 240.0), ScooterLocationPolicy.fallbackAccuracy, now))
        // Older than ten minutes, vaguer than a fix the map takes, or no position at all.
        assertFalse(ScooterLocationPolicy.isRecent(fix(accuracy = 50.0, age = 601.0), now))
        assertFalse(ScooterLocationPolicy.isRecent(fix(accuracy = 201.0, age = 60.0), now))
        assertFalse(ScooterLocationPolicy.isRecent(fix(accuracy = -1.0, age = 60.0), now))
    }

    @Test
    fun aLastFixOfAFewMinutesAgoOpensOnItsScootersUntilTheFreshFixMovesTheMap() = runTest {
        val lastFix = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 30.0, timestamp = Instant.now().addingTimeInterval(-240.0))
        // A fresh fix a few steps away is in the view loaded already; one across town is not.
        for (fresh in listOf(GeoPoint(47.3771, 8.5418), GeoPoint(47.3600, 8.5300))) {
            val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            manager.cachedLocation = lastFix
            val model = makeController(api, locationManager = manager)

            model.start()

            // The map goes there and asks for its scooters at once; the rider's position is still being found.
            val opening = unwrap(model.focusRequest.value)
            assertEquals(lastFix.coordinate, opening.point)
            assertEquals(350.0, opening.latitudinalMeters, 0.001)
            assertEquals(17, model.viewportZoom.value)
            assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
            assertTrue(api.askedBounds.single().contains(lastFix.coordinate.latitude, lastFix.coordinate.longitude))
            assertTrue(model.isLocating.value)
            assertEquals(ScooterSearchBarState.Locating, model.searchBarState)
            assertNull(model.userLocation.value)

            model.locationsUpdated(listOf(ScooterLocationFix(fresh, horizontalAccuracy = 20.0, timestamp = Instant.now())))

            val located = unwrap(model.focusRequest.value)
            assertNotEquals(opening.token, located.token)
            assertEquals(fresh, located.point)
            assertEquals(fresh, model.userLocation.value)
            assertFalse(model.isLocating.value)
            settle()
            val nearby = fresh.latitude > 47.37
            assertEquals("fresh fix at $fresh", if (nearby) 1 else 2, api.calls)
            assertTrue(api.askedBounds.last().contains(fresh.latitude, fresh.longitude))
        }
    }

    @Test
    fun aStartWhereTheRiderIsAsksForItsScootersOnce() = runTest {
        val rider = GeoPoint(52.52, 13.40)
        // Where the map of a phone of 360 by 640 dp comes to rest, and what it shows there.
        val landed = MapRegion(center = GeoPoint(52.520365, 13.40), latitudeDelta = 0.00602, longitudeDelta = 0.00586)
        // The window tells the view the map comes to; without it only the place is known, and the map asks again there.
        for ((window, asks) in listOf(ScreenSize(360.0, 640.0) to 1, null to 2)) {
            val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            manager.cachedLocation = ScooterLocationFix(rider, horizontalAccuracy = 20.0, timestamp = Instant.now())
            val model = makeController(api, locationManager = manager)
            model.window = window

            model.start()
            assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
            model.updateViewport(landed, zoom = 17)
            // Longer than a moved map waits before it asks.
            waitUntil(attempts = 50) { api.calls > 1 }

            assertEquals("window $window", asks, api.calls)
            assertTrue(api.askedBounds.last().contains(GeoBounds(landed)))
        }
    }

    @Test
    fun withoutAFreshFixInTimeTheMapStaysOnTheLastFixAndSaysItWasNotFound() = runTest {
        val lastFix = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 30.0, timestamp = Instant.now().addingTimeInterval(-240.0))
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        manager.cachedLocation = lastFix
        val model = makeController(api, locationManager = manager, locationTimeout = 50.milliseconds)

        model.start()
        val opening = unwrap(model.focusRequest.value)
        val viewport = model.viewport.value

        assertTrue(waitUntil { model.locationIssue.value == ScooterLocationIssue.NotFound })
        assertFalse(model.isLocating.value)
        assertNull(model.userLocation.value)
        assertEquals(opening, model.focusRequest.value)
        assertEquals(viewport, model.viewport.value)
        settle()
        assertEquals(1, api.calls)
    }

    @Test
    fun aLastFixTooOldOrTooVagueLeavesTheStartAsItWas() = runTest {
        for ((accuracy, age) in listOf(30.0 to 660.0, 400.0 to 60.0)) {
            val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            manager.cachedLocation = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = accuracy, timestamp = Instant.now().addingTimeInterval(-age))
            val model = makeController(api, locationManager = manager)
            val viewport = model.viewport.value

            model.start()
            settle()

            assertNull("$accuracy m, $age s", model.focusRequest.value)
            assertEquals(viewport, model.viewport.value)
            assertEquals(0, api.calls)
            assertTrue(model.isLocating.value)
        }
    }

    @Test
    fun aLinkOrAPlaceKeepsTheMapFromTheLastFix() = runTest {
        val bern = TestCatalog.bern
        val link = ScooterMapLink(origin = GeoPoint(latitude = bern.center.latitude, longitude = bern.center.longitude))
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        manager.cachedLocation = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 30.0, timestamp = Instant.now().addingTimeInterval(-240.0))
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)

        model.open(link)
        val linkedFocus = unwrap(model.focusRequest.value)
        model.start()

        assertEquals(linkedFocus, model.focusRequest.value)
        assertEquals(bern.center, linkedFocus.point)
        assertTrue(model.isLocating.value)
    }

    @Test
    fun userLocationFocusShowsAboutThreeHundredFiftyMetres() = runTest {
        val locationManager = FakeLocationManager()
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = locationManager)
        val location = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 25.0, timestamp = Instant.now())
        val expectedFocusMeters = 350.0

        model.locationsUpdated(listOf(location))

        val openingFocus = unwrap(model.focusRequest.value)
        assertEquals(expectedFocusMeters, openingFocus.latitudinalMeters, 0.001)
        assertEquals(expectedFocusMeters, openingFocus.longitudinalMeters, 0.001)
        assertEquals(17, model.viewportZoom.value)

        model.focusOnUser()

        val buttonFocus = unwrap(model.focusRequest.value)
        assertNotEquals(openingFocus.token, buttonFocus.token)
        assertEquals(expectedFocusMeters, buttonFocus.latitudinalMeters, 0.001)
        assertEquals(expectedFocusMeters, buttonFocus.longitudinalMeters, 0.001)
    }

    @Test
    fun theDotsHaloIsTheAcceptedFixsAccuracy() = runTest {
        // MAP-197: the halo round the dot is as wide as the fix is vague, as MKUserLocationView draws it.
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = FakeLocationManager())
        val point = GeoPoint(47.3769, 8.5417)
        model.locationsUpdated(listOf(ScooterLocationFix(point, horizontalAccuracy = 25.0, timestamp = Instant.now())))
        assertEquals(25.0, model.locationAccuracy.value, 0.0)

        // A fix too vague to take changes nothing.
        model.locationsUpdated(listOf(ScooterLocationFix(point, horizontalAccuracy = 600.0, timestamp = Instant.now())))
        assertEquals(25.0, model.locationAccuracy.value, 0.0)
        model.locationsUpdated(listOf(ScooterLocationFix(point, horizontalAccuracy = 8.0, timestamp = Instant.now())))
        assertEquals(8.0, model.locationAccuracy.value, 0.0)
    }

    @Test
    fun onlyDeniedLocationAccessOffersASettingsShortcut() {
        assertTrue(ScooterLocationIssue.Denied.canOpenSettings)
        assertFalse(ScooterLocationIssue.Restricted.canOpenSettings)
        assertFalse(ScooterLocationIssue.Denied.message.isEmpty())
        assertFalse(ScooterLocationIssue.Restricted.message.isEmpty())
        assertNotEquals(ScooterLocationIssue.Denied.message, ScooterLocationIssue.Restricted.message)
    }

    @Test
    fun addressSelectionCreatesDestinationAndNewFocusRequests() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val firstDestination = MapDestination(title = "Zürich HB", point = GeoPoint(47.3782, 8.5402))
        val secondDestination = MapDestination(title = "Bellevue", point = GeoPoint(47.3665, 8.5451))

        model.selectScooter("lime:selected")
        model.focusOnAddress(firstDestination)

        assertNull(model.selectedScooterID.value)
        assertEquals(firstDestination, model.searchedDestination.value)
        assertEquals(firstDestination.point, model.focusRequest.value?.point)
        val firstToken = model.focusRequest.value?.token

        model.focusOnAddress(secondDestination)

        assertEquals(secondDestination, model.searchedDestination.value)
        assertEquals(secondDestination.point, model.focusRequest.value?.point)
        assertNotEquals(firstToken, model.focusRequest.value?.token)

        model.clearAddressSearch()
        assertNull(model.searchedDestination.value)
    }

    @Test
    fun activeOriginPrefersSearchedDestinationAndDistanceUsesIt() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val userLocation = GeoPoint(47.3769, 8.5417)
        val destination = MapDestination(title = "Zürich HB", point = GeoPoint(47.3782, 8.5402))
        val candidate = scooter(id = "candidate", provider = "lime", latitude = 47.3790, longitude = 8.5402)
        model.setUserLocation(userLocation)

        assertEquals(NearbyOrigin.UserLocation(userLocation), model.activeOrigin)

        model.focusOnAddress(destination)

        assertEquals(NearbyOrigin.SearchedDestination(destination), model.activeOrigin)
        assertEquals(candidate.formattedDistance(from = destination.point), model.formattedDistance(candidate))
        assertEquals(candidate.distance(from = destination.point), unwrap(model.straightLineDistance(candidate)), 0.001)

        model.clearAddressSearch()

        assertEquals(NearbyOrigin.UserLocation(userLocation), model.activeOrigin)
        assertEquals(candidate.formattedDistance(from = userLocation), model.formattedDistance(candidate))
    }

    @Test
    fun approximateWalkingMinutesUseStraightLineDistanceAtEightyMetersPerMinute() = runTest {
        val origin = GeoPoint(47.3769, 8.5417)
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        model.setUserLocation(origin)
        val samePlace = scooter(id = "same-place", provider = "lime", latitude = origin.latitude, longitude = origin.longitude)
        val aboutOneHundredElevenMetersAway = scooter(
            id = "two-minutes",
            provider = "lime",
            latitude = origin.latitude + 0.001,
            longitude = origin.longitude,
        )

        assertEquals(1, model.approximateWalkingMinutes(samePlace))
        assertEquals(2, model.approximateWalkingMinutes(aboutOneHundredElevenMetersAway))
        assertTrue(unwrap(model.straightLineDistance(aboutOneHundredElevenMetersAway)) > 80)

        model.setUserLocation(null)

        assertNull(model.straightLineDistance(samePlace))
        assertNull(model.approximateWalkingMinutes(samePlace))
        assertNull(model.formattedDistance(samePlace))
    }

    @Test
    fun quickProviderChoicesKeepReliableCountsForHiddenProviders() = runTest {
        val origin = GeoPoint(47.3769, 8.5417)
        val model = loadedController(
            vehicles = listOf(
                scooter(id = "bird", provider = "bird"),
                scooter(id = "dott", provider = "dott"),
                scooter(id = "lime", provider = "lime"),
            ),
            origin = origin,
        )

        model.showProviders(setOf(Bird, Dott))

        assertEquals(setOf(Bird, Dott), model.mapScooters.value.mapNotNull { it.providerInfo }.toSet())
        assertEquals(2, model.visibleCount)
        assertEquals(1, model.count(Bird))
        assertEquals(1, model.count(Dott))
        assertEquals(1, model.count(Lime))
        assertEquals(3, model.allProviderCount)

        model.showProviders(setOf(Bird))

        assertEquals(listOf(Bird), model.mapScooters.value.mapNotNull { it.providerInfo })
        assertEquals(1, model.visibleCount)
        assertEquals(1, model.count(Dott))
    }

    @Test
    fun quickProviderOrderFollowsCountsAndKeepsCatalogueOrderForTies() = runTest {
        val origin = GeoPoint(47.3769, 8.5417)
        val model = loadedController(
            vehicles = listOf(
                scooter(id = "bird-one", provider = "bird"),
                scooter(id = "bird-two", provider = "bird"),
                scooter(id = "bolt-one", provider = "bolt"),
                scooter(id = "bolt-two", provider = "bolt"),
                scooter(id = "dott", provider = "dott"),
                scooter(id = "lime", provider = "lime"),
            ),
            origin = origin,
        )

        assertEquals(listOf(Bolt, Bird, Dott, Lime), model.dockChips.take(4).map { it.provider })
        assertEquals(listOf(Hopp, Voi), model.dockChips.drop(4).take(2).map { it.provider })

        // Choosing providers highlights their chips without moving them.
        model.showProviders(setOf(Lime, Voi))

        assertEquals(listOf(Bolt, Bird, Dott, Lime), model.dockChips.take(4).map { it.provider })
        assertEquals(listOf(Lime, Voi), model.dockChips.filter { it.isSelected }.map { it.provider })
        assertEquals(2, model.dockChips.firstOrNull()?.count)
    }

    /**
     * Parking spots is on at first, and off is kept on the device as the other filters are, across a new start of the
     * app. Off is a filter: the search bar's badge and Reset say so, and Reset turns it on and forgets it.
     */
    @Test
    fun parkingSpotsIsOnAtFirstKeptWhenOffAndTurnedOnByReset() = runTest {
        val defaults = InMemoryScooterDefaults()
        // A list the server cut short, which cannot say whether filters hide anything here.
        val cut = ScooterResponse(
            vehicles = emptyList(),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true, totalVehicles = 4_000),
        )
        fun launch() = makeController(StubScooterAPI(cut), defaults = defaults)
        val first = launch()
        assertTrue(first.showsParking.value)
        assertFalse(first.hasActiveFilters)

        first.chooseShowsParking(false)
        assertFalse(first.showsParking.value)
        assertTrue(first.hasActiveFilters)
        assertEquals(false, defaults.boolean(forKey = "map-parking"))

        val second = launch()
        assertFalse(second.showsParking.value)
        assertTrue(second.hasActiveFilters)
        second.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { second.lastUpdated.value != null && !second.isLoading.value })
        // The bays hidden hide no vehicle: an empty map is not the filters' doing.
        assertFalse(second.dock is ScooterDockContent.FiltersHideEverything)
        second.toggle(Lime)
        assertTrue(second.dock is ScooterDockContent.FiltersHideEverything)
        second.toggle(Lime)

        second.resetFilters()
        assertTrue(second.showsParking.value)
        assertFalse(second.hasActiveFilters)
        assertNull(defaults.boolean(forKey = "map-parking"))
        assertTrue(launch().showsParking.value)
    }

    /**
     * With Parking spots off, no bay is on the map, and the dock says nothing of them, as the website's (6d9bc62c):
     * neither that they are unavailable nor that they may be out of date. On, it says so as before; a link's
     * parking=0 hides them, and the notice with them, for its visit.
     */
    @Test
    fun theDockSaysNothingOfTheBaysWhileParkingSpotsIsOff() = runTest {
        for (status in listOf("partial", "stale")) {
            val api = StubScooterAPI(
                ScooterResponse(
                    vehicles = listOf(scooter(id = "s", provider = "lime")),
                    meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), parkingStatus = status),
                ),
            )
            val model = makeController(api)
            model.updateViewport(zurichRegion, zoom = 16)
            assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
            val notice = if (status == "stale") ScooterDockNotice.ParkingOutOfDate else ScooterDockNotice.ParkingUnavailable
            fun parkingNotices() = model.dockNotices.filter {
                it == ScooterDockNotice.ParkingOutOfDate || it == ScooterDockNotice.ParkingUnavailable
            }
            assertEquals(status, listOf(notice), parkingNotices())

            model.chooseShowsParking(false)
            assertEquals(status, emptyList<ScooterDockNotice>(), parkingNotices())
            model.chooseShowsParking(true)
            assertEquals(status, listOf(notice), parkingNotices())

            model.open(ScooterMapLink(showsParking = false))
            assertEquals(status, emptyList<ScooterDockNotice>(), parkingNotices())
            model.open(ScooterMapLink())
            assertEquals(status, listOf(notice), parkingNotices())
        }
    }

    @Test
    fun providerChoicePersistsAcrossModelInstances() = runTest {
        val defaults = InMemoryScooterDefaults()
        val firstModel = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

        firstModel.showProviders(setOf(Hopp, Publibike))

        val restoredModel = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

        assertEquals(setOf(Hopp, Publibike), restoredModel.enabledProviders.value)
    }

    @Test
    fun aProviderNeverTurnedOffShowsWhenItComesLater() = runTest {
        // Saved by an older version, which had no Hopp: the rider turned off Bird and a provider since dropped. The
        // iPhone keeps those turned off too since 17118b3b, and reads its older list of those turned on until the
        // filters next change, which Android never wrote (testProvidersAddedSinceALegacyChoice…, LOG-288).
        val defaults = InMemoryScooterDefaults()
        defaults.set(listOf("bird", "gone-since"), forKey = "disabled-providers")

        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

        assertEquals(ScooterProvider.entries.toSet() - Bird, model.enabledProviders.value)
        assertTrue(Hopp in model.enabledProviders.value)
        model.toggle(Lime)
        assertEquals(listOf("bird", "lime"), defaults.stringArray(forKey = "disabled-providers"))
        model.showAllProviders()
        assertEquals(emptyList<String>(), defaults.stringArray(forKey = "disabled-providers"))
    }

    @Test
    fun aRiderWithOneAppKeepsOneAppWhenTheCatalogGrows() = runTest {
        val defaults = InMemoryScooterDefaults()
        fun makeModel() = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        // Saved before Voi came: the lists lack it.
        fun saveWithoutVoi() {
            val disabled = defaults.stringArray(forKey = "disabled-providers").orEmpty()
            defaults.set(disabled - "voi", forKey = "disabled-providers")
        }

        // Lime's quick chip alone: Voi, added since, stays off (Desk card 350, item 4; the iPhone's
        // testARiderWithOneAppKeepsOneAppWhenTheCatalogGrows).
        makeModel().toggleQuickProvider(Lime)
        assertEquals("lime", defaults.string(forKey = "only-provider"))
        saveWithoutVoi()
        assertEquals(setOf(Lime), makeModel().enabledProviders.value)

        // Two on: one added since comes on, as before.
        makeModel().toggle(Bolt)
        assertNull(defaults.string(forKey = "only-provider"))
        saveWithoutVoi()
        assertEquals(setOf(Bolt, Lime, Voi), makeModel().enabledProviders.value)

        // One the app doesn't know: the providers turned off are read as before.
        defaults.set("gone", forKey = "only-provider")
        defaults.set(listOf("voi"), forKey = "disabled-providers")
        assertEquals(ScooterProvider.entries.toSet() - Voi, makeModel().enabledProviders.value)

        // Saved by a version before only-provider, the providers turned off leaving Lime alone on: the app keeps it
        // the only one once it starts, and Voi, added since, stays off. Those versions kept no check either.
        defaults.removeObject(forKey = "only-provider")
        defaults.removeObject(forKey = "providers-one-app-checked")
        defaults.set((ScooterProvider.entries - Lime).map { it.rawValue }.sorted(), forKey = "disabled-providers")
        assertEquals(setOf(Lime), makeModel().enabledProviders.value)
        assertEquals("lime", defaults.string(forKey = "only-provider"))
        saveWithoutVoi()
        assertEquals(setOf(Lime), makeModel().enabledProviders.value)
    }

    @Test
    fun oneAppAloneFromABuildBeforeOnlyProviderSurvivesAnUpdateThatAlsoAddsAProvider() = runTest {
        // The builds to 7 kept no only-provider: Lime alone was all the providers they knew but Lime turned off. An
        // update that also adds a provider, Voi here, reads that list against the providers of those builds, not its
        // own, so Lime stays alone and Voi off (review of 14 November 2026, S6; Desk [373]). Read against the
        // update's own catalog, Lime and Voi were both on.
        assertTrue(ScooterProvider.entries.map { it.rawValue }.containsAll(ScooterMapController.PROVIDERS_TO_BUILD_10))
        assertEquals(40, ScooterMapController.PROVIDERS_TO_BUILD_10.size)
        val earlier = ScooterProvider.entries.map { it.rawValue }.toSet() - "voi"
        val defaults = InMemoryScooterDefaults()
        defaults.set((earlier - "lime").sorted(), forKey = "disabled-providers")
        fun makeModel() = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            defaults = defaults,
            providersOfEarlierBuilds = earlier,
        )

        val updated = makeModel()
        assertEquals(setOf(Lime), updated.enabledProviders.value)
        assertEquals("lime", defaults.string(forKey = "only-provider"))
        assertTrue(defaults.bool(forKey = "providers-one-app-checked"))

        // The rider turns Voi on beside Lime. Their list of those turned off leaves Lime alone of the earlier
        // builds' providers, but it is read so once only: they keep both at the next launch.
        updated.toggle(Voi)
        assertEquals(setOf(Lime, Voi), updated.enabledProviders.value)
        assertNull(defaults.string(forKey = "only-provider"))
        assertEquals(setOf(Lime, Voi), makeModel().enabledProviders.value)
        assertNull(defaults.string(forKey = "only-provider"))

        // Two of the earlier builds' providers left on, or none turned off: nothing is kept as the only one.
        for (off in listOf(earlier - "lime" - "bolt", emptySet())) {
            val others = InMemoryScooterDefaults()
            others.set(off.sorted(), forKey = "disabled-providers")
            val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = others, providersOfEarlierBuilds = earlier)
            assertEquals(ScooterProvider.entries.toSet() - off.mapNotNull { ScooterProvider.fromRawValue(it) }.toSet(), model.enabledProviders.value)
            assertNull(others.string(forKey = "only-provider"))
            assertTrue(others.bool(forKey = "providers-one-app-checked"))
        }
    }

    @Test
    fun appearanceGoesByTheSunUntilOneIsChosenAndIsKept() = runTest {
        val defaults = InMemoryScooterDefaults()
        val clock = TestClock()
        fun newModel(): ScooterMapController =
            makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), clock = clock, defaults = defaults)
        val firstModel = newModel()
        assertEquals(ScooterAppearance.Sun, firstModel.appearance.value)
        // In Switzerland, where the map opens, until the rider is located.
        clock.now = date("2026-10-24T18:45:00+02:00")
        assertEquals(UserInterfaceStyle.Light, firstModel.interfaceStyle)
        clock.now = date("2026-10-24T19:00:00+02:00")
        assertEquals(UserInterfaceStyle.Dark, firstModel.interfaceStyle)
        // Where the rider is: in Lisbon it sets at 18:46, an hour and 23 minutes later.
        firstModel.setUserLocation(GeoPoint(38.7223, -9.1393))
        clock.now = date("2026-10-24T18:00:00+01:00")
        assertEquals(UserInterfaceStyle.Light, firstModel.interfaceStyle)
        clock.now = date("2026-10-24T19:20:00+01:00")
        assertEquals(UserInterfaceStyle.Dark, firstModel.interfaceStyle)

        firstModel.setAppearance(ScooterAppearance.Light)
        assertEquals(UserInterfaceStyle.Light, firstModel.interfaceStyle)
        firstModel.setAppearance(ScooterAppearance.Dark)

        val restoredModel = newModel()
        assertEquals(ScooterAppearance.Dark, restoredModel.appearance.value)
        assertEquals(UserInterfaceStyle.Dark, restoredModel.interfaceStyle)

        // Automatic as it was before the sun, chosen in Settings, still follows the phone.
        defaults.set("automatic", forKey = "appearance")
        val systemModel = newModel()
        assertEquals(ScooterAppearance.System, systemModel.appearance.value)
        assertEquals(UserInterfaceStyle.Unspecified, systemModel.interfaceStyle)

        // A value the app no longer knows goes by the sun.
        defaults.set("sepia", forKey = "appearance")
        assertEquals(ScooterAppearance.Sun, newModel().appearance.value)
    }

    @Test
    fun theMapStyleIsKeptAndOneTheAppDoesNotKnowIsTheQuietGround() = runTest {
        val defaults = InMemoryScooterDefaults()
        fun newModel(): ScooterMapController = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        val firstModel = newModel()
        assertEquals(AppleMapStyle.Quiet, firstModel.mapStyle.value)

        firstModel.setMapStyle(AppleMapStyle.Satellite)
        assertEquals("satellite", defaults.string(forKey = "apple-map-style"))
        assertEquals(AppleMapStyle.Satellite, newModel().mapStyle.value)
        newModel().setMapStyle(AppleMapStyle.Standard)
        assertEquals(AppleMapStyle.Standard, newModel().mapStyle.value)

        defaults.set("hybrid", forKey = "apple-map-style")
        assertEquals(AppleMapStyle.Quiet, newModel().mapStyle.value)
    }

    @Test
    fun chosenLanguageChangesTheTextAtOnceAndIsKeptWhereIOSReadsIt() = runTest {
        var appLanguages: List<String>? = null
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            keepAppLanguages = { appLanguages = it },
        )
        assertEquals(ScooterLanguage.atLaunch, model.language.value)

        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.Fr))
        assertEquals(ScooterLanguage.Fr, model.language.value)
        assertEquals(ScooterLanguage.Fr, ScooterLanguage.current)
        assertEquals("Épuré", AppleMapStyle.Quiet.label)
        assertEquals("Sombre", ScooterAppearance.Dark.label)
        assertEquals("fr", ScooterLanguage.current.locale.language)
        assertEquals(listOf("fr"), appLanguages)

        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.De))
        assertEquals("Ruhig", AppleMapStyle.Quiet.label)
        assertEquals("Dunkel", ScooterAppearance.Dark.label)
        // The numbers keep to the region of the phone, whichever the language.
        assertEquals("de", ScooterLanguage.current.locale.language)
        assertEquals(ScooterLanguage.launchLocale().country, ScooterLanguage.current.locale.country)
        assertEquals(listOf("de"), appLanguages)
    }

    @Test
    fun automaticTakesTheChosenLanguageAwayAndShowsTheIPhonesAtOnce() = runTest {
        var appLanguages: List<String>? = null
        var phoneLanguages = listOf("ja-JP", "is-IS", "en-GB")
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            phoneLanguages = { phoneLanguages },
            keepAppLanguages = { appLanguages = it },
        )
        // The first of the phone's languages the app is translated into.
        assertEquals(ScooterLanguage.Is, model.phoneLanguage)

        // From whatever the app was launched with.
        model.setLanguageChoice(ScooterLanguageChoice.Automatic)
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.Fr))
        assertEquals(listOf("fr"), appLanguages)

        model.setLanguageChoice(ScooterLanguageChoice.Automatic)
        // Gone from the app's own locales, so that Android follows the phone at the next launch.
        assertEquals(emptyList<String>(), appLanguages)
        assertEquals(ScooterLanguageChoice.Automatic, model.languageChoice.value)
        assertEquals(ScooterLanguage.Is, model.language.value)
        assertEquals(ScooterLanguage.Is, ScooterLanguage.current)
        assertEquals("Dökkt", ScooterAppearance.Dark.label)

        // A language chosen again is kept again.
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.It))
        assertEquals(listOf("it"), appLanguages)
        assertEquals("Auto", ScooterAppearance.Sun.label)
        assertEquals("Sistema", ScooterAppearance.System.label)

        // A phone in none of the app's languages is followed in English.
        phoneLanguages = listOf("ja-JP", "zh-Hans-CN")
        model.setLanguageChoice(ScooterLanguageChoice.Automatic)
        assertEquals(ScooterLanguage.En, model.language.value)
        assertEquals(emptyList<String>(), appLanguages)
    }

    /**
     * The phone's languages changed while the app runs (X-M23): on Automatic its text is the phone's new language at
     * once, as an iPhone's app is when it opens again (iOS ends the apps as the phone's language changes); a
     * language chosen for the app stays.
     */
    @Test
    fun aChangeOfThePhonesLanguagesIsFollowedOnAutomaticOnly() = runTest {
        var phoneLanguages = listOf("en-US")
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            phoneLanguages = { phoneLanguages },
            keepAppLanguages = {},
        )
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.Fr))
        model.setLanguageChoice(ScooterLanguageChoice.Automatic)
        assertEquals(ScooterLanguage.En, model.language.value)

        phoneLanguages = listOf("de-CH", "en-US")
        model.phoneLanguagesChanged()
        assertEquals(ScooterLanguage.De, model.language.value)
        assertEquals(ScooterLanguage.De, ScooterLanguage.current)
        assertEquals("Dunkel", ScooterAppearance.Dark.label)

        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.It))
        phoneLanguages = listOf("fr-CH")
        model.phoneLanguagesChanged()
        assertEquals(ScooterLanguage.It, model.language.value)
        assertEquals(ScooterLanguageChoice.Language(ScooterLanguage.It), model.languageChoice.value)
    }

    @Test
    fun externalAppLanguageChangesWhilePhoneStaysEnglish() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            phoneLanguages = { listOf("en-US") }, keepAppLanguages = { error("Platform choice already saved") })
        val german = ScooterLanguageChoice.Language(ScooterLanguage.De)
        model.phoneLanguagesChanged(german)
        assertEquals(german, model.languageChoice.value)
        assertEquals(ScooterLanguage.De, model.language.value)
        model.phoneLanguagesChanged(ScooterLanguageChoice.Automatic)
        assertEquals(ScooterLanguage.En, model.language.value)
    }

    @Test
    fun rideDurationAndProviderPassesPersistIndependently() = runTest {
        val defaults = InMemoryScooterDefaults()
        val firstModel = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        val expiryDate = Instant.ofEpochSecond(1_800_000_000)
        val boltPass = ProviderRidePass(
            enabled = true,
            freeUnlock = true,
            freeMinutes = 15,
            expiryDate = expiryDate,
        )
        val voiPass = ProviderRidePass(enabled = true, freeMinutes = 5)

        firstModel.setRideEstimateMinutes(20)
        firstModel.setRidePass(boltPass, Bolt)
        firstModel.setRidePass(voiPass, Voi)

        val restoredModel = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

        assertEquals(20, restoredModel.rideEstimateMinutes.value)
        assertEquals(boltPass, restoredModel.ridePass(Bolt))
        assertEquals(voiPass, restoredModel.ridePass(Voi))
        assertEquals(ProviderRidePass(), restoredModel.ridePass(Lime))
    }

    @Test
    fun invalidStoredRideDurationFallsBackToTenMinutes() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set(17, forKey = "ride-estimate-minutes-v1")

        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)

        assertEquals(RideEstimateDuration.defaultMinutes, model.rideEstimateMinutes.value)
    }

    @Test
    fun ridePriceQuoteUsesTheSelectedScootersProviderPass() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        model.setRideEstimateMinutes(10)
        model.setRidePass(ProviderRidePass(enabled = true, freeUnlock = true, freeMinutes = 5), Bolt)
        model.setRidePass(ProviderRidePass(enabled = true, freeUnlock = true, freeMinutes = 10), Voi)
        val bolt = Scooter(
            provider = "bolt",
            latitude = 47.3769,
            longitude = 8.5417,
            battery = 90,
            rangeMeters = null,
            vehicleID = "priced",
            deepLink = null,
            rentalURIs = null,
            distanceMeters = 0.0,
            pricing = ScooterRidePricing(
                currency = "CHF",
                unlockFeeMinorUnits = 100,
                minuteFeeMinorUnits = 42,
            ),
        )

        val quote = unwrap(model.ridePriceQuote(bolt))

        assertEquals(520, quote.grossMinorUnits)
        assertEquals(210, quote.totalMinorUnits)
        assertEquals(0, quote.chargedUnlockFeeMinorUnits)
        assertEquals(5, quote.billedMinutes)
        assertEquals(5, quote.freeMinutesApplied)
        assertTrue(quote.passApplied)
    }

    @Test
    fun focusingOnUserClearsSearchedDestinationAndRestoresUserOrigin() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val userLocation = GeoPoint(47.3769, 8.5417)
        val destination = MapDestination(title = "Bellevue", point = GeoPoint(47.3665, 8.5451))
        model.setUserLocation(userLocation)
        model.focusOnAddress(destination)

        model.focusOnUser()

        assertNull(model.searchedDestination.value)
        assertEquals(NearbyOrigin.UserLocation(userLocation), model.activeOrigin)
        assertEquals(userLocation, model.focusRequest.value?.point)
    }

    @Test
    fun returningToLoadedAreaDiscardsPendingOtherArea() = runTest {
        val api = DelayedSecondAPI()
        val model = makeController(api)
        val a = MapRegion(GeoPoint(47.377, 8.542), latitudeDelta = 0.01, longitudeDelta = 0.01)
        val b = MapRegion(GeoPoint(45.75, 4.85), latitudeDelta = 0.01, longitudeDelta = 0.01)
        model.updateViewport(a, zoom = 16)
        val aLoaded = waitUntil { api.callCount() == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(aLoaded)
        assertEquals(1, model.visibleCount)
        model.updateViewport(b, zoom = 16)
        val bRequested = waitUntil { api.callCount() == 2 }
        assertTrue(bRequested)
        model.updateViewport(a, zoom = 16)
        advanceTimeBy(650)
        runCurrent()
        assertEquals(GeoBounds(a), model.viewport.value)
        assertEquals("Returning to cached A must not let pending B erase A's scooter", 1, model.visibleCount)
        assertEquals(47.377, model.mapScooters.value.firstOrNull()?.latitude)
    }

    @Test
    fun unsolicitedNetworkCancellationClearsLoading() = runTest {
        val api = CancelledAPI()
        val model = makeController(api)
        model.refresh()
        // Waits for the request rather than a fixed time: a slow CI simulator
        // can take longer than that to come back to the main actor.
        val cleared = waitUntil { api.callCount() == 1 && !model.isLoading.value }
        assertTrue("A cancelled request should clear loading and pending state", cleared)
        model.autoRefreshIfNeeded()
        val retried = waitUntil { api.callCount() == 2 && !model.isLoading.value }
        assertTrue("With nothing pending, the next automatic refresh asks again", retried)
    }

    // Freshness, refresh and failures.

    @Test
    fun firstLoadFailureIsReportedWithItsReasonWhileTheDockWaits() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        api.setFailure(ScooterAPIError.HttpStatus(503))
        val model = makeController(api)
        assertEquals(ScooterDockContent.Finding(chips = emptyList()), model.dock)

        model.refresh()
        val failed = waitUntil { api.calls == 1 && model.loadIssue.value != null && !model.isLoading.value }

        assertTrue(failed)
        assertEquals(ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Unavailable), model.loadIssue.value)
        assertEquals(ScooterDockContent.Waiting, model.dock)
        assertNull(model.lastUpdated.value)

        api.setFailure(null)
        model.retryLoad()
        val recovered = waitUntil { api.calls == 2 && model.loadIssue.value == null && model.lastUpdated.value != null }

        assertTrue(recovered)
        summaryOf(model.dock)
    }

    @Test
    fun failedRefreshKeepsValidDataAndNamesTheTimeStillShown() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        val shownAt = unwrap(model.lastUpdated.value)
        val revision = model.mapScootersRevision.value

        api.setFailure(ScooterAPIError.Offline())
        clock.advance(61.0)
        model.autoRefreshIfNeeded()
        val failed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }

        assertTrue(failed)
        assertEquals(ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Offline, showing = shownAt), model.loadIssue.value)
        assertEquals(1, model.mapScooters.value.size)
        assertEquals("Markers stay exactly as they are", revision, model.mapScootersRevision.value)
        val offline = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Offline(showing = shownAt), offline.status(at = clock.now))
        assertEquals(true, offline.status(at = clock.now)?.isWarning)
        assertTrue(offline.showsTryAgain)
        assertEquals(1, offline.count)

        api.setFailure(ScooterAPIError.TimedOut())
        model.retryLoad()
        val failedAgain = waitUntil {
            api.calls == 3 &&
                model.loadIssue.value == ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Timeout, showing = shownAt) &&
                !model.isLoading.value
        }

        assertTrue(failedAgain)
        val timedOut = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.RefreshFailed(showing = shownAt), timedOut.status(at = clock.now))

        api.setFailure(null)
        model.retryLoad()
        val recovered = waitUntil { api.calls == 4 && model.loadIssue.value == null && !model.isLoading.value }

        assertTrue(recovered)
        val healthy = summaryOf(model.dock)
        assertFalse(healthy.showsTryAgain)
        assertEquals(false, healthy.status(at = clock.now)?.isWarning)
    }

    @Test
    fun whileTheServerIsDownTheMapSaysSoCalmlyAndAsksAgainWhenTheWorkerSays() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        val shownAt = unwrap(model.lastUpdated.value)
        assertNull(model.maintenanceNotice)

        // Nothing kept for this view: a 503 that says the server is down, with an announced return.
        val backAround = clock.now.plusSeconds(1_200)
        api.setFailure(ScooterAPIError.ServerDown(ScooterMaintenance(backAround = backAround, retryAfter = 30.0)))
        clock.advance(61.0)
        model.autoRefreshIfNeeded()
        val failed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(failed)
        assertEquals(ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Maintenance, showing = shownAt), model.loadIssue.value)
        assertEquals("The scooters shown stay", 1, model.mapScooters.value.size)
        assertEquals(
            listOf(
                stringFormat(
                    localized("Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                    ScooterDockStatus.clockTime(shownAt),
                ),
                stringFormat(localized("Scheduled maintenance, back around %@."), ScooterDockStatus.clockTime(backAround)),
            ).joinToString(" "),
            model.maintenanceNotice,
        )
        // Delayed, with no warning and no Try again.
        val summary = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Delayed(showing = shownAt), summary.status(at = clock.now))
        assertFalse(summary.showsTryAgain)
        assertEquals(ScooterDockStatus.Delayed(showing = shownAt), model.cardStatus)

        // Asked again after the thirty seconds the Worker said, not the usual ten.
        clock.advance(29.0)
        model.autoRefreshIfNeeded()
        assertFalse(waitUntil(attempts = 10) { api.calls > 2 })
        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })

        // Scooters the Worker kept, still down: shown, and the notice stays.
        api.setResponse(
            timedResponse(generatedAt = clock.now.minusSeconds(600), expiresIn = 300.0)
                .copy(maintenance = ScooterMaintenance(retryAfter = 30.0)),
        )
        api.setFailure(null)
        clock.advance(30.0)
        model.autoRefreshIfNeeded()
        assertTrue(waitUntil { api.calls == 4 && model.loadIssue.value == null && !model.isLoading.value })
        assertEquals(ScooterMaintenance(retryAfter = 30.0), model.maintenance.value)
        assertEquals(
            stringFormat(
                localized("Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
                ScooterDockStatus.clockTime(unwrap(model.lastUpdated.value)),
            ),
            model.maintenanceNotice,
        )
        clock.advance(29.0)
        model.autoRefreshIfNeeded()
        assertFalse(waitUntil(attempts = 10) { api.calls > 4 })

        // The server is back: the notice goes by itself.
        api.setResponse(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        assertTrue(waitUntil { api.calls == 5 && model.maintenance.value == null && !model.isLoading.value })
        assertNull(model.maintenanceNotice)
        assertNull(model.loadIssue.value)
    }

    @Test
    fun theMaintenanceNoticeSaysItIsRunningLateOnceTheAnnouncedTimeHasPassed() {
        val shownAt = Instant.parse("2026-11-18T21:02:00Z")
        val backAround = Instant.parse("2026-11-18T21:20:00Z")
        val maintenance = ScooterMaintenance(backAround = backAround, retryAfter = 30.0)
        val paused = stringFormat(
            localized("Scooter data is paused for a few minutes of maintenance. Showing scooters from %@."),
            ScooterDockStatus.clockTime(shownAt),
        )
        val late = localized("Scheduled maintenance is taking longer than planned.")
        assertEquals(
            "$paused " + stringFormat(localized("Scheduled maintenance, back around %@."), ScooterDockStatus.clockTime(backAround)),
            maintenanceNotice(maintenance, null, shownAt, now = backAround.minusSeconds(1)),
        )
        // No time already gone: from the announced time on, however long it lingers.
        for (now in listOf(backAround, backAround.plusSeconds(60), backAround.plusSeconds(3 * 3_600))) {
            assertEquals("$paused $late", maintenanceNotice(maintenance, null, shownAt, now))
            val nothingShown = ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Maintenance)
            assertEquals("${ScooterLoadFailure.Maintenance.message} $late", maintenanceNotice(maintenance, nothingShown, null, now))
        }
        assertNull(maintenanceNotice(null, null, shownAt, backAround))
    }

    @Test
    fun aFirstLoadWhileTheServerIsDownWaitsCalmly() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        api.setFailure(ScooterAPIError.ServerDown(ScooterMaintenance(retryAfter = 30.0)))
        val model = makeController(api, clock = clock)
        model.refresh()
        assertTrue(waitUntil { api.calls == 1 && model.loadIssue.value != null && !model.isLoading.value })
        assertEquals(ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Maintenance), model.loadIssue.value)
        assertEquals(ScooterLoadFailure.Maintenance.message, model.maintenanceNotice)
        assertEquals(ScooterDockContent.Waiting, model.dock)

        // Kept scooters that expired and a refresh that failed: cleared, and still no out-of-date card.
        api.setFailure(null)
        model.becameInactive()
        clock.advance(1.0)
        model.becameActive()
        assertFalse(model.isLoading.value)
        model.becameInactive()
        clock.advance(29.0)
        model.becameActive()
        assertTrue(waitUntil { api.calls == 2 && model.lastUpdated.value != null && !model.isLoading.value })
        api.setFailure(ScooterAPIError.ServerDown(ScooterMaintenance()))
        clock.advance(301.0)
        model.autoRefreshIfNeeded()
        assertTrue(waitUntil { api.calls == 3 && model.mapScooters.value.isEmpty() && !model.isLoading.value })
        assertEquals(ScooterDockContent.Waiting, model.dock)
        assertEquals(ScooterLoadFailure.Maintenance.message, model.maintenanceNotice)
    }

    @Test
    fun failedRefreshKeepsScootersForFifteenMinutesAtMost() = runTest {
        val clock = TestClock()
        val generatedAt = clock.now
        // Even an overly generous server expiry is capped at fifteen minutes.
        val api = StubScooterAPI(timedResponse(generatedAt = generatedAt, expiresIn = 3_600.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        api.setFailure(ScooterAPIError.HttpStatus(503))
        clock.advance(480.0)
        model.autoRefreshIfNeeded()
        val failed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(failed)
        assertEquals(ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Unavailable, showing = generatedAt), model.loadIssue.value)
        assertEquals(1, model.mapScooters.value.size)

        clock.advance(420.0)
        model.autoRefreshIfNeeded()
        val expired = waitUntil {
            api.calls == 3 &&
                model.loadIssue.value == ScooterLoadIssue.OutOfDate(ScooterLoadFailure.Unavailable, lastUpdate = generatedAt) &&
                !model.isLoading.value
        }
        assertTrue(expired)
        assertTrue(model.mapScooters.value.isEmpty())
    }

    /**
     * With the scooters go the figures and the apps named late of their answer: an out-of-date map with a minimum
     * range set no longer names the battery each app needs (the iPhone's ScooterMapModel since 6fe33d6d).
     */
    @Test
    fun expiredDataIsClearedOnlyWhenTheRefreshThatFollowsFails() = runTest {
        val clock = TestClock()
        val generatedAt = clock.now
        val timed = timedResponse(generatedAt = generatedAt, expiresIn = 60.0)
        val api = StubScooterAPI(
            timed.copy(
                batteryRanges = mapOf("lime" to 11_500),
                meta = timed.meta?.copy(stale = true, staleProviders = mapOf("lime" to iso(generatedAt))),
            ),
        )
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        model.selectScooter(unwrap(model.mapScooters.value.firstOrNull()?.id))
        assertEquals(mapOf("lime" to 11_500), model.batteryRanges.value)
        assertEquals(setOf(ScooterProvider.Lime), model.staleProviders?.keys)

        // Passing the expiry clears nothing by itself.
        clock.advance(61.0)
        assertEquals(1, model.mapScooters.value.size)
        assertNotNull(model.selectedScooter)
        assertNull(model.loadIssue.value)
        assertEquals(mapOf("lime" to 11_500), model.batteryRanges.value)

        api.setFailure(ScooterAPIError.TimedOut())
        model.autoRefreshIfNeeded()
        val expired = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }

        assertTrue(expired)
        assertEquals(ScooterLoadIssue.OutOfDate(ScooterLoadFailure.Timeout, lastUpdate = generatedAt), model.loadIssue.value)
        assertTrue(model.mapScooters.value.isEmpty())
        assertNull(model.selectedScooterID.value)
        assertEquals(emptyMap<String, Int>(), model.batteryRanges.value)
        assertNull(model.staleProviders)
        assertEquals(generatedAt, model.lastUpdated.value)
        assertEquals(ScooterDockContent.OutOfDate(ScooterLoadFailure.Timeout, lastUpdate = generatedAt), model.dock)

        // The reason follows the latest attempt; the last update does not move.
        api.setFailure(ScooterAPIError.Offline())
        model.retryLoad()
        val stillOutOfDate = waitUntil {
            api.calls == 3 &&
                model.loadIssue.value == ScooterLoadIssue.OutOfDate(ScooterLoadFailure.Offline, lastUpdate = generatedAt) &&
                !model.isLoading.value
        }
        assertTrue(stillOutOfDate)

        api.setFailure(null)
        model.retryLoad()
        val recovered = waitUntil { api.calls == 4 && model.loadIssue.value == null && !model.isLoading.value }

        assertTrue(recovered)
        assertEquals(1, model.mapScooters.value.size)
        summaryOf(model.dock)
    }

    @Test
    fun responseIsNeverAnErrorBecauseOfItsOwnTimestamps() = runTest {
        val clock = TestClock()
        // Observed six minutes ago, so it arrives already past its own expiry.
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now.addingTimeInterval(-360.0), expiresIn = 300.0))
        val model = makeController(api, clock = clock)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        assertNull(model.loadIssue.value)
        assertEquals(1, model.mapScooters.value.size)
        val summary = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.UpdatedMinutesAgo(6), summary.status(at = clock.now))

        // The next attempt follows as soon as the gap between attempts allows.
        clock.advance(9.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(1, api.calls)

        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        val refreshed = waitUntil { api.calls == 2 && !model.isLoading.value }

        assertTrue(refreshed)
        assertEquals(2, api.calls)
        assertNull(model.loadIssue.value)
        assertEquals(1, model.mapScooters.value.size)
    }

    @Test
    fun automaticRefreshWaitsForTheIntervalOrTheApproachingExpiry() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        clock.advance(59.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(1, api.calls)

        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        val refreshedAfterInterval = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(refreshedAfterInterval)

        // Data that expires sooner is refreshed five seconds before it does.
        api.setResponse(timedResponse(generatedAt = clock.now, expiresIn = 40.0))
        model.refresh()
        val reloaded = waitUntil { api.calls == 3 && !model.isLoading.value }
        assertTrue(reloaded)

        clock.advance(34.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(3, api.calls)

        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        val refreshedBeforeExpiry = waitUntil { api.calls == 4 && !model.isLoading.value }
        assertTrue(refreshedBeforeExpiry)
    }

    @Test
    fun automaticRefreshPausesHalfAnHourAfterTheLastTouchUntilTheNext() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        // A refresh a minute while someone was there in the last half hour.
        for (minute in 1..29) {
            clock.advance(60.0)
            api.setResponse(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
            model.autoRefreshIfNeeded()
            val refreshed = waitUntil { api.calls == minute + 1 && !model.isLoading.value }
            assertTrue(refreshed)
        }
        assertFalse(model.isPausedForIdle.value)

        // Half an hour after the last touch the map stops asking, however long it stays open.
        clock.advance(60.0)
        model.autoRefreshIfNeeded()
        settle()
        assertTrue(model.isPausedForIdle.value)
        clock.advance(3 * 3600.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(30, api.calls)

        // The next touch refreshes at once, and the minute's refresh starts again.
        api.setResponse(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        model.noteInteraction()
        assertFalse(model.isPausedForIdle.value)
        val refreshedOnTouch = waitUntil { api.calls == 31 && !model.isLoading.value }
        assertTrue(refreshedOnTouch)
        clock.advance(60.0)
        api.setResponse(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        model.autoRefreshIfNeeded()
        val refreshedAfterTouch = waitUntil { api.calls == 32 && !model.isLoading.value }
        assertTrue(refreshedAfterTouch)

        // A touch while the map refreshes itself asks for nothing more.
        model.noteInteraction()
        settle()
        assertEquals(32, api.calls)
    }

    @Test
    fun returningToTheAppEndsThePause() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        clock.advance(31 * 60.0)
        model.autoRefreshIfNeeded()
        settle()
        assertTrue(model.isPausedForIdle.value)

        model.becameInactive()
        clock.advance(3600.0)
        model.becameActive()
        assertFalse(model.isPausedForIdle.value)
        val refreshedOnReturn = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(refreshedOnReturn)
    }

    @Test
    fun automaticRetriesKeepTenSecondsBetweenAttempts() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        api.setFailure(ScooterAPIError.HttpStatus(503))
        val model = makeController(api, clock = clock)
        model.refresh()
        val failed = waitUntil {
            api.calls == 1 && model.loadIssue.value == ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Unavailable) && !model.isLoading.value
        }
        assertTrue(failed)

        clock.advance(9.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(1, api.calls)

        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        val retried = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(retried)
    }

    /** A 429 asks for a minute: the map asked again every ten seconds and at every move, so the minute went on being refused. */
    @Test
    fun aRefusalIsWaitedOutByTheMapItselfAndAsItMoves() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        api.setFailure(ScooterAPIError.Refused(retryAfter = 60.0))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.loadIssue.value == ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Busy) })

        advanceTimeBy(30_000)
        runCurrent()
        assertEquals("not by itself", 1, api.calls)
        val bern = zurichRegion.copy(center = GeoPoint(latitude = 46.948, longitude = 7.4474))
        model.updateViewport(bern, zoom = 16)
        advanceTimeBy(29_000)
        runCurrent()
        assertEquals("nor as the map moves", 1, api.calls)

        // The minute over, the view the map moved to is asked for.
        api.setFailure(null)
        assertTrue(waitUntil { api.calls == 2 && model.loadIssue.value == null && model.lastUpdated.value != null })
        assertTrue(api.askedBounds.last().contains(latitude = 46.948, longitude = 7.4474))
    }

    @Test
    fun tryAgainAsksAtOnceAfterARefusal() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        api.setFailure(ScooterAPIError.Refused(retryAfter = 60.0))
        val model = makeController(api)
        model.refresh()
        assertTrue(waitUntil { api.calls == 1 && model.loadIssue.value != null && !model.isLoading.value })

        model.retryLoad()
        settle()
        assertEquals("the rider's own ask is made at once", 2, api.calls)
        // Refused again, it starts a wait of its own.
        advanceTimeBy(55_000)
        runCurrent()
        assertEquals(2, api.calls)
        advanceTimeBy(6_000)
        runCurrent()
        assertEquals(3, api.calls)
    }

    @Test
    fun refusalsThatNameNoWaitAreWaitedOutLongerEachTime() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        api.setFailure(ScooterAPIError.Refused())
        val model = makeController(api)
        model.refresh()
        assertTrue(waitUntil { api.calls == 1 && model.loadIssue.value != null })
        for ((seconds, calls) in listOf(19 to 1, 2 to 2, 37 to 2, 4 to 3, 75 to 3, 7 to 4)) {
            advanceTimeBy(seconds * 1_000L)
            runCurrent()
            assertEquals(calls, api.calls)
        }

        // An answer starts the count over: a move refused after it waits twenty seconds again, not five minutes.
        api.setFailure(null)
        model.retryLoad()
        assertTrue(waitUntil { api.calls == 5 && model.loadIssue.value == null })
        api.setFailure(ScooterAPIError.Refused())
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 6 && model.loadIssue.value != null })
        model.updateViewport(zurichRegion.copy(center = GeoPoint(latitude = 46.948, longitude = 7.4474)), zoom = 16)
        advanceTimeBy(19_000)
        runCurrent()
        assertEquals(6, api.calls)
        advanceTimeBy(2_000)
        runCurrent()
        assertEquals(7, api.calls)
    }

    @Test
    fun leavingStopsTheCompassAndReturningStartsItAgainOnlyOnceStarted() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse).apply { isHeadingAvailable = true }
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)

        // Before the screen first shows, a return asks nothing of the compass.
        model.becameInactive()
        model.becameActive()
        assertEquals(0, manager.headingStarts)

        model.start()
        assertEquals(1, manager.headingStarts)
        val stops = manager.headingStops
        model.becameInactive()
        assertEquals(stops + 1, manager.headingStops)
        model.becameActive()
        assertEquals(2, manager.headingStarts)
        // Already on, it is not asked for again.
        model.becameActive()
        assertEquals(2, manager.headingStarts)
        settle()
    }

    @Test
    fun returningToTheForegroundRefreshesAtOnceWhenARefreshIsDue() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        // Nothing refreshes while the app is in the background.
        model.becameInactive()
        clock.advance(61.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(1, api.calls)

        api.setFailure(ScooterAPIError.Offline())
        model.becameActive()
        val refreshedOnReturn = waitUntil { api.calls == 2 && !model.isLoading.value }

        assertTrue(refreshedOnReturn)
        assertEquals("The old data stays until it has expired", 1, model.mapScooters.value.size)

        // A return to the foreground does not wait for the gap between attempts.
        model.becameInactive()
        clock.advance(2.0)
        model.becameActive()
        val retriedOnReturn = waitUntil { api.calls == 3 && !model.isLoading.value }
        assertTrue(retriedOnReturn)

        // Nothing is due right after a successful load.
        api.setFailure(null)
        model.retryLoad()
        val recovered = waitUntil { api.calls == 4 && model.loadIssue.value == null && !model.isLoading.value }
        assertTrue(recovered)
        model.becameInactive()
        clock.advance(30.0)
        model.becameActive()
        settle()
        assertEquals(4, api.calls)
    }

    /** Zürich loaded, then a move to Bern three seconds later whose load fails. */
    private fun TestScope.bernFailed(api: StubScooterAPI, failure: ScooterAPIError = ScooterAPIError.Offline()): ScooterMapController {
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        advanceTimeBy(3_000)
        api.setFailure(failure)
        model.updateViewport(bernRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value })
        return model
    }

    /** The view before it had been loaded three seconds earlier: its refresh a minute later was all the map waited for. */
    @Test
    fun aViewThatFailedIsAskedForAgainAfterTheGapNotWithTheRefreshOfTheOneBefore() = runTest {
        val api = StubScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = bernFailed(api)

        advanceTimeBy(9_000)
        runCurrent()
        assertEquals(2, api.calls)
        api.setFailure(null)
        advanceTimeBy(1_500)
        runCurrent()
        assertEquals(3, api.calls)
        assertNull(model.loadIssue.value)
        assertTrue(api.askedBounds.last().contains(latitude = 46.948, longitude = 7.4474))
        // Loaded, its own refresh is a minute away again.
        advanceTimeBy(55_000)
        runCurrent()
        assertEquals(3, api.calls)
    }

    @Test
    fun returningToTheAppAsksAtOnceForTheViewThatFailed() = runTest {
        val api = StubScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = bernFailed(api)

        model.becameInactive()
        advanceTimeBy(30_000)
        runCurrent()
        assertEquals("nothing is asked for meanwhile", 2, api.calls)
        api.setFailure(null)
        model.becameActive()
        settle()
        assertEquals(3, api.calls)
        assertNull(model.loadIssue.value)
    }

    @Test
    fun onlineAgainWhatFailedIsAskedForAtOnce() = runTest {
        val api = StubScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = bernFailed(api)

        advanceTimeBy(1_000)
        api.setFailure(null)
        model.networkCameBack()
        settle()
        assertEquals(3, api.calls)
        assertNull(model.loadIssue.value)

        // With nothing failed, another network asks for nothing.
        advanceTimeBy(20_000)
        model.networkCameBack()
        settle()
        assertEquals(3, api.calls)
    }

    /** A phone leaving a Wi-Fi changes its network several times in a few seconds: one request, then the usual gap. */
    @Test
    fun aNetworkThatComesAndGoesIsAnsweredWithOneRequestAGap() = runTest {
        val api = StubScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = bernFailed(api)

        repeat(9) {
            model.networkCameBack()
            advanceTimeBy(1_000)
            runCurrent()
        }
        assertEquals("one in nine seconds", 3, api.calls)
        advanceTimeBy(1_500)
        runCurrent()
        assertEquals("then the gap's", 4, api.calls)

        // In the background it asks for nothing: the return does.
        model.becameInactive()
        advanceTimeBy(20_000)
        model.networkCameBack()
        settle()
        assertEquals(4, api.calls)
    }

    @Test
    fun aRequestSentBeforeTheNetworkChangedIsAskedForAgainAtOnceIfItFails() = runTest {
        val api = HeldScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = makeController(api)
        api.holdNextRequest()
        model.refresh()
        assertTrue(waitUntil { api.isHolding })
        model.networkCameBack()
        settle()
        assertEquals("it may still be answered", 1, api.callCount())

        api.holdNextRequest()
        api.release(failing = ScooterAPIError.Offline())
        assertTrue(waitUntil { api.isHolding })
        assertEquals(2, api.callCount())

        // The second was sent on the new network: failed too, it waits the gap out.
        api.release(failing = ScooterAPIError.Offline())
        advanceTimeBy(9_000)
        runCurrent()
        assertEquals(2, api.callCount())
        advanceTimeBy(1_500)
        runCurrent()
        assertEquals(3, api.callCount())
        assertNull(model.loadIssue.value)
    }

    @Test
    fun aRequestSentBeforeTheAppWasLeftIsAskedForAgainAtOnceIfItFailsOnTheReturn() = runTest {
        val api = HeldScooterAPI(timedResponse(generatedAt = TestClock().now, expiresIn = 300.0))
        val model = makeController(api)
        api.holdNextRequest()
        model.refresh()
        assertTrue(waitUntil { api.isHolding })
        model.becameInactive()
        advanceTimeBy(30_000)
        runCurrent()
        model.becameActive()
        settle()
        assertEquals("it may still be answered", 1, api.callCount())

        api.holdNextRequest()
        api.release(failing = ScooterAPIError.Offline())
        assertTrue(waitUntil { api.isHolding })
        assertEquals(2, api.callCount())
    }

    @Test
    fun anotherNetworkDoesNotCutShortTheWaitTheServerAskedFor() = runTest {
        for (failure in listOf(
            ScooterAPIError.Refused(retryAfter = 60.0),
            ScooterAPIError.ServerDown(ScooterMaintenance(retryAfter = 60.0)),
        )) {
            val api = StubScooterAPI(timedResponse(generatedAt = TestClock().now.plusMillis(currentTime), expiresIn = 300.0))
            val model = bernFailed(api, failure)
            advanceTimeBy(30_000)
            model.networkCameBack()
            settle()
            assertEquals("$failure", 2, api.calls)
            advanceTimeBy(31_000)
            runCurrent()
            assertEquals("$failure", 3, api.calls)
            model.becameInactive()
        }
    }

    @Test
    fun expiryWaitsForTheRequestInFlightBeforeAnythingIsCleared() = runTest {
        val clock = TestClock()
        val generatedAt = clock.now
        val api = HeldScooterAPI(timedResponse(generatedAt = generatedAt, expiresIn = 60.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.callCount() == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        api.holdNextRequest()
        clock.advance(56.0)
        model.autoRefreshIfNeeded()
        val inFlight = waitUntil { api.isHolding }
        assertTrue(inFlight)

        // The data expires while that request is still out: no second request, nothing cleared.
        clock.advance(5.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(2, api.callCount())
        assertEquals(1, model.mapScooters.value.size)
        assertNull(model.loadIssue.value)

        api.release(failing = ScooterAPIError.Offline())
        val cleared = waitUntil { api.callCount() == 2 && model.loadIssue.value != null && !model.isLoading.value }

        assertTrue(cleared)
        assertEquals(ScooterLoadIssue.OutOfDate(ScooterLoadFailure.Offline, lastUpdate = generatedAt), model.loadIssue.value)
        assertTrue(model.mapScooters.value.isEmpty())
    }

    @Test
    fun modelRetriesByItselfWhileActiveAndWaitsWhileInTheBackground() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter(id = "one", provider = "lime"))))
        api.setFailure(ScooterAPIError.TimedOut())
        val model = makeController(api, refreshPolicy = ScooterRefreshPolicy(minimumAttemptGap = 0.05))

        // Nothing nudges the model: it keeps trying on its own.
        model.refresh()
        val retried = waitUntil { api.calls >= 3 }
        assertTrue(retried)
        assertEquals(ScooterLoadIssue.FirstLoadFailed(ScooterLoadFailure.Timeout), model.loadIssue.value)

        // In the background it stops.
        model.becameInactive()
        settle()
        val callsInBackground = api.calls
        advanceTimeBy(200)
        runCurrent()
        val callsLater = api.calls
        assertEquals(callsInBackground, callsLater)

        // Back in the foreground it tries at once, and a success ends the retries.
        api.setFailure(null)
        model.becameActive()
        val recovered = waitUntil {
            api.calls == callsLater + 1 &&
                model.loadIssue.value == null && model.lastUpdated.value != null && !model.isLoading.value
        }
        assertTrue(recovered)
        assertEquals(1, model.mapScooters.value.size)
        val callsAfterRecovery = api.calls
        assertEquals(callsLater + 1, callsAfterRecovery)
        advanceTimeBy(200)
        runCurrent()
        assertEquals(callsAfterRecovery, api.calls)
    }

    @Test
    fun parkingExpiresOnItsOwnScheduleWhileScootersStay() = runTest {
        val clock = TestClock()
        val bay = ScooterParking(
            id = "bay", provider = "lime", name = "Bay",
            latitude = 47.3769, longitude = 8.5417, mandatory = true,
        )
        val api = StubScooterAPI(
            timedResponse(generatedAt = clock.now, expiresIn = 60.0, parking = listOf(bay), parkingExpiresIn = 120.0),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        model.selectParking(bay.id)
        assertEquals(bay, model.selectedParking)

        clock.advance(119.0)
        model.expireParkingIfNeeded()
        assertEquals(listOf(bay), model.parking.value)
        assertEquals(1, model.mapScooters.value.size)

        clock.advance(2.0)
        model.expireParkingIfNeeded()
        assertTrue(model.parking.value.isEmpty())
        assertNull(model.selectedParkingID.value)
        assertEquals(1, model.mapScooters.value.size)
        assertNull(model.loadIssue.value)
    }

    @Test
    fun aPhoneClockTwentyMinutesFastNeitherExpiresNorAgesFreshData() = runTest {
        assertServerTimesFollowTheServersClock(clockOffset = 1_200.0)
    }

    @Test
    fun aPhoneClockTwentyMinutesSlowStillExpiresDataWhenTheServerSays() = runTest {
        assertServerTimesFollowTheServersClock(clockOffset = -1_200.0)
    }

    /**
     * The phone's clock is `clockOffset` ahead of the server's. By the server's clock the response was just
     * generated, its scooters expire in ten minutes and its bays in three, and that is what the phone keeps to.
     */
    private fun TestScope.assertServerTimesFollowTheServersClock(clockOffset: Double) {
        val clock = TestClock()
        val receivedAt = clock.now
        val bay = ScooterParking(
            id = "bay", provider = "lime", name = "Bay",
            latitude = 47.3769, longitude = 8.5417, mandatory = true,
        )
        val api = StubScooterAPI(
            timedResponse(
                generatedAt = receivedAt.addingTimeInterval(-clockOffset), expiresIn = 600.0,
                parking = listOf(bay), parkingExpiresIn = 180.0, clockOffset = clockOffset,
            ),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(zurichRegion, zoom = 16)
        // At once, instead of the map's fetch, which first waits 180 ms.
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        // Just generated: the bays stay and the dock reads Live.
        assertEquals(listOf(bay), model.parking.value)
        assertEquals(receivedAt, model.lastUpdated.value)
        val summary = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Live, summary.status(at = clock.now))

        // The next request waits for the server's minute, not the ten seconds between retries.
        clock.advance(59.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(1, api.calls)
        clock.advance(1.0)
        model.autoRefreshIfNeeded()
        val refreshed = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(refreshed)

        // A failed refresh keeps the scooters while the server still has them fresh.
        api.setFailure(ScooterAPIError.Offline())
        clock.advance(60.0)
        model.autoRefreshIfNeeded()
        val failed = waitUntil { api.calls == 3 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(failed)
        assertEquals(ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Offline, showing = receivedAt), model.loadIssue.value)
        assertEquals(1, model.mapScooters.value.size)

        // The bays go when the server said they would.
        clock.advance(59.0)
        model.expireParkingIfNeeded()
        assertEquals(listOf(bay), model.parking.value)
        clock.advance(2.0)
        model.expireParkingIfNeeded()
        assertTrue(model.parking.value.isEmpty())

        // So do the scooters, once a refresh after their expiry fails as well.
        clock.advance(420.0)
        model.autoRefreshIfNeeded()
        val expired = waitUntil {
            api.calls == 4 &&
                model.loadIssue.value == ScooterLoadIssue.OutOfDate(ScooterLoadFailure.Offline, lastUpdate = receivedAt) &&
                !model.isLoading.value
        }
        assertTrue(expired)
        assertTrue(model.mapScooters.value.isEmpty())
    }

    // Provider health and the dock.

    @Test
    fun skiensWinterNoticeGivesWayWhenRydeBringsItsScootersBackInMarch() = runTest {
        val clock = TestClock()
        clock.now = date("2027-03-20T12:00:00Z")
        fun response(vehicles: List<Scooter>): ScooterResponse = ScooterResponse(
            vehicles = vehicles,
            meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), generatedAt = iso(clock.now),
                refreshAfterSeconds = 60, expiresAt = iso(clock.now.addingTimeInterval(300.0)),
            ),
        )
        val api = StubScooterAPI(response(emptyList()))
        val model = makeController(api, clock = clock)
        model.updateViewport(MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        // Still in its pause, with nothing in view: since 15 December, until the streets are clear.
        val season = ScooterSeasonalPause.Active(city = "Skien", back = ScooterSeasonalPause.Return.Clear(from = "12-15"))
        assertEquals(listOf(ScooterDockNotice.Season(season)), model.dockNotices)

        // Ryde's scooters are back, even with Ryde filtered out: the notice gives way.
        api.setResponse(response(listOf(scooter(id = "ryde", provider = "ryde", latitude = 59.2075, longitude = 9.6107))))
        model.refresh()
        val back = waitUntil { api.calls == 2 && model.mapScooters.value.isNotEmpty() && !model.isLoading.value }
        assertTrue(back)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
        model.toggle(Ryde)
        assertEquals(0, model.visibleCount)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
    }

    @Test
    fun aTownWhooshClosedIsOffSeasonUntilItsScootersAreBackButNotAlmatyWhereJetRuns() = runTest {
        val clock = TestClock()
        clock.now = date("2026-10-28T09:00:00Z")
        fun response(vehicles: List<Scooter>, seasonOver: Set<String>): ScooterResponse = ScooterResponse(
            vehicles = vehicles,
            meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), generatedAt = iso(clock.now),
                refreshAfterSeconds = 60, expiresAt = iso(clock.now.addingTimeInterval(300.0)),
                seasonOver = seasonOver,
            ),
        )
        // Whoosh closed these three on 24 October 2026: the answers name its feed in each.
        val towns = listOf(
            Triple("Astana", "kazakhstan:whoosh_kz_nqz", GeoPoint(51.143975, 71.43581)),
            Triple("Zapopan", "mexico:whoosh_mx_zap", GeoPoint(20.721331, -103.391882)),
            Triple("Almaty", "kazakhstan:whoosh_kz_ala", GeoPoint(43.298812, 76.939435)),
        )
        for ((city, feed, center) in towns) {
            val api = StubScooterAPI(response(emptyList(), seasonOver = setOf(feed)))
            val model = makeController(api, clock = clock)
            model.updateViewport(MapRegion(center, latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
            val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
            assertTrue(city, loaded)
            if (city == "Almaty") {
                // Jet runs there besides Whoosh.
                assertEquals(city, emptyList<ScooterDockNotice>(), model.dockNotices)
                continue
            }
            assertEquals(
                city,
                listOf(ScooterDockNotice.Season(ScooterSeasonalPause.Active(city = city, back = ScooterSeasonalPause.Return.SeasonOver))),
                model.dockNotices,
            )

            // A scooter in view, even filtered out: the notice gives way.
            val whoosh = scooter(id = "whoosh", provider = "whoosh", latitude = center.latitude, longitude = center.longitude)
            api.setResponse(response(listOf(whoosh), seasonOver = setOf(feed)))
            model.refresh()
            val back = waitUntil { api.calls == 2 && model.mapScooters.value.isNotEmpty() && !model.isLoading.value }
            assertTrue(city, back)
            assertEquals(city, emptyList<ScooterDockNotice>(), model.dockNotices)
            model.toggle(Whoosh)
            assertEquals(city, 0, model.visibleCount)
            assertEquals(city, emptyList<ScooterDockNotice>(), model.dockNotices)
        }
    }

    @Test
    fun downProvidersAreNamedOnlyWhereTheyOperateAndLeadTheChips() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "voi", provider = "voi"),
                    scooter(id = "lime-one", provider = "lime"),
                    scooter(id = "lime-two", provider = "lime"),
                ),
                meta = ScooterResponseMetadata(
                    partial = true,
                    failedSources = listOf("bird_zurich", "pony_fr_angers", "city-overview"),
                ),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertEquals(ScooterProviderHealth(downProviders = listOf(Bird), hasUnknownFailures = true), model.providerHealth)
        assertEquals(listOf(ScooterDockNotice.ProvidersDown(listOf(Bird))), model.dockNotices)

        val chips = model.dockChips
        assertEquals(listOf(Bird, Lime, Voi), chips.take(3).map { it.provider })
        assertEquals(listOf(Bolt, Dott, Hopp, Publibike), chips.drop(3).map { it.provider })
        assertEquals(listOf(Bird), chips.filter { it.isDown }.map { it.provider })
        assertEquals(0, chips[0].count)
        assertFalse(chips[0].downLabel.isEmpty())
        assertEquals(2, chips[1].count)

        // A chip that is down is never drawn as selected.
        model.showProviders(setOf(Bird, Lime))
        assertEquals(listOf(Lime), model.dockChips.filter { it.isSelected }.map { it.provider })
        assertEquals(listOf(Bird, Lime), model.dockChips.filter { it.isEnabled }.map { it.provider })

        // The filter sheet lists the same providers in catalogue order.
        assertEquals(model.availableProviders, model.filterProviders.map { it.provider })
        assertEquals(listOf(Bird), model.filterProviders.filter { it.isDown }.map { it.provider })
        assertEquals(listOf(Bird, Lime), model.filterProviders.filter { it.isEnabled }.map { it.provider })
    }

    /** Where one provider is the only one, the server answers its outage with an empty list and the failed feed, not with an error of its own. */
    @Test
    fun theOnlyProviderOfACityBeingDownIsNamedInsteadOfBlamingScooters() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("france:dott_fr_lyon")),
            ),
        )
        val model = makeController(api)
        val lyon = MapRegion(GeoPoint(45.7578, 4.832), latitudeDelta = 0.01, longitudeDelta = 0.01)
        model.updateViewport(lyon, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertEquals(listOf(Dott), model.availableProviders)
        assertNull(model.loadIssue.value)
        val summary = summaryOf(model.dock)
        assertEquals(0, summary.count)
        assertNull(summary.refreshFailure)
        assertEquals(listOf(ScooterDockNotice.ProvidersDown(listOf(Dott))), summary.notices)
        assertEquals(listOf(Dott), summary.chips.map { it.provider })
        assertEquals(listOf(true), summary.chips.map { it.isDown })
        assertEquals(listOf(true), model.filterProviders.map { it.isDown })
        // The notice alone explains the empty map: no "Live", and no hint to look elsewhere.
        assertTrue(summary.everyProviderDown)
        assertNull(summary.status())
        assertNull(summary.hint)
    }

    @Test
    fun providerWithAFailedFeedAndScootersInViewIsNotReportedAsDown() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime", battery = 40)),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("national:lime_winterthur")),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
        assertTrue(model.dockChips.all { !it.isDown })
        assertEquals(Lime, model.dockChips.firstOrNull()?.provider)

        // The rider's own filters hide Lime's scooter; they do not make Lime look down.
        model.setMinimumRange(4_828)
        model.showProviders(setOf(Voi))
        assertEquals(0, model.count(Lime))
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
        assertTrue(model.filterProviders.all { !it.isDown })
    }

    @Test
    fun cityTotalsNameNoProviderAsDown() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "city:ch:zurich", latitude = 47.38, longitude = 8.54,
                        count = 100, providers = mapOf("lime" to 100), city = "Zürich",
                    ),
                ),
                meta = ScooterResponseMetadata(
                    partial = true,
                    failedSources = listOf("national:bird_zurich", "france:dott_fr_lyon", "city-overview"),
                    mode = "clusters", zoom = 8, overview = true, refreshAfterSeconds = 3_600,
                ),
            ),
        )
        val model = makeController(api)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        // Bird operates in view and shows nothing, yet one failed city feed says little about a country.
        assertTrue(Bird in model.availableProviders)
        assertEquals(0, model.count(Bird))
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
        assertTrue(model.dockChips.all { !it.isDown })
        assertTrue(model.filterProviders.all { !it.isDown })
        val summary = summaryOf(model.dock)
        assertEquals(emptyList<ScooterDockNotice>(), summary.notices)
    }

    /** The notice and the dashed chip left at each move and came back with the answer. */
    @Test
    fun aProviderThatIsDownStaysNamedWhileTheAnswerNearbyLoads() = runTest {
        val api = HeldScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "lime", provider = "lime", latitude = 47.3800),
                    // In view before the move and not after it.
                    scooter(id = "voi", provider = "voi", latitude = 47.3725),
                ),
                // One of Voi's feeds failed as well, though it has a scooter here.
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("national:bird_zurich", "national:voi_zurich")),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.callCount() == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf(Bird), model.providerHealth.downProviders)

        // North, past the quarter of a screen asked for around the view.
        api.holdNextRequest()
        model.updateViewport(MapRegion(GeoPoint(47.3829, 8.5417), latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
        assertTrue(waitUntil { api.isHolding })
        assertFalse(model.viewportIsLoaded)
        // Bird is still named, and Voi, whose scooter has just left the view, is not.
        assertEquals(listOf(Bird), model.providerHealth.downProviders)
        assertEquals(listOf(ScooterDockNotice.ProvidersDown(listOf(Bird))), model.dockNotices)
        assertEquals(listOf(Bird), model.dockChips.filter { it.isDown }.map { it.provider })

        api.release()
        assertTrue(waitUntil { !model.isLoading.value })
    }

    @Test
    fun providersAreNotReportedAsDownWhereTheDataHasNotLoadedYet() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime")),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("national:bird_zurich")),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(listOf(Bird), model.providerHealth.downProviders)

        // Bern is covered too, but what failed around Zürich says nothing about it.
        model.setViewport(GeoBounds(south = 46.94, west = 7.43, north = 46.96, east = 7.46))
        assertTrue(Bird in model.availableProviders)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertTrue(model.dockChips.all { !it.isDown })
    }

    @Test
    fun noProviderIsNamedAsDownWhereTheServerLeftOutShortRanges() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "13:4290:2868", latitude = 47.3769, longitude = 8.5417,
                        count = 40, providers = mapOf("lime" to 40),
                    ),
                ),
                meta = ScooterResponseMetadata(
                    partial = true,
                    failedSources = listOf("national:bird_zurich", "city-overview"), mode = "clusters", zoom = 13,
                ),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 13)
        var loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        // Clusters count every scooter: Bird has none here, so it is down.
        assertEquals(ScooterProviderHealth(downProviders = listOf(Bird), hasUnknownFailures = true), model.providerHealth)

        // With a minimum, the server leaves the scooters under it out of the clusters,
        // which can no longer tell an absent provider from one whose scooters go less far.
        model.setMinimumRange(4_828)
        loaded = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(4_828, api.lastMinimumRange)
        assertEquals(ScooterProviderHealth.healthy, model.providerHealth)
        assertEquals(emptyList<ScooterDockNotice>(), model.dockNotices)
        assertTrue(model.dockChips.all { !it.isDown })
        assertTrue(model.filterProviders.all { !it.isDown })

        // At street level the app applies the minimum itself, so it knows again.
        api.setResponse(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime", battery = 40)),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("national:bird_zurich")),
            ),
        )
        model.updateViewport(zurichRegion, zoom = 16)
        loaded = waitUntil { api.calls == 3 && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(0, api.lastMinimumRange)
        assertEquals(0, model.count(Lime))
        assertEquals(listOf(Bird), model.providerHealth.downProviders)
        assertEquals(listOf(Bird), model.dockChips.filter { it.isDown }.map { it.provider })
    }

    @Test
    fun dockCountsScootersNearbyWhileTheOriginIsOnScreen() = runTest {
        val origin = GeoPoint(47.3769, 8.5417)
        val model = loadedController(vehicles = listOf(scooter(id = "one", provider = "lime")), origin = origin)
        val lastUpdated = unwrap(model.lastUpdated.value)

        val nearby = summaryOf(model.dock)
        assertEquals(1, nearby.count)
        assertEquals(ScooterCountContext.Nearby, nearby.countContext)
        assertEquals(localized("scooter nearby"), nearby.countLabel)
        assertEquals(ScooterDockStatus.Live, nearby.status(at = lastUpdated.addingTimeInterval(30.0)))
        assertNull(nearby.hint)
        assertFalse(nearby.showsTryAgain)

        // A chosen place takes over as the origin, and this one is off screen.
        model.focusOnAddress(MapDestination(title = "Berlin", point = GeoPoint(52.52, 13.405)))
        val elsewhere = summaryOf(model.dock)
        assertEquals(ScooterCountContext.OnThisMap, elsewhere.countContext)
        assertEquals(localized("scooter on this map"), elsewhere.countLabel)

        model.clearAddressSearch()
        val nearbyAgain = summaryOf(model.dock)
        assertEquals(ScooterCountContext.Nearby, nearbyAgain.countContext)

        model.setUserLocation(null)
        val withoutOrigin = summaryOf(model.dock)
        assertEquals(ScooterCountContext.OnThisMap, withoutOrigin.countContext)
    }

    @Test
    fun cityTotalsShowTheirOwnStatusAndHint() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "city:ch:zurich", latitude = 47.38, longitude = 8.54,
                        count = 100, providers = mapOf("lime" to 80, "bird" to 20), city = "Zürich",
                    ),
                ),
                meta = ScooterResponseMetadata(
                    partial = false, failedSources = emptyList(),
                    mode = "clusters", zoom = 8, overview = true, refreshAfterSeconds = 3_600,
                ),
            ),
        )
        val model = makeController(api)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        val summary = summaryOf(model.dock)
        assertEquals(100, summary.count)
        assertEquals(ScooterDockStatus.CityTotals, summary.status(at = distantFuture))
        assertEquals(ScooterDockHint.TapCity, summary.hint)
        assertEquals(listOf(Lime, Bird), summary.chips.take(2).map { it.provider })
    }

    @Test
    fun delayedCityTotalsSayTheyAreDelayed() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "city:ch:zurich", latitude = 47.38, longitude = 8.54,
                        count = 100, providers = mapOf("lime" to 100), city = "Zürich",
                    ),
                ),
                meta = ScooterResponseMetadata(
                    partial = false, stale = true, failedSources = emptyList(),
                    mode = "clusters", zoom = 8, overview = true, refreshAfterSeconds = 3_600,
                ),
            ),
        )
        val model = makeController(api)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        val lastUpdated = unwrap(model.lastUpdated.value)
        val summary = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Delayed(showing = lastUpdated), summary.status(at = distantFuture))
        assertEquals(ScooterDockHint.TapCity, summary.hint)
    }

    @Test
    fun delayedDataSaysWhichTimeItShows() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "one", provider = "lime")),
                meta = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList()),
            ),
        )
        val model = makeController(api)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        val lastUpdated = unwrap(model.lastUpdated.value)
        val summary = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Live, summary.status(at = lastUpdated))
        assertEquals(
            ScooterDockStatus.Delayed(showing = lastUpdated),
            summary.status(at = lastUpdated.addingTimeInterval(ScooterDockStatus.delayedAfter)),
        )
        assertFalse(summary.showsTryAgain)
    }

    @Test
    fun delayedDataNamesTheOneAppLateFromItsOwnTime() = runTest {
        val clock = TestClock()
        val now = clock.now
        val limeSeenAt = now.addingTimeInterval(-720.0)
        val voiSeenAt = now.addingTimeInterval(-60.0)
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "one", provider = "lime"), scooter(id = "two", provider = "voi")),
                meta = ScooterResponseMetadata(
                    partial = false, stale = true, failedSources = emptyList(), generatedAt = iso(limeSeenAt),
                    // Lime's positions 12 minutes old; Voi's, collected again, a minute old. An app this build does
                    // not know and a time that cannot be read are left out.
                    staleProviders = mapOf(
                        "lime" to iso(limeSeenAt),
                        "voi" to iso(voiSeenAt),
                        "newapp" to iso(now.addingTimeInterval(-1_200.0)),
                        "bolt" to "yesterday",
                    ),
                ),
            ),
        )
        val model = makeController(api, clock = clock)

        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        assertEquals(mapOf(Lime to limeSeenAt, Voi to voiSeenAt), model.staleApps)
        val lime = ScooterDockStatus.Delayed(showing = limeSeenAt, provider = Lime)
        assertEquals(lime, summaryOf(model.dock).status(at = now))
        assertEquals("Lime data delayed · showing ${ScooterDockStatus.clockTime(limeSeenAt)}", lime.text)
        // The line above an open card says the same, and is no warning.
        model.selectScooter(model.mapScooters.value.first { it.provider == "voi" }.id)
        assertEquals(lime, model.cardStatus)
        assertFalse(lime.isWarning)
        model.selectScooter(null)

        // Four minutes on, Voi's are late too: the data is, from the older's time.
        clock.advance(240.0)
        assertEquals(ScooterDockStatus.Delayed(showing = limeSeenAt), summaryOf(model.dock).status(at = clock.now))

        // With Lime switched off, Voi alone is late, and named. Before it was, only the app switched off was late:
        // nothing shown is delayed, and the age of the data says enough.
        model.toggle(Lime)
        assertEquals(mapOf(Voi to voiSeenAt), model.staleApps)
        assertEquals(ScooterDockStatus.Delayed(showing = voiSeenAt, provider = Voi), summaryOf(model.dock).status(at = clock.now))
        assertEquals(ScooterDockStatus.UpdatedMinutesAgo(12), summaryOf(model.dock).status(at = now))
    }

    @Test
    fun outsideCoverageOffersTheThreeClosestCities() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api)

        model.updateViewport(lungernRegion, zoom = 14)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }

        assertTrue(loaded)
        assertTrue(model.availableProviders.isEmpty())
        val cities = (model.dock as? ScooterDockContent.OutsideCoverage)?.cities
            ?: throw AssertionError("Expected the outside-coverage card, got ${model.dock}")
        assertEquals(listOf("Bern", "Wädenswil", "Zürich"), cities.map { it.city.name })
        assertEquals(listOf(57, 64, 73), cities.map { (it.distanceMeters / 1_000).roundToInt() })
        assertEquals(cities, model.closestCities)

        // A chip flies to the city and makes it the place, so walking times
        // start there and not at the place without scooter data.
        model.focusOnCity(cities[1].city)
        assertEquals(cities[1].city.center, model.focusRequest.value?.point)
        assertEquals(cities[1].city.destination, model.searchedDestination.value)
        assertEquals(cities[1].city.destination, model.recentPlace.value)
    }

    @Test
    fun filtersThatHideEverythingReportWhatIsHidden() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "lime-low", provider = "lime", battery = 40),
                    scooter(id = "lime-high", provider = "lime", battery = 90),
                    scooter(id = "bird", provider = "bird", battery = 70),
                ),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(ScooterFiltering.showResultsTitle(count = 3), model.showResultsTitle)

        model.showProviders(setOf(Voi))
        assertEquals(
            ScooterDockContent.FiltersHideEverything(ScooterFilterSummary(hiddenCount = 3, providers = listOf(Voi))),
            model.dock,
        )

        // Bird's 70% of a full battery's 10 km does not reach 5 mi.
        model.showProviders(setOf(Bird))
        model.setMinimumRange(8_047)
        val summary = (model.dock as? ScooterDockContent.FiltersHideEverything)?.summary
            ?: throw AssertionError("Expected the hidden-by-filters card, got ${model.dock}")
        assertEquals(ScooterFilterSummary(hiddenCount = 3, providers = listOf(Bird), minimumRange = 8_047), summary)
        assertEquals(2, summary.parts.size)
        assertEquals(ScooterFiltering.showResultsTitle(count = 0), model.showResultsTitle)

        model.resetFilters()
        val all = summaryOf(model.dock)
        assertEquals(3, all.count)
        assertNull(all.hint)

        // A list the server cut short cannot say how many scooters are here.
        api.setResponse(
            ScooterResponse(
                vehicles = listOf(scooter(id = "lime", provider = "lime")),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true, totalVehicles = 4_000),
            ),
        )
        model.refresh()
        val reloaded = waitUntil { api.calls == 2 && model.responseMetadata.value?.truncated == true && !model.isLoading.value }
        assertTrue(reloaded)
        model.showProviders(setOf(Voi))
        assertEquals(
            ScooterDockContent.FiltersHideEverything(ScooterFilterSummary(hiddenCount = null, providers = listOf(Voi))),
            model.dock,
        )
    }

    /** A minimum range left from the autumn said "No scooters match your filters here" where there are none. */
    @Test
    fun aRangeLeftFromTheAutumnDoesNotHideThatTheTownIsOffSeason() = runTest {
        val clock = TestClock()
        clock.now = date("2027-01-20T12:00:00Z")
        val meta = ScooterResponseMetadata(
            partial = false, failedSources = emptyList(), generatedAt = iso(clock.now),
            refreshAfterSeconds = 60, expiresAt = iso(clock.now.addingTimeInterval(300.0)), mode = "clusters", zoom = 13,
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = meta))
        val model = makeController(api, clock = clock)
        model.setMinimumRange(5_000)
        model.updateViewport(MapRegion(GeoPoint(59.2075, 9.6107), latitudeDelta = 0.05, longitudeDelta = 0.05), zoom = 13)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })

        val season = ScooterSeasonalPause.Active(city = "Skien", back = ScooterSeasonalPause.Return.Clear(from = "12-15"))
        assertEquals(listOf(ScooterDockNotice.Season(season)), model.dockNotices)
        assertTrue("${model.dock}", model.dock is ScooterDockContent.Summary)
    }

    @Test
    fun clusteredRangeFilterCannotCountWhatItHides() = runTest {
        val cluster = ScooterCluster(
            id = "12:1:1", latitude = 47.3769, longitude = 8.5417,
            count = 10, providers = mapOf("lime" to 10),
        )
        val meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 12)
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), clusters = listOf(cluster), meta = meta))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 12)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(10, model.visibleCount)

        // Only the provider filter is active, so every scooter here is known.
        model.showProviders(setOf(Voi))
        assertEquals(
            ScooterDockContent.FiltersHideEverything(ScooterFilterSummary(hiddenCount = 10, providers = listOf(Voi))),
            model.dock,
        )
        model.showAllProviders()

        api.setResponse(ScooterResponse(vehicles = emptyList(), meta = meta))
        model.setMinimumRange(12_875)
        val filtered = waitUntil { api.calls == 2 && !model.isLoading.value }

        assertTrue(filtered)
        val summary = ScooterFilterSummary(hiddenCount = null, providers = emptyList(), minimumRange = 12_875)
        assertEquals(ScooterDockContent.FiltersHideEverything(summary), model.dock)
        assertEquals(localized("No scooters match your filters here"), summary.title)
        assertEquals(localized("Show all"), summary.showAllTitle)
    }

    @Test
    fun emptyCoveredAreaSaysSoOnlyOnceItsDataHasLoaded() = runTest {
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        val empty = summaryOf(model.dock)
        assertEquals(0, empty.count)
        assertEquals(ScooterDockHint.EmptyArea, empty.hint)
        assertEquals(ScooterCountContext.OnThisMap, empty.countContext)
        assertFalse(empty.chips.isEmpty())

        // Filters that would hide nothing here are not blamed for the empty map.
        model.showProviders(setOf(Voi))
        val filtered = summaryOf(model.dock)
        assertEquals(ScooterDockHint.EmptyArea, filtered.hint)
        model.showAllProviders()

        // Another covered area whose data has not arrived yet has no count to show.
        model.setViewport(GeoBounds(south = 46.94, west = 7.43, north = 46.96, east = 7.46))
        assertEquals(ScooterDockContent.Finding(chips = model.dockChips), model.dock)
        assertFalse(model.dockChips.isEmpty())
    }

    @Test
    fun selectingAParkingBayAndAScooterAreMutuallyExclusive() = runTest {
        val bay = ScooterParking(
            id = "lime:bay", provider = "lime", name = "Bay",
            latitude = 47.3769, longitude = 8.5417, mandatory = false,
        )
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked), parking = listOf(bay)))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        model.selectScooter(parked.id)
        assertEquals(ScooterDockContent.Scooter(parked), model.dock)

        model.selectParking(bay.id)
        assertNull(model.selectedScooterID.value)
        assertEquals(bay, model.selectedParking)
        assertEquals(ScooterDockContent.Parking(bay), model.dock)

        model.selectScooter(parked.id)
        assertNull(model.selectedParkingID.value)
        assertEquals(ScooterDockContent.Scooter(parked), model.dock)

        model.selectParking(bay.id)
        model.clearSelection()
        assertNull(model.selectedParkingID.value)
        assertNull(model.selectedScooterID.value)
        summaryOf(model.dock)

        // Without an origin the card shows the name alone.
        assertEquals(bay.name, model.parkingSubtitle(bay))
        assertNull(model.approximateWalkingMinutes(bay))
        model.setUserLocation(GeoPoint(47.3779, 8.5417))
        assertEquals(2, model.approximateWalkingMinutes(bay))
        assertTrue(model.parkingSubtitle(bay).startsWith(bay.name))
        assertNotEquals(bay.name, model.parkingSubtitle(bay))

        // A bay that leaves the map is no longer selected.
        model.selectParking(bay.id)
        model.toggle(Lime)
        assertNull(model.selectedParkingID.value)
        assertNull(model.selectedParking)
    }

    @Test
    fun walkingTimesNameTheSearchedPlaceTheyStartFrom() = runTest {
        val bay = ScooterParking(
            id = "lime:bay", provider = "lime", name = "Bay",
            latitude = 47.3769, longitude = 8.5417, mandatory = false,
        )
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked), parking = listOf(bay)))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertNull("No origin, no walking time", model.walkingSummary(parked))

        val origin = GeoPoint(47.3779, 8.5417)
        model.setUserLocation(origin)
        val distance = unwrap(model.formattedDistance(parked))
        assertEquals(
            stringFormat(localized("≈%1\$lld min walk · %2\$@"), 2L, distance),
            model.walkingSummary(parked),
        )

        // A searched place wins over the user's location and is named.
        val place = MapDestination(title = "Zürich HB", point = origin)
        model.setSearchedDestination(place)
        assertEquals(
            stringFormat(localized("≈%1\$lld min walk from %2\$@ · %3\$@"), 2L, "Zürich HB", distance),
            model.walkingSummary(parked),
        )
        assertEquals(
            stringFormat(
                localized("%1\$@ · %2\$@"),
                bay.name,
                stringFormat(localized("≈%1\$lld min walk from %2\$@"), 2L, "Zürich HB"),
            ),
            model.parkingSubtitle(bay),
        )

        model.clearAddressSearch()
        assertEquals(
            stringFormat(localized("≈%1\$lld min walk · %2\$@"), 2L, distance),
            model.walkingSummary(parked),
        )
    }

    @Test
    fun namesWrittenRightToLeftAreSetApartFromTheWalkAroundThem() = runTest {
        val bay = ScooterParking(
            id = "lime:bay", provider = "lime", name = "נחלת בנימין 105",
            latitude = 47.3769, longitude = 8.5417, mandatory = false,
        )
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked), parking = listOf(bay)))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        model.setSearchedDestination(MapDestination(title = "שדרות רוטשילד 22", point = GeoPoint(47.3779, 8.5417)))
        val distance = unwrap(model.formattedDistance(parked))
        val place = "\u2068שדרות רוטשילד 22\u2069"
        assertEquals(
            stringFormat(localized("≈%1\$lld min walk from %2\$@ · %3\$@"), 2L, place, distance),
            model.walkingSummary(parked),
        )
        assertEquals(
            stringFormat(
                localized("%1\$@ · %2\$@"),
                "\u2068נחלת בנימין 105\u2069",
                stringFormat(localized("≈%1\$lld min walk from %2\$@"), 2L, place),
            ),
            model.parkingSubtitle(bay),
        )
        // Names written left to right are left as they are.
        assertEquals("Zürich HB", "Zürich HB".isolated)
        assertEquals("Θεσσαλονίκη", "Θεσσαλονίκη".isolated)
        assertEquals("\u2068دبي مول\u2069", "دبي مول".isolated)
    }

    @Test
    fun theCardHeaderCentresTheScooterWithoutChangingTheZoom() = runTest {
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked)))
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        model.focusOnScooter(parked)

        val request = unwrap(model.focusRequest.value)
        assertEquals(parked.coordinate, request.point)
        assertTrue(request.keepsZoom)
        assertEquals(parked.id, model.selectedScooterID.value)
        assertFalse(MapFocusRequest(point = request.point, token = 1).keepsZoom)
        assertFalse(MapFocusRequest.city(request.point, token = 1).keepsZoom)
    }

    @Test
    fun aCardReportsAFailedRefreshOrDelayedDataAndNothingWhenHealthy() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(timedResponse(generatedAt = clock.now, expiresIn = 300.0))
        val model = makeController(api, clock = clock)
        model.refresh()
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        val shownAt = unwrap(model.lastUpdated.value)
        model.selectScooter(unwrap(model.mapScooters.value.firstOrNull()?.id))
        assertNull(model.cardStatus)

        api.setFailure(ScooterAPIError.Offline())
        model.retryLoad()
        val failed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(failed)
        assertNotNull("The card stays open over data that is still valid", model.selectedScooter)
        assertEquals(ScooterDockStatus.Offline(showing = shownAt), model.cardStatus)

        api.setFailure(ScooterAPIError.HttpStatus(503))
        model.retryLoad()
        val failedAgain = waitUntil {
            api.calls == 3 &&
                model.loadIssue.value == ScooterLoadIssue.RefreshFailed(ScooterLoadFailure.Unavailable, showing = shownAt) &&
                !model.isLoading.value
        }
        assertTrue(failedAgain)
        assertEquals(ScooterDockStatus.RefreshFailed(showing = shownAt), model.cardStatus)

        api.setFailure(null)
        api.setResponse(
            ScooterResponse(
                vehicles = listOf(scooter(id = "one", provider = "lime")),
                meta = ScooterResponseMetadata(partial = false, stale = true, failedSources = emptyList()),
            ),
        )
        model.retryLoad()
        val delayed = waitUntil { api.calls == 4 && model.loadIssue.value == null && !model.isLoading.value }
        assertTrue(delayed)
        val delayedAt = unwrap(model.lastUpdated.value)
        assertNull("Stale data is not called delayed while it is recent", model.cardStatus)
        clock.advance(ScooterDockStatus.delayedAfter)
        assertEquals(ScooterDockStatus.Delayed(showing = delayedAt), model.cardStatus)
    }

    @Test
    fun aCardThatOpensInTheDockIsAnnouncedAndTheCountIsNot() = runTest {
        val clock = TestClock()
        val bay = ScooterParking(
            id = "dott:bay", provider = "dott", name = "Rue Faidherbe",
            latitude = 47.3769, longitude = 8.5417, mandatory = true,
        )
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(parked),
                meta = ScooterResponseMetadata(
                    partial = false,
                    failedSources = emptyList(),
                    generatedAt = iso(clock.now),
                    expiresAt = iso(clock.now.addingTimeInterval(300.0)),
                ),
                parking = listOf(bay),
            ),
        )
        val model = makeController(api, clock = clock)
        assertNull("Finding scooters", model.dockAnnouncement)

        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertNull("The count and its chips", model.dockAnnouncement)

        // A scooter: whose it is, and the walk once there is an origin.
        val title = stringFormat(localized("%@ scooter"), "Lime")
        model.selectScooter(parked.id)
        assertEquals(title, model.dockAnnouncement)
        model.setUserLocation(GeoPoint(47.3779, 8.5417))
        val walk = unwrap(model.walkingSummary(parked))
        assertEquals("$title, $walk", model.dockAnnouncement)

        // A bay: its name and the rule, which the callout no longer says.
        model.selectParking(bay.id)
        assertEquals("${bay.bayTitle}, ${model.parkingSubtitle(bay)}. ${bay.notice}", model.dockAnnouncement)

        // The out-of-date card replaces the count unasked.
        model.clearSelection()
        api.setFailure(ScooterAPIError.HttpStatus(503))
        clock.advance(400.0)
        model.retryLoad()
        val expired = waitUntil { api.calls == 2 && model.loadIssue.value is ScooterLoadIssue.OutOfDate && !model.isLoading.value }
        assertTrue(expired)
        val outOfDate = unwrap(model.dockAnnouncement)
        assertTrue(outOfDate.startsWith(localized("These positions are out of date")))
        assertTrue(outOfDate.endsWith(ScooterLoadFailure.Unavailable.message))
    }

    @Test
    fun locatingFromACardKeepsTheMapAndTheCard() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked)))
        val model = makeController(api, locationManager = manager)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        model.selectScooter(parked.id)

        model.locateForWalkingTime()
        assertTrue(model.isLocating.value)
        model.locationsUpdated(
            listOf(ScooterLocationFix(GeoPoint(47.3779, 8.5417), horizontalAccuracy = 25.0, timestamp = Instant.now())),
        )

        assertFalse(model.isLocating.value)
        assertNull("The map stays where it is", model.focusRequest.value)
        assertEquals(parked.id, model.selectedScooterID.value)
        assertNotNull(model.walkingSummary(parked))
        assertTrue(model.hasLocatedOnce.value)

        // Near me still moves the map.
        model.focusOnUser()
        assertEquals(ScooterMapController.userFocusMeters, model.focusRequest.value?.latitudinalMeters)
    }

    // Where scooters were last seen, while the server collects an app's map again.

    @Test
    fun scootersLastSeenAreDrawnFadedFilteredAsTheOthersAndCountedNowhere() = runTest {
        val clock = TestClock()
        val seenAt = clock.now.addingTimeInterval(-600.0)
        val api = StubScooterAPI(
            fillingResponse(
                vehicles = listOf(scooter(id = "found", provider = "lime")),
                lastSeen = listOf(
                    scooter(id = "seen-bird", provider = "bird", battery = 80),
                    scooter(id = "seen-low", provider = "lime", battery = 20),
                    // Drawn as the others are wherever they are, but not in view to count.
                    scooter(id = "seen-far", provider = "voi", latitude = 47.5, longitude = 8.7),
                ),
                seenAt = seenAt,
                generatedAt = clock.now,
            ),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertEquals(listOf("lime:found"), model.mapScooters.value.map { it.id })
        assertEquals(setOf("bird:seen-bird", "lime:seen-low", "voi:seen-far"), model.mapLastSeenScooters.value.map { it.id }.toSet())
        // A server that says no app's own time gives its oldest to every app among them, updating while it refreshes.
        val updating = ScooterLastSeenStatus(seenAt, updating = true)
        assertEquals(mapOf(Bird to updating, Lime to updating, Voi to updating), model.lastSeenProviders.value)
        assertEquals("The faded ones are counted nowhere", 1, model.visibleCount)
        assertEquals(0, model.count(Bird))
        assertEquals(2, model.visibleLastSeenCount.value)

        val revision = model.mapLastSeenRevision.value
        model.showProviders(setOf(Lime))
        assertEquals(listOf("lime:seen-low"), model.mapLastSeenScooters.value.map { it.id })
        assertTrue(model.mapLastSeenRevision.value > revision)
        model.setMinimumRange(4_828)
        assertTrue(model.mapLastSeenScooters.value.isEmpty())
        assertEquals(0, model.visibleLastSeenCount.value)
        model.resetFilters()
        assertEquals(3, model.mapLastSeenScooters.value.size)

        // Data that expired and cannot be renewed goes, and the faded scooters with it.
        api.setFailure(ScooterAPIError.HttpStatus(503))
        clock.advance(301.0)
        model.autoRefreshIfNeeded()
        val expired = waitUntil { api.calls == 2 && model.loadIssue.value is ScooterLoadIssue.OutOfDate && !model.isLoading.value }
        assertTrue(expired)
        assertTrue(model.lastSeenVehicles.value.isEmpty())
        assertTrue(model.mapLastSeenScooters.value.isEmpty())
        assertEquals(0, model.visibleLastSeenCount.value)
        assertTrue(model.lastSeenProviders.value.isEmpty())
    }

    @Test
    fun groupsLastSeenKeepTheProvidersShownAndGoWithTheGroupsWhenTheMinimumChanges() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                clusters = listOf(
                    ScooterCluster(
                        id = "13:4290:2868", latitude = 47.3769, longitude = 8.5417,
                        count = 4, providers = mapOf("lime" to 4),
                    ),
                ),
                lastSeenClusters = listOf(
                    ScooterCluster(
                        id = "seen:13:4290:2869", latitude = 47.377, longitude = 8.542,
                        count = 12, providers = mapOf("lime" to 5, "bird" to 7),
                    ),
                ),
                meta = ScooterResponseMetadata(
                    partial = false, failedSources = emptyList(), mode = "clusters", zoom = 13,
                    refreshAfterSeconds = 3, refreshing = true, lastSeenAt = "2026-10-12T10:00:00Z",
                ),
            ),
        )
        val model = makeController(api)
        model.updateViewport(zurichRegion, zoom = 13)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        assertEquals(listOf(12), model.mapLastSeenClusters.value.map { it.count })
        assertEquals(4, model.visibleCount)
        assertEquals(12, model.visibleLastSeenCount.value)

        model.showProviders(setOf(Lime))
        assertEquals(listOf(mapOf("lime" to 5)), model.mapLastSeenClusters.value.map { it.providers })
        assertEquals(5, model.visibleLastSeenCount.value)

        // The server leaves the scooters under the minimum out of its groups, faded or not: they are asked for again,
        // and the faded groups stay as they were until the new ones come.
        model.setMinimumRange(4_828)
        assertEquals(listOf(mapOf("lime" to 5)), model.mapLastSeenClusters.value.map { it.providers })
        assertEquals(5, model.visibleLastSeenCount.value)
        val asked = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(asked)
        assertEquals(4_828, api.lastMinimumRange)
    }

    @Test
    fun aMapStillBeingCollectedIsAskedForSoonAfterEveryAnswerWithFadedScooters() = runTest {
        val clock = TestClock()
        val api = StubScooterAPI(
            fillingResponse(
                lastSeen = listOf(scooter(id = "seen", provider = "lime")),
                seenAt = clock.now,
                generatedAt = clock.now,
            ),
        )
        val model = makeController(api, clock = clock)
        model.refresh()
        var answered = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(answered)

        // After the three seconds the server suggests, every time: its sweep replaces them as it goes.
        for (call in 2..3) {
            if (call == 3) {
                // Still being collected, with nothing faded left.
                api.setResponse(fillingResponse(lastSeen = emptyList(), seenAt = null, generatedAt = clock.now))
            }
            clock.advance(2.0)
            model.autoRefreshIfNeeded()
            settle()
            assertEquals("Not before three seconds", call - 1, api.calls)
            clock.advance(1.0)
            model.autoRefreshIfNeeded()
            answered = waitUntil { api.calls == call && !model.isLoading.value }
            assertTrue("Call $call three seconds after the one before", answered)
        }

        // Once more soon was the follow-up already: the usual ten seconds now.
        clock.advance(3.0)
        model.autoRefreshIfNeeded()
        settle()
        assertEquals(3, api.calls)
        clock.advance(7.0)
        model.autoRefreshIfNeeded()
        answered = waitUntil { api.calls == 4 && !model.isLoading.value }
        assertTrue(answered)
        assertEquals(4, api.calls)
    }

    @Test
    fun onlyFadedScootersInViewReadFindingScootersWithTheNightBanRatherThanAnEmptyMap() = runTest {
        val clock = TestClock()
        // 23:30 in Oslo, during its night ban.
        clock.now = date("2026-10-12T21:30:00Z")
        val oslo = GeoPoint(59.9139, 10.7522)
        val osloRegion = MapRegion(oslo, latitudeDelta = 0.01, longitudeDelta = 0.01)
        val api = StubScooterAPI(
            fillingResponse(
                lastSeen = listOf(scooter(id = "seen", provider = "voi", latitude = oslo.latitude, longitude = oslo.longitude)),
                seenAt = clock.now.addingTimeInterval(-900.0),
                generatedAt = clock.now,
            ),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(osloRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        val curfew = unwrap(RentalCurfew.active(at = model.viewport.value.center, on = clock.now, among = TestCatalog.catalog.curfews))
        val finding = model.dock as? ScooterDockContent.Finding
            ?: throw AssertionError("Expected Finding scooters…, got ${model.dock}")
        assertEquals(model.dockChips, finding.chips)
        assertFalse(finding.chips.isEmpty())
        assertEquals(ScooterDockNotice.Curfew(curfew), finding.notices.firstOrNull())
        assertEquals(localized("Finding scooters…"), model.dockLine(at = clock.now).title)
        // Whose they are and since when, under it.
        val updating = ScooterDockStatus.Updating(listOf(Voi), seenAt = clock.now.addingTimeInterval(-900.0))
        assertEquals(updating, finding.status)
        assertEquals(updating, model.dockLine(at = clock.now).status)

        // The sweep reached it: a count, without the status of an update.
        api.setResponse(
            ScooterResponse(
                vehicles = listOf(scooter(id = "found", provider = "voi", latitude = oslo.latitude, longitude = oslo.longitude)),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), generatedAt = iso(clock.now)),
            ),
        )
        clock.advance(3.0)
        model.autoRefreshIfNeeded()
        val found = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(found)
        val summary = summaryOf(model.dock)
        assertEquals(1, summary.count)
        assertTrue(summary.fadedApps.isEmpty())
        assertEquals(ScooterDockStatus.Live, summary.status(at = clock.now))
    }

    @Test
    fun fadedScootersBesideFoundOnesReadUpdatingRatherThanDelayedAndAFailureFirst() = runTest {
        val clock = TestClock()
        val seenAt = clock.now.addingTimeInterval(-600.0)
        val api = StubScooterAPI(
            fillingResponse(
                vehicles = listOf(scooter(id = "found", provider = "lime")),
                lastSeen = listOf(scooter(id = "seen", provider = "bird")),
                seenAt = seenAt,
                generatedAt = clock.now,
                stale = true,
            ),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        val shownAt = unwrap(model.lastUpdated.value)

        val summary = summaryOf(model.dock)
        assertEquals(1, summary.count)
        assertEquals(ScooterDockStatus.Updating(listOf(Bird), seenAt = seenAt), summary.status(at = clock.now))
        assertEquals(true, summary.status(at = clock.now)?.isUpdating)
        // A card says nothing of a delay that the dock reports as an update.
        model.selectScooter("lime:found")
        assertNull(model.cardStatus)
        model.clearSelection()

        // With the faded ones hidden by the filters, the delay is said again, once the data is late.
        model.showProviders(setOf(Lime))
        val filtered = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Live, filtered.status(at = clock.now))
        assertEquals(
            ScooterDockStatus.Delayed(showing = shownAt),
            filtered.status(at = shownAt.addingTimeInterval(ScooterDockStatus.delayedAfter)),
        )
        model.resetFilters()

        // A failed refresh is said before anything else.
        api.setFailure(ScooterAPIError.Offline())
        clock.advance(3.0)
        model.autoRefreshIfNeeded()
        val failed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(failed)
        val offline = summaryOf(model.dock)
        assertEquals(ScooterDockStatus.Offline(showing = shownAt), offline.status(at = clock.now))
        assertEquals(ScooterDockStatus.Offline(showing = shownAt), model.cardStatus)
    }

    @Test
    fun eachAppsFadedScootersSayWhenTheyWereSeenAndWhetherTheyUpdateButNoneWhilePaused() = runTest {
        val clock = TestClock()
        val birdSeen = clock.now.addingTimeInterval(-300.0)
        val limeSeen = clock.now.addingTimeInterval(-1_200.0)
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "found", provider = "voi")),
                lastSeenVehicles = listOf(
                    scooter(id = "seen-bird", provider = "bird", battery = 80),
                    scooter(id = "seen-lime", provider = "lime", battery = 20),
                ),
                lastSeenProviders = mapOf(
                    "bird" to ScooterLastSeenProvider(iso(birdSeen), updating = true),
                    "lime" to ScooterLastSeenProvider(iso(limeSeen), updating = false),
                ),
                meta = ScooterResponseMetadata(
                    partial = false,
                    failedSources = emptyList(),
                    generatedAt = iso(clock.now),
                    refreshAfterSeconds = 3,
                    refreshing = true,
                    expiresAt = iso(clock.now.addingTimeInterval(7_200.0)),
                ),
            ),
        )
        val model = makeController(api, clock = clock)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls >= 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertEquals(
            mapOf(Bird to ScooterLastSeenStatus(birdSeen, updating = true), Lime to ScooterLastSeenStatus(limeSeen, updating = false)),
            model.lastSeenProviders.value,
        )

        // The dock names the app on its way, at its own time; the chips count each app's faded ones apart, greyed in
        // place of a count of none.
        val summary = summaryOf(model.dock)
        assertEquals(listOf(Bird, Lime), summary.fadedApps.map { it.provider })
        assertEquals(ScooterDockStatus.Updating(listOf(Bird), seenAt = birdSeen), summary.status(at = clock.now))
        fun chip(provider: ScooterProvider) = model.dockChips.first { it.provider == provider }
        assertEquals(ScooterFadedCount(1, birdSeen, updating = true), chip(Bird).faded)
        assertEquals(chip(Bird).faded, chip(Bird).fadedInPlaceOfCount)
        assertEquals(ScooterFadedCount(1, limeSeen, updating = false), chip(Lime).faded)
        assertNull(chip(Voi).faded)
        assertEquals(1, chip(Voi).count)

        // Past the range filter: the Lime of 20%, of a full battery's 10 km, goes from the chip and from the line.
        model.setMinimumRange(3_219)
        assertNull(chip(Lime).faded)
        assertEquals(listOf(Bird), summaryOf(model.dock).fadedApps.map { it.provider })
        model.resetFilters()

        // Before the provider filter: a hidden app keeps its count on its chip, but the line names only those shown.
        model.showProviders(setOf(Voi, Lime))
        assertEquals(ScooterFadedCount(1, birdSeen, updating = true), chip(Bird).faded)
        assertEquals(ScooterDockStatus.LastSeen(listOf(Lime), seenAt = limeSeen), summaryOf(model.dock).status(at = clock.now))
        model.resetFilters()

        // Paused for want of a touch, the map asks for nothing: none is on its way.
        clock.advance(31 * 60.0)
        model.autoRefreshIfNeeded()
        settle()
        assertTrue(model.isPausedForIdle.value)
        assertTrue(model.lastSeenStatuses.values.none { it.updating })
        assertEquals(ScooterDockStatus.LastSeen(listOf(Bird, Lime), seenAt = limeSeen), summaryOf(model.dock).status(at = clock.now))
        assertEquals(false, chip(Bird).faded?.updating)
    }

    @Test
    fun fadedStatusesComeFromEachAppOnThisDevicesClockOrElseFromTheAnswersOwnTime() {
        val receivedAt = date("2026-10-25T10:02:30Z")
        val said = ScooterResponse(
            vehicles = emptyList(),
            lastSeenVehicles = listOf(scooter(id = "seen", provider = "bird")),
            lastSeenProviders = mapOf(
                "bird" to ScooterLastSeenProvider("2026-10-25T09:40:00.000Z", updating = true),
                // Later than the answer came, on this clock: when it came.
                "lime" to ScooterLastSeenProvider("2026-10-25T10:05:00.000Z", updating = false),
                // An app this build does not know, and a time it cannot read.
                "nobody" to ScooterLastSeenProvider("2026-10-25T09:40:00.000Z", updating = true),
                "voi" to ScooterLastSeenProvider("yesterday", updating = true),
            ),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), refreshing = true, lastSeenAt = "2026-10-25T09:00:00.000Z"),
            // This clock a minute ahead of the server's.
            clockOffset = 60.0,
        )
        assertEquals(
            mapOf(
                Bird to ScooterLastSeenStatus(date("2026-10-25T09:41:00Z"), updating = true),
                Lime to ScooterLastSeenStatus(receivedAt, updating = false),
            ),
            ScooterMapController.lastSeenStatuses(said, receivedAt),
        )

        // A server that does not say: its oldest time for every app among the faded scooters and groups, all updating
        // while it refreshes.
        val unsaid = ScooterResponse(
            vehicles = emptyList(),
            lastSeenVehicles = listOf(scooter(id = "seen", provider = "bird")),
            lastSeenClusters = listOf(ScooterCluster("seen:13:1:1", 47.37, 8.54, count = 3, providers = mapOf("lime" to 2, "voi" to 1))),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), refreshing = true, lastSeenAt = "2026-10-25T09:00:00.000Z"),
        )
        val oldest = date("2026-10-25T09:00:00Z")
        assertEquals(
            listOf(Bird, Lime, Voi).associateWith { ScooterLastSeenStatus(oldest, updating = true) },
            ScooterMapController.lastSeenStatuses(unsaid, receivedAt),
        )
        val resting = unsaid.copy(meta = unsaid.meta?.copy(refreshing = false))
        assertTrue(ScooterMapController.lastSeenStatuses(resting, receivedAt).values.none { it.updating })
        // Without a time, none.
        assertTrue(ScooterMapController.lastSeenStatuses(unsaid.copy(meta = unsaid.meta?.copy(lastSeenAt = null)), receivedAt).isEmpty())
    }

    @Test
    fun fadedScootersOnTheMapKeepTheDockOffTheCardsOfAnEmptyMap() = runTest {
        val clock = TestClock()
        val seenAt = clock.now.addingTimeInterval(-600.0)
        val lungern = lungernRegion.center
        fun answer(vehicles: List<Scooter>, seen: Scooter) = ScooterResponse(
            vehicles = vehicles,
            lastSeenVehicles = listOf(seen),
            lastSeenProviders = mapOf("lime" to ScooterLastSeenProvider(iso(seenAt), updating = false)),
            meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), generatedAt = iso(clock.now)),
        )

        // Where no app operates, a faded Lime: not "outside coverage", nor "no scooters here".
        val api = StubScooterAPI(answer(emptyList(), scooter(id = "seen", provider = "lime", latitude = lungern.latitude, longitude = lungern.longitude)))
        val model = makeController(api, clock = clock)
        model.updateViewport(lungernRegion, zoom = 14)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        assertTrue(model.availableProviders.isEmpty())
        val outside = summaryOf(model.dock)
        assertEquals(0, outside.count)
        assertNull(outside.hint)
        assertEquals(ScooterDockStatus.LastSeen(listOf(Lime), seenAt = seenAt), outside.status(at = clock.now))

        // With the filters leaving only faded ones: not "hidden by your filters", until they hide those too.
        api.setResponse(answer(listOf(scooter(id = "found", provider = "bird")), scooter(id = "seen", provider = "lime")))
        model.updateViewport(zurichRegion, zoom = 16)
        val moved = waitUntil { api.calls == 2 && model.mapScooters.value.isNotEmpty() && !model.isLoading.value }
        assertTrue(moved)
        model.showProviders(setOf(Lime))
        val filtered = summaryOf(model.dock)
        assertEquals(0, filtered.count)
        assertNull(filtered.hint)
        assertEquals(ScooterDockStatus.LastSeen(listOf(Lime), seenAt = seenAt), filtered.status(at = clock.now))
        model.showProviders(setOf(Voi))
        assertTrue("${model.dock}", model.dock is ScooterDockContent.FiltersHideEverything)
    }

    // Location, search, filters and settings.

    @Test
    fun answeringTheLocationPromptSlowlyStillKeepsTheMapAndTheCard() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.NotDetermined)
        val parked = scooter(id = "one", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked)))
        val model = makeController(api, locationManager = manager, locationTimeout = 50.milliseconds)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        model.selectScooter(parked.id)

        // The prompt stays open three times longer than a fix may take.
        model.locateForWalkingTime()
        advanceTimeBy(150)
        runCurrent()
        assertTrue(model.isLocating.value)
        assertNull(model.locationIssue.value)

        manager.status = ScooterAuthorizationStatus.AuthorizedWhenInUse
        model.authorizationChanged()
        assertTrue(model.isLocating.value)
        model.locationsUpdated(listOf(zurichFix))

        assertFalse(model.isLocating.value)
        assertNull("The map stays where it is", model.focusRequest.value)
        assertEquals(parked.id, model.selectedScooterID.value)
        assertNotNull(model.walkingSummary(parked))

        // Once allowed, a fix that does not come in time is still reported.
        val slowManager = FakeLocationManager(status = ScooterAuthorizationStatus.NotDetermined)
        val slow = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            locationManager = slowManager,
            locationTimeout = 50.milliseconds,
        )
        slow.focusOnUser()
        slowManager.status = ScooterAuthorizationStatus.AuthorizedWhenInUse
        slow.authorizationChanged()
        val timedOut = waitUntil { slow.locationIssue.value == ScooterLocationIssue.NotFound }
        assertTrue(timedOut)
        assertFalse(slow.isLocating.value)
    }

    /** The approximate location is never good enough: the card says that, not that the rider was not found. */
    @Test
    fun withTheApproximateLocationOnlyTheCardSaysThePreciseOneIsNeeded() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        manager.isApproximateOnly = true
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            locationManager = manager,
            locationTimeout = 50.milliseconds,
        )
        val point = GeoPoint(47.3769, 8.5417)

        model.start()
        model.locationsUpdated(listOf(ScooterLocationFix(point, horizontalAccuracy = 2_000.0, timestamp = Instant.now())))
        assertTrue(waitUntil { model.locationIssue.value == ScooterLocationIssue.Imprecise })
        assertFalse(model.isLocating.value)
        assertNull(model.userLocation.value)

        // Another attempt takes the card away until it fails as well.
        model.focusOnUser()
        assertNull(model.locationIssue.value)
        assertTrue(waitUntil { model.locationIssue.value == ScooterLocationIssue.Imprecise })

        // The precise one allowed, from Try again's dialog or in Settings: the card goes at once, and the rider is found.
        manager.isApproximateOnly = false
        model.authorizationChanged()
        assertNull(model.locationIssue.value)
        assertTrue(model.isLocating.value)
        model.locationsUpdated(listOf(ScooterLocationFix(point, horizontalAccuracy = 25.0, timestamp = Instant.now())))
        assertEquals(point, model.userLocation.value)
        assertNull(model.locationIssue.value)
    }

    @Test
    fun locatingWithoutAFixInTimeReportsNotFoundUntilDismissedOrRetried() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        val defaults = InMemoryScooterDefaults()
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            defaults = defaults,
            locationManager = manager,
            locationTimeout = 50.milliseconds,
        )
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)
        assertFalse(model.hasLocatedOnce.value)

        model.focusOnUser()
        assertTrue(model.isLocating.value)
        assertEquals(ScooterSearchBarState.Locating, model.searchBarState)
        assertNull(model.locationIssue.value)

        val timedOut = waitUntil { model.locationIssue.value == ScooterLocationIssue.NotFound }
        assertTrue(timedOut)
        assertFalse(model.isLocating.value)
        assertFalse(model.hasLocatedOnce.value)

        model.dismissLocationIssue()
        assertNull(model.locationIssue.value)

        // The next attempt starts clean and brings the card back if it fails again.
        model.focusOnUser()
        assertNull(model.locationIssue.value)
        val timedOutAgain = waitUntil { model.locationIssue.value == ScooterLocationIssue.NotFound }
        assertTrue(timedOutAgain)

        model.locationsUpdated(
            listOf(ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 25.0, timestamp = Instant.now())),
        )

        assertNull(model.locationIssue.value)
        assertTrue(model.hasLocatedOnce.value)
        assertTrue(defaults.bool(forKey = "has-located-once"))
        assertEquals(350.0, model.focusRequest.value?.latitudinalMeters)
        assertEquals(350.0, model.focusRequest.value?.longitudinalMeters)
        // Located: the bar is a search field again, and the map has the dot.
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)
        assertNotNull(model.userLocation.value)

        val restored = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            defaults = defaults,
            locationManager = FakeLocationManager(status = ScooterAuthorizationStatus.Denied),
        )
        assertTrue(restored.hasLocatedOnce.value)
    }

    @Test
    fun aPlaceChosenWhileTheFixWasOnItsWayKeepsTheMap() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)
        val place = MapDestination(title = "Bern", point = GeoPoint(46.948, 7.4474))
        val viewport = model.viewport.value

        model.focusOnUser()
        assertTrue(model.isLocating.value)
        model.focusOnAddress(place)
        val placeFocus = unwrap(model.focusRequest.value)
        model.locationsUpdated(listOf(zurichFix))

        // The position is known from now on, and nothing moved.
        assertEquals(placeFocus, model.focusRequest.value)
        assertEquals(viewport, model.viewport.value)
        assertEquals(ScooterSearchBarState.Place(place), model.searchBarState)
        assertEquals(NearbyOrigin.SearchedDestination(place), model.activeOrigin)
        assertFalse(model.isLocating.value)
        assertTrue(model.hasLocatedOnce.value)
        assertEquals(zurichFix.coordinate, model.userLocation.value)

        model.clearAddressSearch()
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)

        // Near me is a new wish and moves the map again.
        model.focusOnUser()
        assertEquals(zurichFix.coordinate, model.focusRequest.value?.point)
    }

    /**
     * A pan, a pinch or a turn while the position is found is the later wish, as a place chosen is: the fix shows the
     * dot and leaves the map where the rider took it. Until 24 November 2026 it moved the map away, from the last fix
     * the map opens on as from anywhere else (week review of 24 November 2026, choice 9). The control: the map coming
     * to rest where its own move took it, which it reports as it reports a pan's end, counts as nothing.
     */
    @Test
    fun aMoveOfTheMapByHandWhileTheFixWasOnItsWayKeepsTheMap() = runTest {
        val lastFix = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 30.0, timestamp = Instant.now().addingTimeInterval(-240.0))
        val fresh = GeoPoint(47.3600, 8.5300)
        // Panned to Zürich's main station, a little north of where the map opened.
        val panned = MapRegion(GeoPoint(47.3779, 8.5402), latitudeDelta = 0.003, longitudeDelta = 0.003)
        for (byHand in listOf(false, true)) {
            val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            manager.cachedLocation = lastFix
            val model = makeController(api, locationManager = manager)

            model.start()
            val opening = unwrap(model.focusRequest.value)
            assertTrue(model.isLocating.value)
            if (byHand) model.mapMovedByHand()
            model.updateViewport(panned, zoom = 17)
            val viewport = model.viewport.value

            model.locationsUpdated(listOf(ScooterLocationFix(fresh, horizontalAccuracy = 20.0, timestamp = Instant.now())))

            // The position is known from now on either way.
            assertEquals("by hand: $byHand", fresh, model.userLocation.value)
            assertFalse(model.isLocating.value)
            assertTrue(model.hasLocatedOnce.value)
            assertEquals(NearbyOrigin.UserLocation(fresh), model.activeOrigin)
            if (byHand) {
                assertEquals(opening, model.focusRequest.value)
                assertEquals(viewport, model.viewport.value)
            } else {
                val located = unwrap(model.focusRequest.value)
                assertNotEquals(opening.token, located.token)
                assertEquals(fresh, located.point)
            }

            // Near me is a new wish and moves the map again.
            model.focusOnUser()
            assertEquals("by hand: $byHand", fresh, model.focusRequest.value?.point)
        }
    }

    @Test
    fun aMoveOfTheMapByHandBeforeLocatingIsNoWishAboutTheNextFix() = runTest {
        // Moved around while the location was off, the rider then asks for Near me: the fix moves the map.
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)
        model.mapMovedByHand()
        model.updateViewport(zurichRegion, zoom = 13)

        model.focusOnUser()
        assertTrue(model.isLocating.value)
        model.locationsUpdated(listOf(zurichFix))

        assertEquals(zurichFix.coordinate, model.focusRequest.value?.point)
        assertEquals(zurichFix.coordinate, model.userLocation.value)
    }

    @Test
    fun aFixThatArrivesAfterNotFoundLeavesAPlaceOrCityChosenMeanwhile() = runTest {
        for (choosesCity in listOf(false, true)) {
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            val model = makeController(
                StubScooterAPI(ScooterResponse(vehicles = emptyList())),
                locationManager = manager,
                locationTimeout = 50.milliseconds,
            )
            val bern = TestCatalog.bern
            val place = MapDestination(title = "Bundesplatz", point = GeoPoint(46.9471, 7.4441))

            model.focusOnUser()
            val timedOut = waitUntil { model.locationIssue.value == ScooterLocationIssue.NotFound }
            assertTrue(timedOut)

            // A searched place, or a chip under "Closest cities".
            if (choosesCity) {
                model.focusOnCity(bern)
            } else {
                model.focusOnAddress(place)
            }
            val chosenFocus = unwrap(model.focusRequest.value)
            val viewport = model.viewport.value
            model.locationsUpdated(listOf(zurichFix))

            assertEquals("city: $choosesCity", chosenFocus, model.focusRequest.value)
            assertEquals(viewport, model.viewport.value)
            assertEquals(ScooterSearchBarState.Place(if (choosesCity) bern.destination else place), model.searchBarState)
            assertNull(model.locationIssue.value)
            assertTrue(model.hasLocatedOnce.value)

            model.clearAddressSearch()
            assertEquals(ScooterSearchBarState.Empty, model.searchBarState)
        }
    }

    @Test
    fun refusedLocationShowsADismissibleCardUntilTheNextAttempt() = runTest {
        val manager = FakeLocationManager(status = ScooterAuthorizationStatus.Denied)
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)

        // Opening the app is not a locate attempt, so nothing is shown.
        model.start()
        model.authorizationChanged()
        assertNull(model.locationIssue.value)

        model.focusOnUser()
        assertEquals(ScooterLocationIssue.Denied, model.locationIssue.value)
        assertFalse(model.isLocating.value)
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)

        model.dismissLocationIssue()
        assertNull(model.locationIssue.value)
        model.authorizationChanged()
        assertNull("An unchanged status is not a new attempt", model.locationIssue.value)

        model.focusOnUser()
        assertEquals(ScooterLocationIssue.Denied, model.locationIssue.value)

        val restricted = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            locationManager = FakeLocationManager(status = ScooterAuthorizationStatus.Restricted),
        )
        restricted.focusOnUser()
        assertEquals(ScooterLocationIssue.Restricted, restricted.locationIssue.value)
    }

    /**
     * The search remembers the last place chosen, and that one only, across launches: a controller on the same store,
     * as the app's next launch, offers it again, without the place in the bar. The settings never hold it.
     */
    @Test
    fun theLastPlaceChosenIsRememberedAcrossLaunches() = runTest {
        val defaults = RecordingDefaults()
        val kept = InMemoryScooterDefaults()
        fun launch() = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults, recentPlaceStore = RecentPlaceStore(kept))
        val model = launch()
        val places = listOf("Zürich HB", "Bellevue", "Paradeplatz", "Stauffacher").mapIndexed { index, title ->
            MapDestination(
                title = title,
                subtitle = "Zürich",
                point = GeoPoint(latitude = 47.37 + index.toDouble() / 1_000, longitude = 8.54),
            )
        }
        assertNull(model.recentPlace.value)

        for (place in places) {
            model.focusOnAddress(place)
        }
        assertEquals(places[3], model.recentPlace.value)
        assertEquals(ScooterSearchBarState.Place(places[3]), model.searchBarState)

        // A city chosen, from its chip in the search or under the dock outside coverage, takes its place.
        model.chooseCity(TestCatalog.bern)
        assertEquals(TestCatalog.bern.destination, model.recentPlace.value)
        model.focusOnCity(TestCatalog.zurich)
        assertEquals(TestCatalog.zurich.destination, model.recentPlace.value)
        model.focusOnAddress(places[1])

        // Clearing the place from the bar keeps it remembered.
        model.clearAddressSearch()
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)
        assertEquals(places[1], model.recentPlace.value)

        // The next launch offers it again, and starts without a place in the bar.
        val nextLaunch = launch()
        assertEquals(places[1], nextLaunch.recentPlace.value)
        assertNull(nextLaunch.searchedDestination.value)
        assertEquals(ScooterSearchBarState.Empty, nextLaunch.searchBarState)

        // Nor is it among the settings.
        val stored = defaults.writes.joinToString("\n")
        assertFalse(stored.contains("Bellevue"))
        assertFalse(stored.contains("47.37"))
    }

    /**
     * Chosen again from the open search, the remembered place is the place, as a place found there: the map goes there
     * and walking times start there, also when the bar already shows it.
     */
    @Test
    fun theRememberedPlaceIsChosenAgainAsAPlaceFound() = runTest {
        val kept = InMemoryScooterDefaults()
        val bellevue = MapDestination(title = "Bellevue", subtitle = "8001 Zürich", point = GeoPoint(latitude = 47.3667, longitude = 8.545))
        makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept)).focusOnAddress(bellevue)

        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept))
        model.chooseRecentPlace()
        assertEquals(bellevue, model.searchedDestination.value)
        assertEquals(NearbyOrigin.SearchedDestination(bellevue), model.activeOrigin)
        val focus = unwrap(model.focusRequest.value)
        assertEquals(bellevue.point, focus.point)
        assertEquals(bellevue, model.recentPlace.value)

        // Offered while the bar shows it, it brings the map back there.
        model.chooseRecentPlace()
        assertTrue(unwrap(model.focusRequest.value).token > focus.token)
        assertEquals(bellevue, model.searchedDestination.value)
    }

    /**
     * The ✕ forgets the place, here and on the device; the bar and the map keep it, and with nothing remembered there is
     * nothing to choose.
     */
    @Test
    fun forgettingThePlaceLeavesTheBarAndTheMapAsTheyAre() = runTest {
        val kept = InMemoryScooterDefaults()
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept))
        val bellevue = MapDestination(title = "Bellevue", subtitle = "8001 Zürich", point = GeoPoint(latitude = 47.3667, longitude = 8.545))
        model.focusOnAddress(bellevue)
        assertNotNull(kept.string(forKey = "recent-place-v1"))
        val focus = model.focusRequest.value

        model.forgetRecentPlace()
        assertNull(model.recentPlace.value)
        assertNull(kept.string(forKey = "recent-place-v1"))
        assertEquals(ScooterSearchBarState.Place(bellevue), model.searchBarState)
        assertEquals(focus, model.focusRequest.value)
        assertNull(makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept)).recentPlace.value)

        model.clearAddressSearch()
        model.chooseRecentPlace()
        assertNull(model.searchedDestination.value)
        assertEquals(focus, model.focusRequest.value)
    }

    /** A link opens a city as the city chosen, but the search remembers what the rider chose, not where a link went. */
    @Test
    fun aLinkLeavesTheRememberedPlaceAsItIs() = runTest {
        val kept = InMemoryScooterDefaults()
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept))
        model.open(ScooterMapLink(origin = TestCatalog.zurich.center))
        assertEquals(TestCatalog.zurich.destination, model.searchedDestination.value)
        assertNull(model.recentPlace.value)

        val bellevue = MapDestination(title = "Bellevue", subtitle = "8001 Zürich", point = GeoPoint(latitude = 47.3667, longitude = 8.545))
        model.focusOnAddress(bellevue)
        model.open(ScooterMapLink(origin = TestCatalog.bern.center))
        assertEquals(TestCatalog.bern.destination, model.searchedDestination.value)
        model.open(ScooterMapLink(origin = GeoPoint(latitude = 46.2044, longitude = 6.1432)))
        assertEquals(bellevue, model.recentPlace.value)
        assertEquals(bellevue, RecentPlaceStore(kept).load())
    }

    /** What the store holds that is not a place, written by hand or broken on the way, is not offered. */
    @Test
    fun aStoredPlaceThatCannotBeReadIsNotOffered() = runTest {
        val kept = InMemoryScooterDefaults()
        kept.set("{\"title\":\"Bellevue\"", forKey = "recent-place-v1")
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), recentPlaceStore = RecentPlaceStore(kept))
        assertNull(model.recentPlace.value)
        assertNull(kept.string(forKey = "recent-place-v1"))
        model.forgetRecentPlace()
        assertNull(model.recentPlace.value)
    }

    @Test
    fun onlyTheSettingsTheFirstFixAndTheRatingsBookkeepingAreStored() = runTest {
        val defaults = RecordingDefaults()
        val parked = scooter(id = "s1", provider = "lime")
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(parked)))
        val kept = mutableListOf<List<String>>()
        // Umami's answer carries the token it wants back with the next event: the session keeps it in memory.
        val analytics = RecordingAnalytics(answer = { 200 to """{"cache":"umami-session-token"}""" }, defaults = defaults)
        val recentPlace = InMemoryScooterDefaults()
        val model = makeController(
            api,
            defaults = defaults,
            recentPlaceStore = RecentPlaceStore(recentPlace),
            locationManager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse),
            keepAppLanguages = { kept += it },
            analytics = analytics,
        )
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && !model.isLoading.value }
        assertTrue(loaded)

        // What a rider does in a session: every setting, a fix, a place, a scooter and the way to it, a ride.
        model.setMinimumRange(3_219)
        model.setMapStyle(AppleMapStyle.Satellite)
        model.setShowsZones(false)
        model.chooseShowsParking(false)
        model.setAppearance(ScooterAppearance.Dark)
        model.toggle(Bird)
        model.setRideEstimateMinutes(20)
        model.setRidePass(ProviderRidePass(enabled = true, freeUnlock = true, freeMinutes = 5), provider = Lime)
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.Fr))
        model.focusOnUser()
        model.locationsUpdated(listOf(zurichFix))
        model.focusOnAddress(MapDestination(title = "Paradeplatz", subtitle = "Zürich", point = GeoPoint(47.3697, 8.5392)))
        model.selectScooter(parked.id)
        model.showWalkingRoute(ScooterWalkTarget.Scooter(parked))
        model.becameInactive()
        model.becameActive()
        model.refresh()
        settle()

        // iOS's keys (ScooterMapModel.swift:441-454, ScooterReviewPrompt.swift:27-31), with the providers turned
        // off where iOS keeps those turned on; the language goes to Android's application locales, where iOS
        // keeps AppleLanguages.
        val allowed = setOf(
            "minimum-range", "apple-map-style", "map-zones", "appearance", "disabled-providers",
            "ride-estimate-minutes-v1", "provider-ride-passes-v1", "has-located-once", "only-provider",
            "providers-one-app-checked", "map-parking", "review-use-days", "review-last-use-day", "review-bad-day", "review-asked-version", "review-asked-day",
            // The providers whose bikes are off, apart from their scooters since Desk [552], and the one on alone.
            "disabled-bike-providers", "only-bike-provider", "disabled-bike-providers-checked",
        )
        val keys = defaults.writes.map { it.substringBefore(" = ") }.toSet()
        assertTrue("Stored: $keys", allowed.containsAll(keys))
        assertTrue(keys.containsAll(allowed.take(8) + "review-use-days"))
        assertEquals(listOf(listOf("fr")), kept)
        // No position, place or scooter among the values.
        val stored = defaults.writes.joinToString("\n")
        for (secret in listOf("47.3", "8.5", "Paradeplatz", "s1", "umami-session-token")) assertFalse(secret, stored.contains(secret))
        // The place chosen is in a store of its own, which no backup takes.
        assertEquals("Paradeplatz", RecentPlaceStore(recentPlace).load()?.title)
        assertTrue(analytics.requests.size > 1)
        assertEquals("umami-session-token", analytics.requests.last().header("x-umami-cache"))
    }

    @Test
    fun citiesWithScootersAreTheSixNearestToTheMapCentre() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))

        val cities = model.nearbyCities
        assertEquals(
            listOf("Wädenswil", "Bern", "Zürich", "Uster", "Opfikon", "Kloten"),
            cities.map { it.city.name },
        )
        assertEquals(cities.map { it.distanceMeters }.sorted(), cities.map { it.distanceMeters })

        // A chip behaves like choosing that city as a place, and shows the whole city.
        val bern = cities[1].city
        model.chooseCity(bern)

        val place = unwrap(model.searchedDestination.value)
        assertEquals(bern.destination, place)
        assertEquals("Bern", place.title)
        assertEquals(MapDestination.Kind.City, place.kind)
        assertEquals(NearbyOrigin.SearchedDestination(place), model.activeOrigin)
        assertEquals(place, model.recentPlace.value)
        val focus = unwrap(model.focusRequest.value)
        assertEquals(MapFocusRequest.city(bern.center, token = focus.token), focus)
        assertTrue(focus.latitudinalMeters > 8_000)

        // The list follows the map.
        model.setViewport(GeoBounds(south = 47.37, west = 8.53, north = 47.38, east = 8.55))
        assertEquals("Zürich", model.nearbyCities.firstOrNull()?.city?.name)
        assertEquals(6, model.nearbyCities.size)
    }

    @Test
    fun theAddressSearchGetsTheMapCentreRoundedOnlyWhenACityOrLessIsShown() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val paris = MapRegion(GeoPoint(48.85837, 2.29448), latitudeDelta = 0.05, longitudeDelta = 0.05)

        // Zoomed out to a region or a country, the map centre says little about what is meant.
        model.updateViewport(paris, zoom = 10, zoomLevel = 9.9)
        assertNull(model.searchNear)

        // A city or less: the centre, rounded to about a kilometre.
        model.updateViewport(paris, zoom = 10, zoomLevel = 10.0)
        assertEquals(GeoPoint(48.86, 2.29), model.searchNear)
        model.updateViewport(paris, zoom = 17, zoomLevel = 16.4)
        assertEquals(GeoPoint(48.86, 2.29), model.searchNear)
    }

    @Test
    fun aTypedCoveredCityShowsTheWholeCityLikeItsChip() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        // A city of the generated catalog, which the address search reads to tell a city's centre from an address. It
        // was Locarno; any will do, as data/ adds and moves them (LOG-370).
        val city = unwrap(ScooterCityCatalog.cities.firstOrNull())

        // What the address search answers for the city's name: the catalogue's centre.
        val answer = """
        [{"lat": ${city.center.latitude}, "lng": ${city.center.longitude},
          "display_name": "${city.name}, Switzerland", "title": "${city.name}", "subtitle": "Svizzera", "covered": true}]
        """
        val typed = unwrap(ScooterAPIJson.decodeFromString(ListSerializer(AddressSearchResult.serializer()), answer).firstOrNull())
        assertEquals(MapDestination.Kind.City, typed.destination.kind)
        assertEquals("Svizzera", typed.destination.subtitle)

        model.focusOnAddress(typed.destination)
        val typedFocus = unwrap(model.focusRequest.value)
        assertEquals(city.name, model.searchedDestination.value?.title)

        // The same span as the "Cities with scooters" chip.
        model.chooseCity(city)
        val chipFocus = unwrap(model.focusRequest.value)
        assertEquals(MapFocusRequest.city(city.center, token = typedFocus.token), typedFocus)
        assertEquals(chipFocus.latitudinalMeters, typedFocus.latitudinalMeters, 0.0)
        assertEquals(chipFocus.longitudinalMeters, typedFocus.longitudinalMeters, 0.0)

        // An address, a station or a place in the city keeps the street-level view.
        val station = AddressSearchResult(
            latitude = city.center.latitude + 0.002, longitude = city.center.longitude,
            displayName = "${city.name}, stazione", title = "${city.name}, stazione", subtitle = "Treno", isCovered = true,
        )
        assertEquals(MapDestination.Kind.Address, station.destination.kind)
        model.focusOnAddress(station.destination)
        assertEquals(850.0, model.focusRequest.value?.latitudinalMeters)
        // The middle of the Atlantic is no city's centre.
        assertNull(ScooterCityCatalog.city(centredAt = GeoPoint(latitude = 30.0, longitude = -40.0)))
    }

    /**
     * The battery minimum the builds with a battery filter kept becomes the rider's range minimum, the range that share
     * of a full battery's 10 km reaches, and is forgotten (Desk [372]): a rider who chose 60% finds 6 km, which keeps
     * the scooters of an app the answer names no figure for at 60% and up, as before.
     */
    @Test
    fun aStoredBatteryMinimumIsKeptAsTheRangeItReaches() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "low", provider = "lime", battery = 59),
                    scooter(id = "high", provider = "lime", latitude = 47.3775, battery = 60),
                ),
            ),
        )
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        defaults.set(60, forKey = "minimum-battery")

        val model = makeController(api, defaults = defaults)

        assertNull(defaults.int(forKey = "minimum-battery"))
        assertEquals(6_000, defaults.int(forKey = "minimum-range"))
        assertEquals(6_000, model.minimumRange.value)
        assertTrue(model.hasActiveFilters)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf("lime:high"), model.mapScooters.value.map { it.id })

        // The presets of those builds, in kilometres and in whole miles; none, or 0, is Any.
        for ((percent, units, expected) in listOf(
            Triple(30, "metric", 3_000), Triple(80, "metric", 8_000), Triple(60, "imperial", 6_437),
            Triple(30, "imperial", 3_219), Triple(0, "metric", 0), Triple(150, "metric", 10_000),
        )) {
            val updated = InMemoryScooterDefaults()
            updated.set(units, forKey = "units")
            updated.set(percent, forKey = "minimum-battery")
            val restored = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = updated)
            assertEquals("$percent% in $units", expected, restored.minimumRange.value)
            assertNull(updated.int(forKey = "minimum-battery"))
            // Read again, by the next launch, it is the same range.
            val next = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = updated)
            assertEquals("$percent% in $units, next launch", expected, next.minimumRange.value)
        }
        val none = InMemoryScooterDefaults()
        makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = none)
        assertNull(none.int(forKey = "minimum-range"))
    }

    @Test
    fun passesListProvidersHereOrWithAPassAndEveryProviderOtherwise() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        model.setViewport(GeoBounds(zurichRegion))
        assertEquals(ScooterProvider.entries.filter { it in TestCatalog.swissProviders }, model.passProviders)

        model.setRidePass(ProviderRidePass(enabled = true, freeMinutes = 10), Pony)
        assertEquals(
            ScooterProvider.entries.filter { it in TestCatalog.swissProviders || it == Pony },
            model.passProviders,
        )

        // Nobody operates here and no pass is set: every provider is offered.
        model.setRidePass(ProviderRidePass(), Pony)
        model.setViewport(GeoBounds(lungernRegion))
        assertEquals(ScooterProvider.entries, model.passProviders)

        model.setRidePass(ProviderRidePass(enabled = true, freeUnlock = true), Voi)
        assertEquals(listOf(Voi), model.passProviders)
    }

    /** The layout of a window `width` points across, from either layout. */
    private fun layouts(
        width: Double,
        regularWidth: Boolean = true,
        regularHeight: Boolean = true,
        largeText: Boolean = false,
    ): List<ScooterChromeLayout> = listOf(ScooterChromeLayout.Dock, ScooterChromeLayout.Panel).map {
        ScooterChromeLayout.resolve(
            width = width,
            regularWidth = regularWidth,
            regularHeight = regularHeight,
            largeText = largeText,
            current = it,
        )
    }

    private val dockBoth = listOf(ScooterChromeLayout.Dock, ScooterChromeLayout.Dock)
    private val panelBoth = listOf(ScooterChromeLayout.Panel, ScooterChromeLayout.Panel)
    private val asItWas = listOf(ScooterChromeLayout.Dock, ScooterChromeLayout.Panel)

    @Test
    fun everyPhoneKeepsItsDockUprightAndSideways() {
        for (largeText in listOf(false, true)) {
            // Upright an iPhone is compact across; the widest is 440 pt.
            for (width in listOf(320.0, 375.0, 390.0, 393.0, 402.0, 414.0, 428.0, 430.0, 440.0)) {
                assertEquals("$width", dockBoth, layouts(width, regularWidth = false, largeText = largeText))
                // However it is described, it is narrower than a panel and a map.
                assertEquals("$width", dockBoth, layouts(width, largeText = largeText))
            }
            // Sideways it is compact up and down, the larger ones regular across.
            for (width in listOf(568.0, 667.0, 736.0, 812.0, 844.0, 852.0, 874.0, 896.0, 926.0, 932.0, 956.0)) {
                assertEquals(
                    "$width",
                    dockBoth,
                    layouts(width, regularWidth = false, regularHeight = false, largeText = largeText),
                )
                assertEquals("$width", dockBoth, layouts(width, regularHeight = false, largeText = largeText))
            }
        }
    }

    @Test
    fun theDuoKeepsItsDockOnItsCoverAndUprightInside() {
        // The cover upright and sideways, the inner display upright, and with
        // its bar down the side: too narrow whatever the size classes say.
        for (width in listOf(466.0, 678.0, 330.0, 669.0)) {
            for (largeText in listOf(false, true)) {
                assertEquals("$width", dockBoth, layouts(width, largeText = largeText))
                assertEquals("$width", dockBoth, layouts(width, regularWidth = false, largeText = largeText))
            }
        }
    }

    @Test
    fun theOpenDuoShowsThePanel() {
        // 951 pt across, less its 60 pt bar down the side.
        assertEquals(panelBoth, layouts(891.0))
        assertEquals(panelBoth, layouts(891.0, largeText = true))
    }

    @Test
    fun anIPadShowsThePanelWhenTheMapStillHasRoomBesideIt() {
        // iPad mini upright keeps the dock, even turned from sideways.
        assertEquals(dockBoth, layouts(744.0))
        assertEquals(dockBoth, layouts(744.0, largeText = true))
        for (width in listOf(820.0, 1032.0, 1180.0, 1376.0)) {
            assertEquals("$width", panelBoth, layouts(width))
            assertEquals("$width", panelBoth, layouts(width, largeText = true))
        }
        // A window compact one way or the other has the dock, however wide.
        assertEquals(dockBoth, layouts(1376.0, regularWidth = false))
        assertEquals(dockBoth, layouts(1376.0, regularHeight = false))
    }

    @Test
    fun aWindowResizedAcrossTheThresholdDoesNotFlipBackAndForth() {
        // A 380 pt panel and 380 pt of map: the panel opens with 20 pt to
        // spare, and stays until the map would get less than 380.
        assertEquals(asItWas, layouts(779.0))
        assertEquals(panelBoth, layouts(780.0))
        assertEquals(asItWas, layouts(760.0))
        assertEquals(dockBoth, layouts(759.0))

        // With very large text the panel is 420 pt.
        assertEquals(380.0, ScooterChromeLayout.panelWidth(largeText = false), 0.0)
        assertEquals(420.0, ScooterChromeLayout.panelWidth(largeText = true), 0.0)
        assertEquals(asItWas, layouts(819.0, largeText = true))
        assertEquals(panelBoth, layouts(820.0, largeText = true))
        assertEquals(asItWas, layouts(800.0, largeText = true))
        assertEquals(dockBoth, layouts(799.0, largeText = true))
    }

    @Test
    fun aLinkToACityOpensItLikeTheSearchAndTheFirstFixLeavesTheMapThere() = runTest {
        val bern = TestCatalog.bern
        val link = ScooterMapLink(origin = GeoPoint(latitude = bern.center.latitude, longitude = bern.center.longitude))
        // The link may open the app before it starts locating, or after.
        for (linkFirst in listOf(true, false)) {
            val manager = FakeLocationManager(status = ScooterAuthorizationStatus.AuthorizedWhenInUse)
            val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), locationManager = manager)
            if (linkFirst) {
                model.open(link)
                model.start()
            } else {
                model.start()
                model.open(link)
            }
            val linkedFocus = unwrap(model.focusRequest.value)
            assertEquals("link first: $linkFirst", bern.center, linkedFocus.point)
            assertEquals("link first: $linkFirst", ScooterSearchBarState.Place(bern.destination), model.searchBarState)

            model.locationsUpdated(listOf(zurichFix))
            assertEquals("link first: $linkFirst", linkedFocus, model.focusRequest.value)
            assertEquals(zurichFix.coordinate, model.userLocation.value)
            assertEquals(NearbyOrigin.SearchedDestination(bern.destination), model.activeOrigin)
        }
    }

    @Test
    fun aLinkToAnyOtherPointMovesTheMapWithoutChoosingAPlace() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val point = GeoPoint(latitude = 46.2, longitude = 6.15)
        model.open(ScooterMapLink(origin = point, minimumRange = 8_047))
        val focus = unwrap(model.focusRequest.value)
        assertEquals(point, focus.point)
        assertFalse(focus.keepsZoom)
        assertNull(model.searchedDestination.value)
        assertEquals(8_047, model.minimumRange.value)
    }

    @Test
    fun aLinkToAnyOtherPointClearsTheSearchedPlaceFromTheBar() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        val bellecour = MapDestination(title = "Place Bellecour", point = GeoPoint(45.7576, 4.8322))
        model.focusOnAddress(bellecour)
        assertEquals(ScooterSearchBarState.Place(bellecour), model.searchBarState)

        // Geneva, but not a catalogued centre: the map moves there and the bar no longer names Bellecour.
        val geneva = GeoPoint(latitude = 46.2044, longitude = 6.1432)
        assertNull(ScooterCityCatalog.city(linkedAt = geneva))
        assertNull(ScooterCityCatalog.city(linkedAt = geneva, among = TestCatalog.catalog.cities))
        model.open(ScooterMapLink(origin = geneva))
        assertEquals(geneva, unwrap(model.focusRequest.value).point)
        assertNull(model.searchedDestination.value)
        assertEquals(ScooterSearchBarState.Empty, model.searchBarState)

        // A city's centre still opens as the city, in place of the searched one.
        model.focusOnAddress(bellecour)
        val bern = TestCatalog.bern
        model.open(ScooterMapLink(origin = GeoPoint(latitude = bern.center.latitude, longitude = bern.center.longitude)))
        assertEquals(ScooterSearchBarState.Place(bern.destination), model.searchBarState)
    }

    @Test
    fun aLinkWithoutAPlaceKeepsTheMapWhereItIs() = runTest {
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())))
        model.open(ScooterMapLink())
        assertNull(model.focusRequest.value)
        assertEquals(0, model.minimumRange.value)
    }

    @Test
    fun theFoldedPanelSaysInOneLineWhatTheDockShows() = runTest {
        val origin = GeoPoint(47.3779, 8.5417)
        val bay = ScooterParking(
            id = "dott:bay", provider = "dott", name = "Rue Faidherbe",
            latitude = 47.3769, longitude = 8.5417, mandatory = true,
        )
        val clock = TestClock()
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter("near", provider = "bird"), scooter("far", provider = "lime", latitude = 47.3795)),
                meta = ScooterResponseMetadata(
                    partial = false,
                    failedSources = emptyList(),
                    generatedAt = iso(clock.now),
                    expiresAt = iso(clock.now.addingTimeInterval(300.0)),
                ),
                parking = listOf(bay),
            ),
        )
        val model = makeController(api, clock = clock)

        assertEquals(
            ScooterDockLine(mark = ScooterDockLine.Mark.Progress, title = localized("Finding scooters…")),
            model.dockLine(at = clock.now),
        )

        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        // With no one to walk from, the count, and how fresh it is. The map is beside the line: it doesn't say
        // "on this map".
        val counted = (model.dock as? ScooterDockContent.Summary)?.summary
            ?: throw AssertionError("Expected the summary, got ${model.dock}")
        assertNull(counted.lead)
        assertEquals(
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Symbol("scooter"),
                title = "2 ${localized("scooters")}",
                status = ScooterDockStatus.Live,
            ),
            model.dockLine(at = clock.now),
        )

        // From the rider, the nearest scooter: how far, whose, the walk, and "Live", which the dock leaves out
        // beside it.
        model.setUserLocation(origin)
        val nearest = (model.dock as? ScooterDockContent.Summary)?.summary?.lead
            ?: throw AssertionError("Expected the nearest scooter, got ${model.dock}")
        assertEquals("bird:near", nearest.scooter.id)
        val minutes = stringFormat(localized("%lld min"), nearest.minutes.toLong())
        val lead = model.dockLine(at = clock.now)
        assertEquals(
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Provider(Bird),
                title = nearest.distance,
                details = listOf("Bird", minutes),
                status = ScooterDockStatus.Live,
            ),
            lead,
        )
        assertEquals(listOf(nearest.distance, "Bird", minutes, localized("Live")), lead.parts)
        assertEquals("${nearest.distance}, Bird, $minutes, ${localized("Live")}", lead.accessibilityLabel)

        // The status ages with the data, and says so in fewer words than the dock.
        val later = model.dockLine(at = clock.now.addingTimeInterval(180.0))
        assertEquals(ScooterDockStatus.UpdatedMinutesAgo(3), later.status)
        assertEquals(stringFormat(localized("%lld min ago"), 3L), later.parts.lastOrNull())

        // A scooter's card: whose it is, the walk to it and how far it is, each a part of its own.
        model.selectScooter("bird:near")
        val selected = (model.dock as? ScooterDockContent.Scooter)?.scooter
            ?: throw AssertionError("Expected the scooter card, got ${model.dock}")
        val walk = stringFormat(localized("≈%lld min walk"), unwrap(model.approximateWalkingMinutes(selected)).toLong())
        assertEquals(
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Provider(Bird),
                title = "Bird",
                details = listOf(walk, unwrap(model.formattedDistance(selected))),
            ),
            model.dockLine(at = clock.now),
        )

        // A bay's card: the bay, where it is and the walk to it.
        model.selectParking(bay.id)
        val bayWalk = stringFormat(localized("≈%lld min walk"), unwrap(model.approximateWalkingMinutes(bay)).toLong())
        assertEquals(
            ScooterDockLine(mark = ScooterDockLine.Mark.Provider(Dott), title = bay.bayTitle, details = listOf(bay.name, bayWalk)),
            model.dockLine(at = clock.now),
        )

        // Filters that hide everything: how many, and which filters.
        model.clearSelection()
        model.showProviders(setOf(Pony))
        val filters = (model.dock as? ScooterDockContent.FiltersHideEverything)?.summary
            ?: throw AssertionError("Expected the filters card, got ${model.dock}")
        assertEquals(
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Symbol("line.3.horizontal.decrease"),
                title = filters.title,
                details = listOf(filters.body),
            ),
            model.dockLine(at = clock.now),
        )
        model.resetFilters()

        // A failed refresh is said in the warning colour, at the end of the line.
        api.setFailure(ScooterAPIError.Offline())
        model.retryLoad()
        val refreshFailed = waitUntil { api.calls == 2 && model.loadIssue.value != null && !model.isLoading.value }
        assertTrue(refreshFailed)
        val offline = model.dockLine(at = clock.now)
        assertEquals(nearest.distance, offline.title)
        assertEquals(true, offline.status?.isWarning)

        // Out of date: the data expired and the refresh after that failed.
        clock.advance(400.0)
        model.retryLoad()
        val expired = waitUntil {
            api.calls == 3 && model.loadIssue.value is ScooterLoadIssue.OutOfDate && !model.isLoading.value
        }
        assertTrue(expired)
        assertEquals(
            ScooterDockLine(
                mark = ScooterDockLine.Mark.Symbol("clock"),
                title = localized("These positions are out of date"),
                isWarning = true,
            ),
            model.dockLine(at = clock.now),
        )

        val outsideAPI = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val outside = makeController(outsideAPI)
        outside.updateViewport(lungernRegion, zoom = 14)
        val outsideLoaded = waitUntil { outsideAPI.calls == 1 && outside.lastUpdated.value != null && !outside.isLoading.value }
        assertTrue(outsideLoaded)
        assertEquals(
            ScooterDockLine(mark = ScooterDockLine.Mark.Symbol("map"), title = localized("No scooter data here yet")),
            outside.dockLine(at = Instant.now()),
        )

        val failing = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        failing.setFailure(ScooterAPIError.HttpStatus(503))
        val waiting = makeController(failing)
        waiting.refresh()
        val failed = waitUntil { failing.calls == 1 && waiting.loadIssue.value != null && !waiting.isLoading.value }
        assertTrue(failed)
        assertEquals(
            ScooterDockLine(mark = ScooterDockLine.Mark.Symbol("hourglass"), title = localized("Waiting for scooter data")),
            waiting.dockLine(at = Instant.now()),
        )
    }

    /**
     * The card of what is chosen on the map opens in the panel, so choosing opens a folded panel. Nothing else
     * does: the rider folded it.
     */
    @Test
    fun choosingAScooterOrABayUnfoldsThePanelAndNothingElseDoes() = runTest {
        val bay = ScooterParking(
            id = "dott:bay", provider = "dott", name = "Rue Faidherbe",
            latitude = 47.3769, longitude = 8.5417, mandatory = true,
        )
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(scooter(id = "one", provider = "lime"), scooter(id = "two", provider = "bird")),
                parking = listOf(bay),
            ),
        )
        val model = makeController(api)
        assertFalse(model.isPanelCollapsed.value)
        model.updateViewport(zurichRegion, zoom = 16)
        val loaded = waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)

        model.setPanelCollapsed(true)
        model.showProviders(setOf(Lime))
        model.showAllProviders()
        model.refresh()
        val refreshed = waitUntil { api.calls == 2 && !model.isLoading.value }
        assertTrue(refreshed)
        model.clearSelection()
        assertTrue(model.isPanelCollapsed.value)

        model.selectScooter("lime:one")
        assertFalse(model.isPanelCollapsed.value)

        // Folded with a card open, the panel stays folded as the card closes,
        // and opens for the next scooter.
        model.setPanelCollapsed(true)
        model.selectScooter(null)
        assertTrue(model.isPanelCollapsed.value)
        model.selectScooter("bird:two")
        assertFalse(model.isPanelCollapsed.value)

        model.setPanelCollapsed(true)
        model.selectParking(bay.id)
        assertFalse(model.isPanelCollapsed.value)
        model.setPanelCollapsed(true)
        model.clearSelection()
        assertTrue(model.isPanelCollapsed.value)
    }

    /**
     * The line wraps as a paragraph does, but between its parts: "6 min ago" goes whole to the next row rather
     * than leave "6" at the end of the first.
     */
    @Test
    fun theFoldedLineWrapsBetweenItsPartsAndNeverInsideOne() {
        val row = 20.0
        fun frames(widths: List<Double>, width: Double): List<ScreenRect> = PartsFlow.frames(
            of = widths.map { ScreenSize(it, row) },
            width = width,
            spacing = 4.0,
            wrapped = { index, across -> ScreenSize(across, row * ceil(widths[index] / across)) },
        )

        // Side by side while they fit, with a space between.
        assertEquals(
            listOf(rect(0, 0, 100, row), rect(104, 0, 50, row), rect(158, 0, 80, row)),
            frames(listOf(100.0, 50.0, 80.0), 300.0),
        )
        // The part that doesn't fit the rest of the row starts the next one, whole.
        assertEquals(
            listOf(rect(0, 0, 100, row), rect(104, 0, 50, row), rect(0, row, 150, row)),
            frames(listOf(100.0, 50.0, 150.0), 300.0),
        )
        // Only a part wider than a row wraps, in rows of its own.
        assertEquals(
            listOf(rect(0, 0, 100, row), rect(0, row, 300, 2 * row), rect(0, 3 * row, 50, row)),
            frames(listOf(100.0, 450.0, 50.0), 300.0),
        )
        // Nothing to lay out takes no room.
        assertEquals(emptyList<ScreenRect>(), frames(emptyList(), 300.0))
    }

    // The fold of a partly open iPhone Duo.

    @Test
    fun theFoldIsTheActiveDivisionMovedIntoWindowCoordinates() {
        val screen = rect(0, 24, 669, 927)
        assertEquals(rect(0, 465, 669, 20), ScooterFold.frame(among = listOf(rect(0, 441, 669, 20)), container = screen))
        assertNull(ScooterFold.frame(among = emptyList(), container = screen))
        // Flat, a fold has no width.
        assertNull(ScooterFold.frame(among = listOf(rect(465, 0, 0, 669)), container = screen))
        assertTrue(ScooterFold.isAcross(rect(0, 465, 669, 20)))
        assertFalse(ScooterFold.isAcross(rect(465, 0, 20, 669)))
    }

    @Test
    fun standingLikeALaptopTheSearchBarStartsUnderTheFold() {
        val upright = rect(0, 30, 669, 921)
        assertEquals(455.0, ScooterFold.chromeTop(below = rect(0, 465, 669, 20), container = upright), 0.0)
        assertEquals(0.0, ScooterFold.chromeTop(below = null, container = upright), 0.0)
        assertEquals(0.0, ScooterFold.chromeTop(below = rect(465, 0, 20, 669), container = upright), 0.0)
    }

    @Test
    fun openLikeABookThePanelKeepsToItsHalf() {
        val fold = rect(465, 0, 20, 669)
        // The status bar on the trailing side: the panel has room to spare.
        assertEquals(
            380.0,
            ScooterFold.panelWidth(380.0, beside = fold, container = rect(0, 0, 891, 669), inset = 16.0, rightToLeft = false),
            0.0,
        )
        // On the leading side, with a wider fold, the panel stops short of it.
        assertEquals(
            379.0,
            ScooterFold.panelWidth(
                380.0, beside = rect(455, 0, 40, 669),
                container = rect(60, 0, 891, 669), inset = 16.0, rightToLeft = false,
            ),
            0.0,
        )
        // Right to left the panel is on the right.
        assertEquals(
            379.0,
            ScooterFold.panelWidth(
                380.0, beside = rect(456, 0, 40, 669),
                container = rect(0, 0, 891, 669), inset = 16.0, rightToLeft = true,
            ),
            0.0,
        )
        assertEquals(
            ScooterFold.minimumPanelWidth,
            ScooterFold.panelWidth(380.0, beside = rect(200, 0, 20, 669), container = rect(0, 0, 891, 669), inset = 16.0, rightToLeft = false),
            0.0,
        )
        assertEquals(
            380.0,
            ScooterFold.panelWidth(380.0, beside = rect(0, 300, 891, 20), container = rect(0, 0, 891, 669), inset = 16.0, rightToLeft = false),
            0.0,
        )
        assertEquals(
            380.0,
            ScooterFold.panelWidth(380.0, beside = null, container = rect(0, 0, 891, 669), inset = 16.0, rightToLeft = false),
            0.0,
        )
    }

    @Test
    fun theMapShowsOnTheFarSideOfAFoldFromThePanelAndAboveOneAcrossIt() {
        val book = rect(465, 0, 20, 669)
        val panel = rect(16, 16, 380, 300)
        assertEquals(FoldSide.Right, ScooterMapCameraPolicy.side(of = book, panel = panel, rightToLeft = false))
        assertEquals(
            FoldSide.Left,
            ScooterMapCameraPolicy.side(of = book, panel = panel.offsetBy(dx = 539.0, dy = 0.0), rightToLeft = true),
        )
        assertEquals(FoldSide.Right, ScooterMapCameraPolicy.side(of = book, panel = null, rightToLeft = false))
        assertEquals(FoldSide.Left, ScooterMapCameraPolicy.side(of = book, panel = null, rightToLeft = true))
        assertEquals(FoldSide.Above, ScooterMapCameraPolicy.side(of = rect(0, 465, 669, 20), panel = null, rightToLeft = false))
    }

    @Test
    fun besideAFoldTheMapCentresInTheHalfItShowsOn() {
        // Open like a book: beside the panel, then past the fold.
        val besidePanel = rect(396, 0, 555, 669)
        val book = rect(465, 0, 20, 669)
        assertEquals(
            rect(485, 0, 466, 669),
            ScooterMapCameraPolicy.visibleRect(besidePanel, safeTop = 0.0, beside = book, on = FoldSide.Right),
        )
        assertEquals(
            rect(0, 0, 465, 669),
            ScooterMapCameraPolicy.visibleRect(rect(0, 0, 555, 669), safeTop = 0.0, beside = book, on = FoldSide.Left),
        )

        // Standing like a laptop: the search bar and the dock lie under the
        // fold and cover nothing above it.
        val laptop = rect(0, 465, 669, 20)
        val betweenSearchAndDock = rect(0, 560, 669, 200)
        assertEquals(
            rect(0, 30, 669, 435),
            ScooterMapCameraPolicy.visibleRect(betweenSearchAndDock, safeTop = 30.0, beside = laptop, on = FoldSide.Above),
        )
        // A search bar above the fold still covers the map.
        assertEquals(
            rect(0, 110, 669, 355),
            ScooterMapCameraPolicy.visibleRect(rect(0, 110, 669, 650), safeTop = 30.0, beside = laptop, on = FoldSide.Above),
        )

        // With hardly any room left beside it, the fold is let be.
        assertEquals(
            besidePanel,
            ScooterMapCameraPolicy.visibleRect(besidePanel, safeTop = 0.0, beside = rect(920, 0, 20, 669), on = FoldSide.Right),
        )
    }

    // The keyboard's shortcuts.

    @Test
    fun theKeyboardsShortcutsEachHaveTheirOwnKeys() {
        val keys = ScooterKeyCommand.entries.map { "${it.modifiers} ${it.key.character}" }
        assertEquals("$keys", keys.size, keys.toSet().size)
        assertEquals(setOf(ScooterKeyCommand.Modifier.Command), ScooterKeyCommand.Search.modifiers)
        assertEquals(ScooterKeyCommand.Search.key, ScooterKeyCommand.Filters.key)
        assertEquals(
            setOf(ScooterKeyCommand.Modifier.Command, ScooterKeyCommand.Modifier.Option),
            ScooterKeyCommand.Filters.modifiers,
        )
        assertEquals(ScooterKeyCommand.Key.escape, ScooterKeyCommand.Close.key)
        assertEquals('\\', ScooterKeyCommand.Fold.key.character)
        // Only "/" and Esc go without ⌘.
        assertEquals(
            setOf(ScooterKeyCommand.SearchWithSlash, ScooterKeyCommand.Close),
            ScooterKeyCommand.entries.filter { ScooterKeyCommand.Modifier.Command !in it.modifiers }.toSet(),
        )
    }

    /**
     * The keys a sheet or a popover doesn't take go on to the screen that presented it: while the filters or
     * Settings are open the screen makes none, so that a "/" typed there, or an Esc meant for it, stays there.
     */
    @Test
    fun theShortcutsStandDownWhileTheFiltersOrSettingsAreOpen() {
        for (layout in listOf(ScooterChromeLayout.Dock, ScooterChromeLayout.Panel)) {
            for (isSearching in listOf(false, true)) {
                for (hasCard in listOf(false, true)) {
                    val situation = ScooterKeyCommand.Situation(
                        layout = layout,
                        isSearching = isSearching,
                        isPresenting = true,
                        hasCard = hasCard,
                    )
                    assertEquals("$situation", emptyList<ScooterKeyCommand>(), ScooterKeyCommand.available(situation))
                }
            }
        }
    }

    @Test
    fun slashSearchesOnlyWhileTheSearchsFieldIsntThereToTakeIt() {
        val atRest = ScooterKeyCommand.available(ScooterKeyCommand.Situation(layout = ScooterChromeLayout.Panel))
        assertTrue(ScooterKeyCommand.SearchWithSlash in atRest)
        assertTrue(ScooterKeyCommand.Search in atRest)

        val searching = ScooterKeyCommand.available(
            ScooterKeyCommand.Situation(layout = ScooterChromeLayout.Panel, isSearching = true),
        )
        assertFalse(ScooterKeyCommand.SearchWithSlash in searching)
        // ⌘ keys aren't typed into the field: they still go.
        assertTrue(ScooterKeyCommand.Search in searching)
        assertTrue(ScooterKeyCommand.NearMe in searching)
    }

    @Test
    fun escClosesTheSearchFirstThenTheCardAndIsLeftAloneWithNothingToClose() {
        val panel = ScooterChromeLayout.Panel
        val dock = ScooterChromeLayout.Dock
        fun situation(layout: ScooterChromeLayout, isSearching: Boolean = false, hasCard: Boolean = false) =
            ScooterKeyCommand.Situation(layout = layout, isSearching = isSearching, hasCard = hasCard)
        assertEquals(
            ScooterKeyCommand.Closing.Search,
            ScooterKeyCommand.closing(situation(panel, isSearching = true, hasCard = true)),
        )
        assertEquals(
            ScooterKeyCommand.Closing.Search,
            ScooterKeyCommand.closing(situation(dock, isSearching = true, hasCard = true)),
        )
        assertEquals(ScooterKeyCommand.Closing.Card, ScooterKeyCommand.closing(situation(panel, hasCard = true)))
        assertEquals(ScooterKeyCommand.Closing.Search, ScooterKeyCommand.closing(situation(dock, isSearching = true)))
        assertNull(ScooterKeyCommand.closing(situation(panel)))

        assertFalse(ScooterKeyCommand.Close in ScooterKeyCommand.available(situation(panel)))
        assertTrue(ScooterKeyCommand.Close in ScooterKeyCommand.available(situation(dock, hasCard = true)))
        assertTrue(ScooterKeyCommand.Close in ScooterKeyCommand.available(situation(dock, isSearching = true)))
    }

    @Test
    fun foldingStandsBesideAPanelAndLocatingNotWhileLocating() {
        val panel = ScooterKeyCommand.Situation(layout = ScooterChromeLayout.Panel)
        assertTrue(ScooterKeyCommand.Fold in ScooterKeyCommand.available(panel))
        assertFalse(
            ScooterKeyCommand.Fold in ScooterKeyCommand.available(ScooterKeyCommand.Situation(layout = ScooterChromeLayout.Dock)),
        )
        assertEquals(localized("Collapse panel"), ScooterKeyCommand.Fold.title(panel))
        assertEquals(localized("Expand panel"), ScooterKeyCommand.Fold.title(panel.copy(isFolded = true)))
        assertFalse(ScooterKeyCommand.NearMe in ScooterKeyCommand.available(panel.copy(isLocating = true)))
    }

    @Test
    fun theShortcutsAreNamedInEveryLanguage() {
        for (language in listOf("en", "de", "fr", "it", "nl", "nb", "pt", "es", "is")) {
            val strings = unwrap(ScooterLanguage.fromRawValue(language)).strings
            for (key in listOf(
                "Search", "Zoom in", "Zoom out", "Close", "Near me", "Filters", "Settings", "Collapse panel",
                "Expand panel", "Map",
            )) {
                val name = strings[key]
                assertNotNull("$language: $key", name)
                assertFalse("$language: $key", name!!.isEmpty())
            }
        }
    }

    /** The menu bar lists each shortcut once, with Settings in the app's menu; "/", ⌘= and Esc stand in for others or close, and stay off it. */
    @Test
    fun theMenuBarListsEveryShortcutButTheOnesThatStandInOnce() {
        val listed = (ScooterMenuBar.map + ScooterMenuBar.view).flatten() + ScooterKeyCommand.Settings
        assertEquals("$listed", listed.size, listed.toSet().size)
        assertEquals(
            setOf(ScooterKeyCommand.SearchWithSlash, ScooterKeyCommand.ZoomInWithoutShift, ScooterKeyCommand.Close),
            ScooterKeyCommand.entries.toSet() - listed.toSet(),
        )
        assertEquals(AppleMapStyle.entries, ScooterMenuBar.view.first().mapNotNull { it.mapStyle })
        // The iPhone's check that a phone shows no menu bar is the app's: Android has none of its own.
    }

    /**
     * The keyboard's frame, turned into the window's coordinates, limits the search only when it covers the
     * window's bottom.
     */
    @Test
    fun theSearchEndsAboveOnlyAKeyboardThatCoversTheWindowsBottom() {
        // A phone: the window is the screen, and the keyboard's top is where it was.
        assertEquals(596.0, KeyboardOverlap.top(of = rect(0, 596, 402, 278), windowHeight = 874.0), 0.0)
        // Its shortcuts bar alone, with a hardware keyboard.
        assertEquals(1_312.0, KeyboardOverlap.top(of = rect(0, 1_312, 1_032, 64), windowHeight = 1_376.0), 0.0)
        // Gone: below the window.
        assertEquals(Double.POSITIVE_INFINITY, KeyboardOverlap.top(of = rect(0, 874, 402, 278), windowHeight = 874.0), 0.0)
        // A Stage Manager window 200 pt down the screen, 700 tall, over a keyboard
        // whose top is 820 down the screen: 620 into the window.
        assertEquals(620.0, KeyboardOverlap.top(of = rect(-100, 620, 1_376, 300), windowHeight = 700.0), 0.0)
        // The same window ending above the keyboard.
        assertEquals(Double.POSITIVE_INFINITY, KeyboardOverlap.top(of = rect(-100, 760, 1_376, 300), windowHeight = 700.0), 0.0)
        // A floating keyboard: an empty frame, or one over the middle of the window.
        assertEquals(Double.POSITIVE_INFINITY, KeyboardOverlap.top(of = rect(0, 0, 0, 0), windowHeight = 874.0), 0.0)
        assertEquals(Double.POSITIVE_INFINITY, KeyboardOverlap.top(of = rect(300, 400, 320, 250), windowHeight = 1_000.0), 0.0)
    }

    @Test
    fun zoomingFromTheKeyboardAsksTheMapForAStepEachTime() = runTest {
        val model = makeController(
            StubScooterAPI(ScooterResponse(vehicles = emptyList())),
            locationManager = FakeLocationManager(status = ScooterAuthorizationStatus.Denied),
        )
        assertNull(model.zoomRequest.value)
        model.zoom(by = 1)
        val first = model.zoomRequest.value
        assertEquals(1, first?.steps)
        model.zoom(by = 1)
        assertEquals(1, model.zoomRequest.value?.steps)
        assertNotEquals(first?.token, model.zoomRequest.value?.token)
        model.zoom(by = -1)
        assertEquals(-1, model.zoomRequest.value?.steps)

        assertEquals(500.0, ScooterMapCameraPolicy.distance(1_000.0, zoomedBy = 1), 0.001)
        assertEquals(2_000.0, ScooterMapCameraPolicy.distance(1_000.0, zoomedBy = -1), 0.001)
    }

    // Asking for a rating at a calm map, from the third day with a fresh feed (ctl-1841: riders seldom come back to
    // the app after a ride, and one still using it on the third day likes it). The prompt counts the phone's days in
    // its time zone, which these tests set to UTC, so that the days they mean don't hang on the zone of the machine
    // that runs them.

    @Test
    fun aCalmMapWithAFreshFeedIsTheMomentFromTheThirdDay() = inUTC {
        runTest {
            val clock = TestClock()
            val (second, _) = reviewController(clock, earlierDays = 1)
            assertEquals("Not on the second day", 0, second.reviewMoments.value)
            assertFalse(second.reviewDue)

            // The third day's first fresh feed, on a map at rest: no ride to be back from.
            val (model, api) = reviewController(clock)
            assertEquals(1, model.reviewMoments.value)
            assertTrue(model.reviewDue)

            // Loads while the screen waits leave its wait as it is.
            reload(model, api)
            assertEquals(1, model.reviewMoments.value)
            assertTrue(model.takeReviewMoment())
            assertFalse(model.takeReviewMoment())

            // This version asked.
            reload(model, api)
            assertEquals(1, model.reviewMoments.value)
            assertFalse(model.reviewDue)
        }
    }

    @Test
    fun aTouchEndsTheWaitAndTheNextCalmLoadIsTheNextMoment() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.noteInteraction()
            assertFalse(model.reviewDue)
            assertFalse(model.takeReviewMoment())

            // A scooter's card on the map: the rider is choosing.
            val id = unwrap(model.mapScooters.value.firstOrNull()?.id)
            model.selectScooter(id)
            reload(model, api)
            assertEquals(1, model.reviewMoments.value)
            assertFalse(model.reviewDue)

            model.clearSelection()
            reload(model, api)
            assertEquals(2, model.reviewMoments.value)
            assertTrue(model.takeReviewMoment())
        }
    }

    @Test
    fun aFailedRefreshKeepsTheRestOfTheDayFromAsking() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.noteInteraction()

            api.setFailure(ScooterAPIError.Offline())
            reload(model, api)
            assertNotNull(model.loadIssue.value)
            assertFalse(model.reviewDue)

            // Back online later that day: still no ask.
            api.setFailure(null)
            clock.advance(3_600.0)
            reload(model, api)
            assertNull(model.loadIssue.value)
            assertEquals(1, model.reviewMoments.value)

            // The next day, a calm map asks.
            clock.advance(86_400.0)
            reload(model, api)
            assertEquals(2, model.reviewMoments.value)
            assertTrue(model.reviewDue)
        }
    }

    @Test
    fun leavingEndsTheMomentAndFreshDataOnTheReturnIsTheNext() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.becameInactive()
            assertFalse(model.reviewDue)
            assertFalse(model.takeReviewMoment())

            // Back seconds later: the data on the map is as fresh as a refresh would make it.
            clock.advance(10.0)
            val calls = api.calls
            model.becameActive()
            assertEquals(2, model.reviewMoments.value)
            assertTrue(model.reviewDue)
            assertEquals(calls, api.calls)

            // Gone again before a refresh came in: that load is no moment.
            model.becameInactive()
            clock.advance(20.0 * 60)
            model.becameActive()
            model.becameInactive()
            val refreshed = waitUntil { api.calls == calls + 1 && !model.isLoading.value }
            assertTrue(refreshed)
            assertEquals(2, model.reviewMoments.value)
            assertFalse(model.reviewDue)
        }
    }

    /**
     * The screen's wait for one moment is ended by the next when a touch and a fresh load come within its 5 seconds,
     * the rider panning: the end of that wait leaves the next moment waiting (review-app-bl 1).
     */
    @Test
    fun aWaitEndedByTheNextMomentLeavesThatMomentWaiting() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.noteInteraction()
            reload(model, api)
            assertEquals(2, model.reviewMoments.value)
            model.dropReviewMoment(1)
            assertTrue(model.reviewDue)
            // Something over the map during the second wait ends it.
            model.dropReviewMoment(2)
            assertFalse(model.reviewDue)
        }
    }

    @Test
    fun aLinkEndsTheWaitAndTheNextCalmLoadIsTheNextMoment() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.open(ScooterMapLink())
            assertFalse(model.reviewDue)
            reload(model, api)
            assertEquals(2, model.reviewMoments.value)
            assertTrue(model.reviewDue)
        }
    }

    @Test
    fun delayedDataKeepsTheRestOfTheDayFromAsking() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.noteInteraction()
            val vehicles = listOf(scooter(id = "one", provider = "lime"))
            // Lime's positions 6 minutes old: "Lime data delayed".
            val limeSeenAt = clock.now.addingTimeInterval(-360.0)
            api.setResponse(
                ScooterResponse(
                    vehicles = vehicles,
                    meta = ScooterResponseMetadata(
                        partial = false, stale = true, failedSources = emptyList(), generatedAt = iso(limeSeenAt),
                        staleProviders = mapOf("lime" to iso(limeSeenAt)),
                    ),
                ),
            )
            reload(model, api)
            assertEquals(ScooterDockStatus.Delayed(showing = limeSeenAt, provider = Lime), summaryOf(model.dock).status(at = clock.now))
            assertFalse(model.reviewDue)

            // Up to date again later that day: still no ask.
            api.setResponse(ScooterResponse(vehicles = vehicles))
            clock.advance(3_600.0)
            reload(model, api)
            assertEquals(1, model.reviewMoments.value)
            assertFalse(model.reviewDue)
        }
    }

    /**
     * The cache says an answer is stale while it collects the view's feeds again, as the first answer of a view mostly
     * comes outside Switzerland, where feeds are collected only while someone looks: none of its apps late, the dock
     * says nothing is delayed, and the day is neither a bad one nor one without use (week review, finding 4.1).
     */
    @Test
    fun anAnswerOfFeedsCollectedAgainWithNoneLateIsNoBadDay() = inUTC {
        runTest {
            val clock = TestClock()
            val (model, api) = reviewController(clock)
            model.noteInteraction()
            val vehicles = listOf(scooter(id = "one", provider = "lime"))
            api.setResponse(ScooterResponse(vehicles = vehicles, meta = collectedAgain(clock)))
            reload(model, api)
            assertNull(model.cardStatus)
            assertEquals(ScooterDockStatus.Live, summaryOf(model.dock).status(at = clock.now))
            assertEquals(2, model.reviewMoments.value)
            assertTrue(model.reviewDue)

            // A calm, fresh map later that day asks too.
            model.noteInteraction()
            api.setResponse(ScooterResponse(vehicles = vehicles))
            clock.advance(3_600.0)
            reload(model, api)
            assertEquals(3, model.reviewMoments.value)
            assertTrue(model.reviewDue)
        }
    }

    @Test
    fun anAnswerOfFeedsCollectedAgainWithNoneLateCountsTheDayWithUse() = inUTC {
        runTest {
            val clock = TestClock()
            // The second day: its only answer, of feeds collected again.
            val defaults = InMemoryScooterDefaults()
            ScooterReviewPrompt(defaults = defaults, version = ScooterLinks.appVersion).noteUse(at = clock.now.addingTimeInterval(-86_400.0))
            val vehicles = listOf(scooter(id = "one", provider = "lime"))
            val api = StubScooterAPI(ScooterResponse(vehicles = vehicles, meta = collectedAgain(clock)))
            val second = makeController(api, clock = clock, defaults = defaults)
            reload(second, api)
            assertEquals(0, second.reviewMoments.value)

            // The third day: a calm, fresh map asks.
            clock.advance(86_400.0)
            api.setResponse(ScooterResponse(vehicles = vehicles))
            val (model, _) = reviewController(clock, earlierDays = 0, defaults = defaults, api = api)
            assertEquals(1, model.reviewMoments.value)
            assertTrue(model.reviewDue)
        }
    }

    /** Umeå, whose only app ScootRadar no longer shows, and Bloomington, whose only one is on its winter break. */
    @Test
    fun aTownWhoseAppsAreNoLongerShownOrOnABreakIsNoMomentToAsk() = inUTC {
        runTest {
            val clock = TestClock()
            val fresh = ScooterResponseMetadata(partial = false, failedSources = emptyList(), sources = mapOf("lime_zurich" to "fresh"))
            val towns = listOf(
                GeoPoint(63.8258, 20.2630) to fresh.copy(unsupported = listOf("ryde")),
                GeoPoint(39.1653, -86.5264) to
                    fresh.copy(onBreak = listOf(ScooterProviderAway.OnBreak(Bird, city = "Bloomington", back = "2027-03-15"))),
            )
            for ((town, meta) in towns) {
                val defaults = InMemoryScooterDefaults()
                val earlier = ScooterReviewPrompt(defaults = defaults, version = ScooterLinks.appVersion)
                for (day in 2 downTo 1) earlier.noteUse(at = clock.now.addingTimeInterval(-day * 86_400.0))
                val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = meta))
                val model = makeController(api, clock = clock, defaults = defaults)
                model.updateViewport(MapRegion(town, latitudeDelta = 0.01, longitudeDelta = 0.01), zoom = 16)
                assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
                assertTrue("${model.dock}", model.dock is ScooterDockContent.Summary)
                assertEquals(0, model.reviewMoments.value)

                // Nor is the rest of that day.
                api.setResponse(ScooterResponse(vehicles = listOf(scooter(id = "one", provider = "lime"))))
                model.updateViewport(zurichRegion, zoom = 16)
                assertTrue(waitUntil { api.calls == 2 && model.visibleCount == 1 && !model.isLoading.value })
                assertEquals(0, model.reviewMoments.value)
            }
        }
    }

    @Test
    fun onlyDaysServedByAFeedCountEvenWhenItsFleetIsEmpty() = inUTC {
        runTest {
            val clock = TestClock()
            val defaults = InMemoryScooterDefaults()
            val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), sources = emptyMap(),
            )))
            val (model, _) = reviewController(clock, earlierDays = 0, defaults = defaults, api = api)
            clock.advance(86_400.0)
            reload(model, api)
            assertEquals(0, defaults.integer(forKey = "review-use-days"))
            clock.advance(86_400.0)
            api.setResponse(ScooterResponse(vehicles = emptyList(), meta = ScooterResponseMetadata(
                partial = false, failedSources = emptyList(), shownSince = mapOf("lime" to iso(clock.now)),
            )))
            reload(model, api)
            assertEquals(1, defaults.integer(forKey = "review-use-days"))
        }
    }

    /** The cache's answer while it collects the view's feeds again, none of them late: stale, and no app named. */
    private fun collectedAgain(clock: TestClock) = ScooterResponseMetadata(
        partial = false, stale = true, failedSources = emptyList(), generatedAt = iso(clock.now.addingTimeInterval(-2.0)),
        refreshing = true, followUpMs = 3_000, staleProviders = emptyMap(),
    )

    /** Up to 1.3.0 the app kept the time of the last "Open in" for the ask; an updated app forgets it. */
    @Test
    fun theTimeOfTheLastOpenInKeptUpTo130IsForgotten() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set(Instant.now(), forKey = "review-rental-opened-at")
        defaults.set(2, forKey = "review-use-days")
        makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertNull(defaults.date(forKey = "review-rental-opened-at"))
        assertEquals(2, defaults.integer(forKey = "review-use-days"))
    }

    /** A controller with a fresh feed on the map after `earlierDays` days with one: the third day by default. */
    private fun TestScope.reviewController(
        clock: TestClock,
        earlierDays: Int = 2,
        defaults: InMemoryScooterDefaults = InMemoryScooterDefaults(),
        api: StubScooterAPI = StubScooterAPI(ScooterResponse(vehicles = listOf(scooter(id = "one", provider = "lime")))),
    ): Pair<ScooterMapController, StubScooterAPI> {
        val earlier = ScooterReviewPrompt(defaults = defaults, version = ScooterLinks.appVersion)
        for (day in earlierDays downTo 1) earlier.noteUse(at = clock.now.addingTimeInterval(-day * 86_400.0))
        val model = makeController(api, clock = clock, defaults = defaults)
        model.refresh()
        val loaded = waitUntil { model.lastUpdated.value != null && !model.isLoading.value }
        assertTrue(loaded)
        return model to api
    }

    /** The map refreshed, until the refresh is in. */
    private fun TestScope.reload(model: ScooterMapController, api: StubScooterAPI) {
        val calls = api.calls
        model.refresh()
        val refreshed = waitUntil { api.calls == calls + 1 && !model.isLoading.value }
        assertTrue(refreshed)
    }

    /** Runs `body` with the JVM's time zone, which ZoneId.systemDefault reads, set to UTC. */
    private fun inUTC(body: () -> Unit) {
        val zone = TimeZone.getDefault()
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"))
        try {
            body()
        } finally {
            TimeZone.setDefault(zone)
        }
    }

    /** A CGRect of whole points. */
    private fun rect(x: Number, y: Number, width: Number, height: Number): ScreenRect =
        ScreenRect(x.toDouble(), y.toDouble(), width.toDouble(), height.toDouble())

    private val zurichRegion =MapRegion(GeoPoint(47.3769, 8.5417), latitudeDelta = 0.01, longitudeDelta = 0.01)
    private val bernRegion = zurichRegion.copy(center = GeoPoint(latitude = 46.948, longitude = 7.4474))

    /** A good first fix in Zürich. */
    private val zurichFix: ScooterLocationFix
        get() = ScooterLocationFix(GeoPoint(47.3769, 8.5417), horizontalAccuracy = 25.0, timestamp = Instant.now())

    /** No operator serves Lungern in the tests' catalog (TestCatalog), whose closest cities to it are Bern, Wädenswil and Zürich. */
    private val lungernRegion = MapRegion(GeoPoint(46.7741, 8.1558), latitudeDelta = 0.02, longitudeDelta = 0.02)

    /** Date.distantFuture: the first day of the year 4001. */
    private val distantFuture = Instant.ofEpochSecond(64_092_211_200)

    // No iOS test: the iPhone routes with its own maps, which never refuse a walk the map let through.
    @Test
    fun aWalkTheSiteFindsTooLongOpensInMapsAsOneTheMapFindsTooLong() = runTest {
        // 9,963 m on the Earth's own shape, under the map's ten kilometres; 10,008 m on the site's sphere.
        val origin = GeoPoint(19.43, -99.13)
        val target = ScooterWalkTarget.Scooter(scooter("far", "lime", latitude = 19.52, longitude = -99.13))
        val opened = mutableListOf<ScooterWalkTarget>()
        var asked = 0
        val tooFar = object : WalkingDirectionsClient {
            override suspend fun walkingPath(from: GeoPoint, to: GeoPoint): List<GeoPoint> {
                asked += 1
                throw WalkingDirectionsError(WalkingDirectionsError.Reason.TooFar)
            }
        }
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api, directions = tooFar, openInMaps = { opened += it })
        model.setUserLocation(origin)

        model.showWalkingRoute(target)
        runCurrent()

        assertEquals("The map lets the walk through and asks the site", 1, asked)
        assertNull("No \"Couldn't find a walking route.\" note", model.walk.value)
        assertEquals(listOf<ScooterWalkTarget>(target), opened)
    }

    private fun timedResponse(
        generatedAt: Instant,
        expiresIn: Double,
        parking: List<ScooterParking> = emptyList(),
        parkingExpiresIn: Double? = null,
        clockOffset: Double = 0.0,
    ): ScooterResponse = ScooterResponse(
        vehicles = listOf(scooter(id = "one", provider = "lime")),
        meta = ScooterResponseMetadata(
            partial = false,
            failedSources = emptyList(),
            generatedAt = iso(generatedAt),
            refreshAfterSeconds = 60,
            expiresAt = iso(generatedAt.addingTimeInterval(expiresIn)),
            parkingExpiresAt = parkingExpiresIn?.let { iso(generatedAt.addingTimeInterval(it)) },
        ),
        parking = parking,
        clockOffset = clockOffset,
    )

    /**
     * An answer while the server collects an app's map again: the scooters its sweep has found so far, and where
     * it saw the others last time.
     */
    private fun fillingResponse(
        vehicles: List<Scooter> = emptyList(),
        lastSeen: List<Scooter>,
        seenAt: Instant?,
        generatedAt: Instant,
        stale: Boolean = false,
    ): ScooterResponse = ScooterResponse(
        vehicles = vehicles,
        lastSeenVehicles = lastSeen,
        meta = ScooterResponseMetadata(
            partial = false,
            stale = stale,
            failedSources = emptyList(),
            generatedAt = iso(generatedAt),
            refreshAfterSeconds = 3,
            refreshing = true,
            lastSeenAt = seenAt?.let(::iso),
            expiresAt = iso(generatedAt.addingTimeInterval(300.0)),
        ),
    )

    /** ISO8601DateFormatter: to the second, in UTC. */
    private fun iso(date: Instant): String = DateTimeFormatter.ISO_INSTANT.format(date.truncatedTo(ChronoUnit.SECONDS))

    private fun date(text: String): Instant = OffsetDateTime.parse(text).toInstant()

    // The minimum range (issue #12) and the units chosen in Settings (issue #14).

    /** Settings › Units: Automatic, as before there was a choice, or kilometres or miles, at once everywhere and kept. */
    @Test
    fun chosenUnitsMeasureEveryLengthAtOnceAndAreKept() = runTest {
        val defaults = InMemoryScooterDefaults()
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertEquals(ScooterUnits.Automatic, model.units.value)
        assertEquals(ScooterUnits.Automatic, ScooterUnits.current)
        assertEquals(Locale.US, ScooterLanguage.current.locale)
        assertEquals("1,000 ft", plainSpaces(Scooter.formattedLength(meters = 300.0)))

        model.setUnits(ScooterUnits.Metric)
        assertEquals(ScooterUnits.Metric, ScooterUnits.current)
        assertEquals("metric", defaults.string(forKey = "units"))
        assertEquals("320 m", plainSpaces(Scooter.formattedLength(meters = 320.0)))
        assertEquals(ScooterRangeFilter.Unit.Kilometres, model.rangeUnit)

        model.setUnits(ScooterUnits.Imperial)
        assertEquals("1,000 ft", plainSpaces(Scooter.formattedLength(meters = 300.0)))
        assertTrue(plainSpaces(Scooter.formattedLength(meters = 3_000.0)).endsWith(" mi"))
        assertEquals(ScooterRangeFilter.Unit.Miles, model.rangeUnit)

        val restored = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        assertEquals(ScooterUnits.Imperial, restored.units.value)
        assertEquals(ScooterUnits.Imperial, ScooterUnits.current)

        restored.setUnits(ScooterUnits.Automatic)
        assertEquals("auto", defaults.string(forKey = "units"))
        assertEquals(Locale.US, ScooterLanguage.current.locale)

        defaults.set("furlongs", forKey = "units")
        assertEquals(
            ScooterUnits.Automatic,
            makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults).units.value,
        )
    }

    /**
     * Stuttgart: Lime and Voi give a range and no battery, Bolt both, Dott only its battery, Hopp neither. A scooter
     * that gives a range is read by it; one that only gives its battery by the share of a full battery's range the
     * answer gives for its provider, 10 km when it gives none; one with neither is hidden while a minimum is set.
     */
    @Test
    fun rangeFilterReadsTheRangeOrTheBatteryOfAFullBatterysRange() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = listOf(
                    scooter(id = "lime-far", provider = "lime", battery = null, rangeMeters = 9_000),
                    scooter(id = "voi-near", provider = "voi", battery = null, rangeMeters = 2_000),
                    // Its range is read, not its battery's 90% of Bolt's 29.4 km.
                    scooter(id = "bolt-near", provider = "bolt", battery = 90, rangeMeters = 4_000),
                    // 70% of Dott's 8 km: 5.6 km.
                    scooter(id = "dott-battery", provider = "dott", battery = 70, rangeMeters = null),
                    // 50% of the 10 km of a provider the answer leaves out: 5 km.
                    scooter(id = "jet-battery", provider = "jet", battery = 50, rangeMeters = null),
                    scooter(id = "hopp-unknown", provider = "hopp", battery = null, rangeMeters = null),
                ),
                batteryRanges = mapOf("dott" to 8_000, "bolt" to 29_400),
            ),
        )
        val model = makeController(api, defaults = defaults)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(mapOf("dott" to 8_000, "bolt" to 29_400), model.batteryRanges.value)
        assertEquals(6, model.mapScooters.value.size)
        model.selectScooter("hopp:hopp-unknown")

        // 4.6 km is read as the nearest whole kilometre.
        model.setMinimumRange(4_600)
        assertEquals(5_000, model.minimumRange.value)
        assertEquals(
            setOf("lime:lime-far", "dott:dott-battery", "jet:jet-battery"),
            model.mapScooters.value.map { it.id }.toSet(),
        )
        assertEquals(3, model.visibleCount)
        assertTrue(model.hasActiveFilters)
        assertNull("The scooter with neither is hidden, and its card closes", model.selectedScooterID.value)
        assertEquals(5_000, defaults.integer(forKey = "minimum-range"))
        // Filtered here, one by one: the server is not asked again.
        settle()
        assertEquals(1, api.calls)

        model.setMinimumRange(6_000)
        assertEquals(setOf("lime:lime-far"), model.mapScooters.value.map { it.id }.toSet())

        model.setMinimumRange(40_000)
        assertEquals("No further than the slider's last step", 30_000, model.minimumRange.value)
        model.showProviders(setOf(Voi))
        assertEquals(
            ScooterDockContent.FiltersHideEverything(
                ScooterFilterSummary(hiddenCount = 6, providers = listOf(Voi), minimumRange = 30_000),
            ),
            model.dock,
        )

        model.resetFilters()
        assertEquals(0, model.minimumRange.value)
        assertFalse(model.hasActiveFilters)
        assertEquals(6, model.mapScooters.value.size)
    }

    /**
     * The full battery's ranges are the latest answer's: each answer replaces them, and one without them leaves
     * 10 km for every provider. Lime's 11.5 km: 53% reaches 6 km and 52% does not.
     */
    @Test
    fun theLatestAnswersBatteryRangesAreKept() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val vehicles = listOf(
            scooter(id = "lime-53", provider = "lime", battery = 53, rangeMeters = null),
            scooter(id = "lime-52", provider = "lime", battery = 52, rangeMeters = null),
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = vehicles, batteryRanges = mapOf("lime" to 11_500)))
        val model = makeController(api, defaults = defaults)
        model.setMinimumRange(6_000)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(mapOf("lime" to 11_500), model.batteryRanges.value)
        assertEquals(listOf("lime:lime-53"), model.mapScooters.value.map { it.id })
        // Zoomed in, the scooters are filtered here, one by one: the request carries no minimum.
        assertEquals(0, api.lastMinimumRange)

        // An answer without them: 10 km for Lime too, which neither reaches at 6 km.
        api.setResponse(ScooterResponse(vehicles = vehicles))
        model.refresh()
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(emptyMap<String, Int>(), model.batteryRanges.value)
        assertTrue(model.mapScooters.value.isEmpty())

        // 12 km for Lime: both reach it.
        api.setResponse(ScooterResponse(vehicles = vehicles, batteryRanges = mapOf("lime" to 12_000)))
        model.refresh()
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(setOf("lime:lime-53", "lime:lime-52"), model.mapScooters.value.map { it.id }.toSet())
    }

    /**
     * Zoomed out the server groups the scooters and filters them; it is asked with the minimum range in metres, and
     * what it left out cannot be counted.
     */
    @Test
    fun clusteredRangeFilterIsAppliedByTheServerWhichCannotCountWhatItHides() = runTest {
        val cluster = ScooterCluster(
            id = "12:1:1", latitude = 47.3769, longitude = 8.5417,
            count = 10, providers = mapOf("lime" to 10),
        )
        val meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 12)
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), clusters = listOf(cluster), meta = meta))
        val defaults = InMemoryScooterDefaults()
        defaults.set("imperial", forKey = "units")
        val model = makeController(api, defaults = defaults)
        model.updateViewport(zurichRegion, zoom = 12)
        assertTrue(waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(0, api.lastMinimumRange)

        api.setResponse(ScooterResponse(vehicles = emptyList(), meta = meta))
        // 3 mi, as the slider sets it in miles.
        model.setMinimumRange(ScooterRangeFilter.metres(steps = 3, unit = ScooterRangeFilter.Unit.Miles))
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(12, api.lastZoom)
        assertEquals(4_828, api.lastMinimumRange)
        assertEquals(
            ScooterDockContent.FiltersHideEverything(
                ScooterFilterSummary(hiddenCount = null, providers = emptyList(), minimumRange = 4_828),
            ),
            model.dock,
        )

        // Kilometres chosen read the minimum as 5 km, which the server is asked for again.
        model.setUnits(ScooterUnits.Metric)
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(5_000, api.lastMinimumRange)
    }

    /**
     * Kept in metres, read in whole steps of the unit shown: 5 km set reads "3 mi" in miles, and 5 km again once
     * kilometres are chosen back. A stored value is read the same way.
     */
    @Test
    fun minimumRangeIsReadInWholeStepsOfTheUnitsShown() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        model.setMinimumRange(5_000)
        assertEquals(ScooterRangeFilter.Unit.Kilometres, model.rangeUnit)

        model.setUnits(ScooterUnits.Imperial)
        assertEquals(ScooterRangeFilter.Unit.Miles, model.rangeUnit)
        assertEquals(4_828, model.minimumRange.value)
        assertEquals("3 mi+", plainSpaces(ScooterRangeFilter.label(model.minimumRange.value)))
        model.setUnits(ScooterUnits.Metric)
        assertEquals(5_000, model.minimumRange.value)
        // Automatic is the US's miles here.
        model.setUnits(ScooterUnits.Automatic)
        assertEquals(4_828, model.minimumRange.value)
        // So is German, in the phone's region.
        model.setUnits(ScooterUnits.Metric)
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.De))
        assertEquals(5_000, model.minimumRange.value)
        model.setUnits(ScooterUnits.Automatic)
        assertEquals(4_828, model.minimumRange.value)

        val stored = listOf(
            Triple(4_900, "metric", 5_000), Triple(5_000, "imperial", 4_828), Triple(99_000, "metric", 30_000),
            Triple(-20, "metric", 0), Triple(1_609, "imperial", 1_609), Triple(5_000, "auto", 4_828),
        )
        for ((metres, units, expected) in stored) {
            val restored = InMemoryScooterDefaults()
            restored.set(metres, forKey = "minimum-range")
            restored.set(units, forKey = "units")
            val restoredModel = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = restored)
            assertEquals("Stored $metres in $units", expected, restoredModel.minimumRange.value)
        }

        // A battery minimum kept beside a range, by a build that had both, is forgotten and the range kept, Any too.
        for (range in listOf(5_000, 0)) {
            val both = InMemoryScooterDefaults()
            both.set(60, forKey = "minimum-battery")
            both.set(range, forKey = "minimum-range")
            both.set("metric", forKey = "units")
            val restored = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = both)
            assertEquals(range, restored.minimumRange.value)
            assertEquals(range, both.int(forKey = "minimum-range"))
            assertNull(both.int(forKey = "minimum-battery"))
        }
    }

    /** A link's minimum range takes the place of the rider's, and a link's minimum battery is not read. */
    @Test
    fun aLinkSetsAMinimumRange() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        model.setMinimumRange(3_000)
        model.open(ScooterMapLink(minimumRange = 12_000))
        assertEquals(12_000, model.minimumRange.value)

        model.open(ScooterMapLink("https://scootradar.com/map?minBattery=60&minRange=5000") ?: error("A map link"))
        assertEquals(5_000, model.minimumRange.value)

        // A link that only gives a battery shows the rider's own, as the iPhone does.
        model.open(ScooterMapLink("https://scootradar.com/map?minBattery=60") ?: error("A map link"))
        assertEquals(3_000, model.minimumRange.value)
    }

    @Test
    fun aSecondLinkWithoutAMinimumShowsTheRidersOwnAgain() = runTest {
        // With Any saved, a link with 6 km and then, the app still running, a link to another place with none: the map
        // filtered at 6 km until the app was closed, where the iPhone and the website show Any again.
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults)
        model.open(ScooterMapLink(origin = GeoPoint(47.3769, 8.5417), minimumRange = 6_000))
        assertEquals(6_000, model.minimumRange.value)

        model.open(ScooterMapLink(origin = GeoPoint(46.948, 7.4474)))
        assertEquals(0, model.minimumRange.value)
        assertEquals(null, defaults.int(forKey = "minimum-range"))

        // And the rider's own where one is saved.
        model.setMinimumRange(4_000)
        model.open(ScooterMapLink(origin = GeoPoint(47.3769, 8.5417), minimumRange = 15_000))
        assertEquals(15_000, model.minimumRange.value)
        model.open(ScooterMapLink())
        assertEquals(4_000, model.minimumRange.value)
    }

    @Test
    fun aLinksMinimumRangeIsForItsVisitAlone() = runTest {
        // A friend's link with 10 km over the rider's 6 km shows 10 km, and the rider keeps 6 km on the device for the
        // next launch; the link sends no range_filter, as the rider chose none (review of 14 November 2026, S4; Desk
        // [373]; the website's 1a271490). Before, the link was saved as the rider's minimum, and counted as their choice.
        val defaults = InMemoryScooterDefaults()
        defaults.set("metric", forKey = "units")
        val analytics = RecordingAnalytics()
        fun makeModel() = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults, analytics = analytics)
        val model = makeModel()
        model.setMinimumRange(6_000)
        advanceTimeBy(1_001)
        runCurrent()

        model.open(ScooterMapLink(minimumRange = 10_000))
        advanceTimeBy(1_001)
        runCurrent()
        assertEquals(10_000, model.minimumRange.value)
        assertEquals(6_000, defaults.int(forKey = "minimum-range"))
        // Read in the steps of the units chosen, as the rider's own is: 6 mi, and 10 km again.
        model.setUnits(ScooterUnits.Imperial)
        assertEquals(9_656, model.minimumRange.value)
        model.setUnits(ScooterUnits.Metric)
        assertEquals(10_000, model.minimumRange.value)
        assertEquals(6_000, makeModel().minimumRange.value)

        // A minimum the rider chooses during the visit is theirs: saved and counted, and the link's is over.
        model.setMinimumRange(8_000)
        advanceTimeBy(1_001)
        runCurrent()
        assertEquals(8_000, defaults.int(forKey = "minimum-range"))
        model.open(ScooterMapLink())
        assertEquals(8_000, model.minimumRange.value)
        assertEquals(8_000, makeModel().minimumRange.value)

        // Reset too, where a link set the minimum.
        model.open(ScooterMapLink(minimumRange = 3_000))
        assertEquals(3_000, model.minimumRange.value)
        model.resetFilters()
        assertEquals(0, model.minimumRange.value)
        assertEquals(0, defaults.int(forKey = "minimum-range"))

        assertEquals(
            listOf(
                TrackedEvent("range_filter", value = 6_000),
                TrackedEvent("link_open", result = "map"),
                TrackedEvent("range_filter", value = 8_000),
                TrackedEvent("link_open", result = "map"),
                TrackedEvent("link_open", result = "map"),
                TrackedEvent("filters_reset"),
            ),
            analytics.events.filter { it.name in setOf("range_filter", "link_open", "filters_reset") },
        )
    }

    /**
     * A link's zones, kinds of vehicle and parking bays take the place of the rider's for its visit, as its minimum range
     * does: not saved, nor counted as the rider's choice. A choice of the rider's, Reset too, ends them, and a later link
     * without them, or with a value the web reads as none, shows the rider's own again; the website does the same
     * (clientParams.ts, settingsSetBy and settingsToSave).
     */
    @Test
    fun aLinksZonesVehiclesAndParkingAreForItsVisitAlone() = runTest {
        val defaults = InMemoryScooterDefaults()
        val analytics = RecordingAnalytics()
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api, defaults = defaults, analytics = analytics)
        model.updateViewport(zurichRegion, zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        fun open(address: String) = model.open(ScooterMapLink(address) ?: error("A map link: $address"))
        fun ScooterMapController.shown() = Triple(showsZones.value, vehicleKinds.value, showsParking.value)
        fun launched() = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList())), defaults = defaults).shown()

        // The rider's own: the zones off in Settings, bikes alone and the bays hidden in the Filters.
        model.setShowsZones(false)
        model.chooseVehicleKinds(Bikes)
        model.chooseShowsParking(false)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        val own = Triple(false, Bikes, false)

        open("https://scootradar.com/map?zones=1&vehicles=scooter%2Cbike&parking=1")
        assertEquals(Triple(true, Both, true), model.shown())
        assertTrue(model.hasActiveFilters)
        // The map asks for the link's kinds.
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(Both, api.lastKinds)
        // The rider's own stay saved, and the next launch shows them.
        assertEquals(false, defaults.boolean(forKey = "map-zones"))
        assertEquals("bike", defaults.string(forKey = "vehicles"))
        assertEquals(false, defaults.boolean(forKey = "map-parking"))
        assertEquals(own, launched())

        // A later link without them shows the rider's own again, and so does one with values the web reads as none.
        open("https://scootradar.com/map")
        assertEquals(own, model.shown())
        open("https://scootradar.com/map?zones=1&vehicles=scooter&parking=1")
        assertEquals(Triple(true, Scooters, true), model.shown())
        open("https://scootradar.com/map?zones=on&vehicles=tram&parking=true")
        assertEquals(own, model.shown())

        // A choice of the rider's during the visit is theirs: saved and counted, and the link's is over.
        open("https://scootradar.com/map?zones=1&vehicles=scooter&parking=1")
        model.setShowsZones(false)
        model.chooseVehicleKinds(Both)
        model.chooseShowsParking(false)
        assertEquals(Triple(false, Both, false), model.shown())
        assertEquals("scooter,bike", defaults.string(forKey = "vehicles"))
        open("https://scootradar.com/map")
        assertEquals(Triple(false, Both, false), model.shown())
        assertEquals(Triple(false, Both, false), launched())

        // Reset too, even where the link showed what Reset shows: Scooters and the bays on are then the rider's.
        open("https://scootradar.com/map?vehicles=scooter&parking=1")
        assertEquals(Triple(false, Scooters, true), model.shown())
        model.resetFilters()
        assertEquals(Triple(false, Scooters, true), model.shown())
        assertNull(defaults.string(forKey = "vehicles"))
        assertNull(defaults.boolean(forKey = "map-parking"))
        open("https://scootradar.com/map")
        assertEquals(Triple(false, Scooters, true), model.shown())
        assertEquals(Triple(false, Scooters, true), launched())

        val link = TrackedEvent("link_open", result = "map")
        assertEquals(
            listOf(
                TrackedEvent("zones_toggle", result = "disabled"),
                TrackedEvent("vehicles_filter", result = "bike"),
                TrackedEvent("parking_filter", result = "disabled"),
                link, link, link, link, link,
                TrackedEvent("zones_toggle", result = "disabled"),
                TrackedEvent("vehicles_filter", result = "both"),
                TrackedEvent("parking_filter", result = "disabled"),
                link, link,
                TrackedEvent("filters_reset"),
                link,
            ),
            analytics.events.filter {
                it.name in setOf("zones_toggle", "vehicles_filter", "parking_filter", "link_open", "filters_reset")
            },
        )
    }

    private fun plainSpaces(text: String): String = text.replace('\u00A0', ' ').replace('\u202F', ' ')

    /** The dock's summary, or the test fails. */
    private fun summaryOf(dock: ScooterDockContent): ScooterDockSummary =
        (dock as? ScooterDockContent.Summary)?.summary ?: throw AssertionError("Expected the dock summary, got $dock")
}
