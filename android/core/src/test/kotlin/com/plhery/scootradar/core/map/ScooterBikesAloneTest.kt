package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Bolt
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Callabike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Dott
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Nextbike
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.OsloBysykkel
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Ryde
import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Voi
import com.plhery.scootradar.core.model.GeoBounds
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.InMemoryScooterDefaults
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterCatalog
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterDockHint
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterProviderHealth
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

// With Bikes alone chosen, the apps that rent no bikes in the town leave the dock and the Filters, and their parking
// bays the map (docs/bikes-beta.md, "Bikes alone", Desk [796]). What the app rents there says it, never what its feed
// lists at the moment. The last extension of ios/ScootRadarTests/ScooterMapModelTests.swift; which apps rent bikes in
// which town is ScooterCatalogTest's.
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterBikesAloneTest {
    private val oslo = GeoPoint(59.9139, 10.7522)
    private val berlin = GeoPoint(52.52, 13.405)
    private val bergen = GeoPoint(60.3925, 5.3233)
    private val lungern = GeoPoint(46.7741, 8.1558)

    /** Oslo and Bergen, whose apps rent scooters alone, Oslo with its city bikes; and Berlin, where all but Dott rent both. */
    private val catalog = ScooterCatalog.Listed(
        areas = listOf(Bolt, Ryde, Voi).map { it to around(oslo) } + listOf(Bolt, Ryde, Voi).map { it to around(bergen) } +
            listOf(Bolt, Dott, Lime, Voi).map { it to around(berlin) },
        bikeAreas = listOf(OsloBysykkel to around(oslo)) + listOf(Nextbike, Callabike).map { it to around(berlin) },
        areasWithBikes = listOf(Bolt, Lime, Voi).map { it to around(berlin) },
    )

    @Test
    fun osloListsItsBikesAppAndDrawsNoBayOfTheOthers() = runTest {
        val bays = listOf(bay("voi", oslo), bay("ryde", oslo))
        val dock = ScooterBikeStation(
            id = "oslo_bysykkel:1", provider = "oslo_bysykkel", name = "Dock", latitude = oslo.latitude, longitude = oslo.longitude,
            isVirtual = false, isRenting = true, bikes = 0, ebikes = 0, docks = 12,
        )
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), parking = bays, stations = listOf(dock)))
        val model = opened(api, oslo, zoom = 18)

        assertEquals(listOf(OsloBysykkel), model.availableProviders)
        assertEquals(listOf(OsloBysykkel), model.dockChips.map { it.provider })
        assertEquals(listOf(OsloBysykkel), model.filterGroups.flatMap { it.entries }.map { it.provider })
        assertEquals(emptyList<ScooterParking>(), model.mapParking)
        assertEquals(listOf(dock), model.mapStations)
        // A pass is no matter of what the map shows.
        assertTrue(model.passProviders.containsAll(listOf(Bolt, Ryde, Voi, OsloBysykkel)))

        // Scooters, and both: as before.
        model.setVehicleKinds(Scooters)
        assertEquals(setOf(Bolt, Ryde, Voi), model.availableProviders.toSet())
        assertEquals(bays, model.mapParking)
        model.setVehicleKinds(Both)
        assertEquals(setOf(Bolt, Ryde, Voi, OsloBysykkel), model.availableProviders.toSet())
        assertEquals(bays, model.mapParking)
    }

    /** The feeds empty for a moment, Bolt, Lime and Voi stay listed, and so do their bays. Dott and its bays go. */
    @Test
    fun anAppWithBikesStaysListedWithItsBaysWhileItsFeedIsEmpty() = runTest {
        val lime = bay("lime", berlin)
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList(), parking = listOf(bay("dott", berlin), lime)))
        val model = opened(api, berlin, zoom = 17)

        assertEquals(0, model.visibleCount)
        assertEquals(setOf(Bolt, Lime, Voi, Nextbike, Callabike), model.availableProviders.toSet())
        assertEquals(0, model.filterGroups.single().entries.first { it.provider == Lime }.count)
        assertEquals(listOf(lime), model.mapParking)
        model.setVehicleKinds(Both)
        assertTrue(Dott in model.availableProviders)
        assertEquals(2, model.mapParking.size)
    }

    /**
     * Bikes chosen, with no range and every app on, are what was asked for, not a filter that hides vehicles: an answer
     * cut short, which cannot say how many there are, with none in view is "No bikes here", not "No bikes match your
     * filters", whose Show all changed nothing. The badge and Reset still count them.
     */
    @Test
    fun theKindsChosenHideNothing() = runTest {
        val cut = ScooterResponseMetadata(partial = false, failedSources = emptyList(), truncated = true, totalVehicles = 4_000)
        for (kinds in listOf(Bikes, Both)) {
            val model = opened(StubScooterAPI(ScooterResponse(vehicles = emptyList(), meta = cut)), berlin, zoom = 17, kinds = kinds)
            assertEquals(0, (model.dock as ScooterDockContent.Summary).summary.count)
            assertTrue(model.hasActiveFilters)
            model.toggle(Lime)
            assertTrue("${model.dock}", model.dock is ScooterDockContent.FiltersHideEverything)
        }
    }

    /** The card of a bay closes as its app leaves the map. */
    @Test
    fun theOpenCardOfABayThatLeavesTheMapCloses() = runTest {
        val dott = bay("dott", berlin)
        val lime = bay("lime", berlin)
        val model = opened(StubScooterAPI(ScooterResponse(vehicles = emptyList(), parking = listOf(dott, lime))), berlin, zoom = 17, kinds = Both)
        model.selectParking(dott.id)
        assertEquals(dott, model.selectedParking)
        model.setVehicleKinds(Bikes)
        assertEquals(null, model.selectedParking)

        model.setVehicleKinds(Both)
        model.selectParking(lime.id)
        model.setVehicleKinds(Bikes)
        assertEquals(lime, model.selectedParking)
    }

    /** A bike in view, faded or not, lists its app and its bays, whatever the catalog says of the town. */
    @Test
    fun aBikeInViewListsAnAppTheCatalogHoldsForOneOfScootersAlone() = runTest {
        val voi = bay("voi", oslo)
        val bike = bike("voi", oslo)
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(bike), parking = listOf(voi, bay("ryde", oslo))))
        val model = opened(api, oslo, zoom = 17)
        assertEquals(setOf(Voi, OsloBysykkel), model.availableProviders.toSet())
        assertEquals(listOf(voi), model.mapParking)

        // Turned off in the Filters: still listed, to turn on again.
        model.toggle(Voi)
        assertEquals(0, model.visibleCount)
        assertTrue(Voi in model.availableProviders)

        val faded = opened(StubScooterAPI(ScooterResponse(vehicles = emptyList(), lastSeenVehicles = listOf(bike), parking = listOf(voi))), oslo, zoom = 17)
        assertEquals(setOf(Voi, OsloBysykkel), faded.availableProviders.toSet())
        assertEquals(listOf(voi), faded.mapParking)
    }

    /** The groups of an answer for both leave the map until the bikes' comes: an app with scooters alone in one is not listed for it. */
    @Test
    fun aGroupOfScootersAloneListsNoApp() = runTest {
        val group = ScooterCluster(
            id = "o", latitude = oslo.latitude, longitude = oslo.longitude, count = 9, providers = mapOf("voi" to 9), bikeProviders = emptyMap(),
        )
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(), clusters = listOf(group),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), mode = "clusters", zoom = 13),
            ),
        )
        val model = opened(api, oslo, zoom = 13, kinds = Both)
        assertTrue(Voi in model.availableProviders)
        model.setVehicleKinds(Bikes)
        assertEquals(listOf(OsloBysykkel), model.availableProviders)
    }

    /** An app that rents no bikes here is not down when its scooters' feed fails, as the dock lists it nowhere. */
    @Test
    fun anAppLeftOutIsNotDown() = runTest {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                meta = ScooterResponseMetadata(partial = true, failedSources = listOf("norway:voi_no_oslo"), stale = false),
            ),
        )
        val model = opened(api, oslo, zoom = 16)
        assertEquals(ScooterProviderHealth.healthy.downProviders, model.providerHealth.downProviders)
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(listOf(Voi), model.providerHealth.downProviders)
    }

    /** Bergen rents scooters alone: with Bikes the dock says there are none here right now, not that there is no data here. */
    @Test
    fun aTownOfScootersAloneSaysThereAreNoBikesAndNotThatThereIsNoData() = runTest {
        val model = opened(StubScooterAPI(ScooterResponse(vehicles = emptyList())), bergen, zoom = 16)
        assertEquals(emptyList<Any>(), model.availableProviders)
        assertEquals(emptyList<Any>(), model.dockChips)
        val summary = (model.dock as ScooterDockContent.Summary).summary
        assertEquals(0, summary.count)
        assertEquals(ScooterDockHint.EmptyArea, summary.hint)
        assertFalse(summary.everyProviderDown)

        // Where nothing runs at all, the closest cities still.
        model.updateViewport(region(lungern), zoom = 14)
        assertTrue("Expected the closest cities, not ${model.dock}", model.dock is ScooterDockContent.OutsideCoverage)
    }

    /**
     * `bikes_only_view` says how many of the town's apps are left out, once each time Bikes is chosen: not at each answer,
     * nor over the city totals, nor where no app runs, nor with Scooters or both.
     */
    @Test
    fun bikesAloneIsCountedOnceEachTimeItIsChosenWithTheAppsItHides() = runTest {
        val analytics = RecordingAnalytics()
        fun counted() = analytics.events.filter { it.name == "bikes_only_view" }
        fun views(vararg hidden: Int) = hidden.map { TrackedEvent("bikes_only_view", value = it) }
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api, analytics = analytics, catalog = catalog)
        model.updateViewport(region(oslo), zoom = 16)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        assertEquals(views(), counted())

        // Bolt, Ryde and Voi, once the answer is in.
        model.setVehicleKinds(Bikes)
        assertEquals(views(), counted())
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(views(3), counted())
        model.refresh()
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        model.updateViewport(region(berlin), zoom = 16)
        assertTrue(waitUntil { api.calls == 4 && !model.isLoading.value })
        assertEquals(views(3), counted())

        // Chosen again: Dott, in Berlin.
        model.setVehicleKinds(Both)
        assertTrue(waitUntil { api.calls == 5 && !model.isLoading.value })
        model.setVehicleKinds(Bikes)
        assertTrue(waitUntil { api.calls == 6 && !model.isLoading.value })
        assertEquals(views(3, 1), counted())
    }

    @Test
    fun anAppStartedWithBikesAloneIsCountedOverTheFirstTownAndNotOverTheCityTotals() = runTest {
        val defaults = InMemoryScooterDefaults()
        defaults.set("bike", forKey = "vehicles")
        val analytics = RecordingAnalytics()
        fun counted() = analytics.events.filter { it.name == "bikes_only_view" }.map { it.value }
        val api = StubScooterAPI(ScooterResponse(vehicles = emptyList()))
        val model = makeController(api, defaults = defaults, analytics = analytics, catalog = catalog)
        model.updateViewport(region(oslo), zoom = 6)
        assertTrue(waitUntil { api.calls == 1 && !model.isLoading.value })
        assertEquals(emptyList<Int?>(), counted())
        // Where no app runs.
        model.updateViewport(region(lungern), zoom = 14)
        assertTrue(waitUntil { api.calls == 2 && !model.isLoading.value })
        assertEquals(emptyList<Int?>(), counted())

        model.updateViewport(region(bergen), zoom = 14)
        assertTrue(waitUntil { api.calls == 3 && !model.isLoading.value })
        assertEquals(listOf<Int?>(3), counted())
    }

    private fun region(centre: GeoPoint) = MapRegion(centre, latitudeDelta = 0.01, longitudeDelta = 0.01)

    private fun around(centre: GeoPoint) =
        GeoBounds(south = centre.latitude - 0.1, west = centre.longitude - 0.2, north = centre.latitude + 0.1, east = centre.longitude + 0.2)

    private fun bay(provider: String, at: GeoPoint) =
        ScooterParking(id = "$provider:bay", provider = provider, name = "Bay", latitude = at.latitude, longitude = at.longitude, mandatory = false)

    private fun bike(provider: String, at: GeoPoint): Scooter =
        scooter(id = "bike", provider = provider, latitude = at.latitude, longitude = at.longitude).copy(vehicleType = "ebike")

    private fun TestScope.opened(
        api: StubScooterAPI,
        centre: GeoPoint,
        zoom: Int,
        kinds: ScooterVehicleKinds = Bikes,
    ): ScooterMapController {
        val model = makeController(api, catalog = catalog)
        model.setVehicleKinds(kinds)
        model.updateViewport(region(centre), zoom = zoom, zoomLevel = zoom.toDouble())
        assertTrue(waitUntil { api.calls >= 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }
}
