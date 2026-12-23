package com.plhery.scootradar.core.map

import com.plhery.scootradar.core.generated.ScooterProvider.Companion.Lime
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterParking
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import java.util.Locale
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runTest
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

// The website's visibleStations, selectStation and mapVehicles (src/app/(map)/map/page.tsx): bike stations on the map
// (docs/bikes-beta.md, "Stations").
@OptIn(ExperimentalCoroutinesApi::class)
class ScooterBikeStationsTest {
    private val launchLocale = ScooterLanguage.launchLocale
    private val centre = GeoPoint(47.3769, 8.5417)
    private val region = MapRegion(centre, latitudeDelta = 0.002, longitudeDelta = 0.002)

    /** A Lime station in the middle of the view, with the bike docked there. */
    private val station = ScooterBikeStation(
        id = "lime_zurich:st1", provider = "lime", name = "Hauptbahnhof", latitude = centre.latitude,
        longitude = centre.longitude, isVirtual = false, isRenting = true, bikes = 1, ebikes = 1, docks = 4,
    )
    private val docked = bike(id = "docked").copy(stationID = station.id)
    private val free = bike(id = "free")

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
    fun theCloseUpScaleIsWhereADotTakesItsInitials() {
        // In Zürich, zoom 18 is close up and 17 is not, as on the website (CLOSE_UP_ZOOM 18).
        assertTrue(ScooterMapLook.isCloseUp(zoomLevel = 18.0, latitude = centre.latitude))
        assertFalse(ScooterMapLook.isCloseUp(zoomLevel = 17.0, latitude = centre.latitude))
        // 0.4 m a point at zoom 18 there, 0.8 at 17: the dots take their initials at 0.5.
        assertEquals(0.4044, ScooterMapLook.metresPerPoint(zoomLevel = 18.0, latitude = centre.latitude), 0.0005)
        assertEquals(0.5, ScooterMapLook.closeUpMetresPerPoint, 0.0)
    }

    @Test
    fun signsAreDrawnCloseUpWithBikesForTheAppsShownInView() = runTest {
        val model = loaded(kinds = Both)
        assertEquals(listOf(station), model.mapStations)

        // Further out a docked bike is a dot of its own.
        model.updateViewport(region, zoom = 17, zoomLevel = 17.0)
        assertTrue(model.mapStations.isEmpty())
        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertEquals(listOf(station), model.mapStations)

        // Never with scooters alone.
        model.setVehicleKinds(Scooters)
        assertTrue(model.mapStations.isEmpty())
        model.setVehicleKinds(Bikes)
        assertEquals(listOf(station), model.mapStations)

        // Only for the apps switched on.
        model.toggle(Lime)
        assertTrue(model.mapStations.isEmpty())
        model.toggle(Lime)
        assertEquals(listOf(station), model.mapStations)

        // Only in view.
        val away = MapRegion(GeoPoint(centre.latitude + 0.01, centre.longitude), latitudeDelta = 0.002, longitudeDelta = 0.002)
        model.updateViewport(away, zoom = 18, zoomLevel = 18.0)
        assertTrue(model.mapStations.isEmpty())
    }

    @Test
    fun aDockedBikeIsCountedOnItsSignAndDrawnOnlyWhileItsCardIsOpen() = runTest {
        val model = loaded(kinds = Both)
        assertEquals(setOf("free"), shown(model))
        // The dock's lead still finds it, as the website's list does.
        assertEquals(setOf("docked", "free"), model.leadScooters.mapNotNull { it.vehicleID }.toSet())

        model.selectScooter(docked.id)
        assertEquals(setOf("docked", "free"), shown(model))
        model.selectScooter(null)
        assertEquals(setOf("free"), shown(model))

        // Where the sign is not drawn, the bike is.
        model.updateViewport(region, zoom = 17, zoomLevel = 17.0)
        assertEquals(setOf("docked", "free"), shown(model))
        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertEquals(setOf("free"), shown(model))
        model.toggle(Lime)
        model.toggle(Lime)
        assertEquals(setOf("free"), shown(model))
    }

    /** A brand put on the map since the app's catalog was saved: its signs and groups stay where every app is on. */
    @Test
    fun aStationOfABrandTheAppDoesNotKnowIsDrawnWhereEveryAppIsOn() = runTest {
        val dock = station.copy(id = "new_bike_share_fr:1", provider = "new_bike_share", isDockedShare = true)
        assertEquals("New Bike Share station", dock.title)
        val model = makeController(StubScooterAPI(ScooterResponse(vehicles = emptyList(), stations = listOf(dock))))
        model.setVehicleKinds(Bikes)
        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf(dock), model.mapStations)
        model.toggle(Lime)
        assertTrue(model.mapStations.isEmpty())
    }

    /**
     * A docked share's station, as Citi Bike's, has its sign from zoom 16 (the website's DOCKED_SHARE_ZOOM), its bikes
     * counted on it, where dozens on one point would otherwise be fanned out as dots; a parking spot, as Lime's, keeps
     * the close-up.
     */
    @Test
    fun aDockedSharesSignIsDrawnFromZoom16AndAParkingSpotsCloseUp() = runTest {
        val dock = station.copy(
            id = "lyft_us_new_york:dock", provider = "lyft", name = "Broadway & W 48 St", docks = 16, isDockedShare = true,
        )
        val dockedThere = scooter(id = "station:dock:bike:1", provider = "lyft", latitude = centre.latitude, longitude = centre.longitude)
            .copy(vehicleType = "bike", stationID = dock.id)
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(dockedThere, docked), stations = listOf(dock, station)))
        val model = makeController(api)
        model.setVehicleKinds(Bikes)
        model.updateViewport(region, zoom = 16, zoomLevel = 16.0)
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })

        assertTrue(ScooterMapLook.drawsSign(dock, zoomLevel = 16.0, latitude = centre.latitude))
        assertFalse(ScooterMapLook.drawsSign(dock, zoomLevel = 15.5, latitude = centre.latitude))
        assertFalse(ScooterMapLook.drawsSign(station, zoomLevel = 17.0, latitude = centre.latitude))
        assertEquals(listOf(dock), model.mapStations)
        assertEquals(setOf("docked"), shown(model))

        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertEquals(setOf(dock.id, station.id), model.mapStations.map { it.id }.toSet())
        assertTrue(shown(model).isEmpty())

        model.updateViewport(region, zoom = 15, zoomLevel = 15.0)
        assertTrue(model.mapStations.isEmpty())
        assertEquals(setOf("station:dock:bike:1", "docked"), shown(model))
    }

    @Test
    fun aScooterABayAndAStationAreSelectedOneAtATime() = runTest {
        val bay = ScooterParking(
            id = "lime:bay", provider = "lime", name = "Bay", latitude = centre.latitude, longitude = centre.longitude, mandatory = false,
        )
        val model = loaded(kinds = Both, parking = listOf(bay))

        model.selectStation(station.id)
        assertEquals(station, model.selectedStation)
        assertEquals(ScooterDockContent.Station(station), model.dock)

        model.selectScooter(free.id)
        assertNull(model.selectedStationID.value)
        assertEquals(ScooterDockContent.Scooter(free), model.dock)

        model.selectStation(station.id)
        assertNull(model.selectedScooterID.value)
        model.selectParking(bay.id)
        assertNull(model.selectedStationID.value)
        assertEquals(ScooterDockContent.Parking(bay), model.dock)

        model.selectStation(station.id)
        assertNull(model.selectedParkingID.value)
        model.clearSelection()
        assertNull(model.selectedStationID.value)
        assertNull(model.selectedStation)
    }

    @Test
    fun aStationsCardClosesAsABaysDoes() = runTest {
        val model = loaded(kinds = Both)

        model.selectStation(station.id)
        model.updateViewport(region, zoom = 17, zoomLevel = 17.0)
        assertNull(model.selectedStationID.value)

        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        model.selectStation(station.id)
        // Its app's bikes switched off, which it follows; its scooters off leave it open (Desk [552]).
        model.toggle(Lime, Scooters)
        assertEquals(station.id, model.selectedStationID.value)
        model.toggle(Lime, Scooters)
        model.toggle(Lime, Bikes)
        assertNull(model.selectedStationID.value)
        model.toggle(Lime, Bikes)

        model.selectStation(station.id)
        model.setVehicleKinds(Scooters)
        assertNull(model.selectedStationID.value)
        model.setVehicleKinds(Both)

        model.selectStation(station.id)
        model.updateViewport(MapRegion(GeoPoint(centre.latitude + 0.01, centre.longitude), 0.002, 0.002), zoom = 18, zoomLevel = 18.0)
        assertNull(model.selectedStationID.value)
    }

    @Test
    fun theCardSaysWhereTheStationIsAndHowFarToWalk() = runTest {
        val model = loaded(kinds = Both)
        // Without an origin, the name alone.
        assertEquals("Hauptbahnhof", model.stationSubtitle(station))
        assertNull(model.approximateWalkingMinutes(station))
        model.setUserLocation(GeoPoint(centre.latitude + 0.001, centre.longitude))
        assertEquals(2, model.approximateWalkingMinutes(station))
        assertTrue(model.stationSubtitle(station).startsWith("Hauptbahnhof · "))
        // A parking spot has no name: the walk alone.
        val spot = station.copy(id = "lime_zurich:spot", name = "", isVirtual = true, docks = null)
        assertFalse(model.stationSubtitle(spot).startsWith(" · "))
        assertTrue(model.stationSubtitle(spot).isNotEmpty())
    }

    /**
     * Parking spots off in the Filters hides the operators' bays and closes the bay's card, and the bike apps' parking
     * spots, as Lime's and Pony's, whose card closes and whose bikes are then drawn as free ones (Desk [540]); a dock,
     * as Beryl's, is a station and stays, and so do the vehicles (Desk [543], answer "filter").
     */
    @Test
    fun parkingSpotsOffHidesTheBaysAndTheBikeParkingSpotsButNotTheDocks() = runTest {
        val bay = ScooterParking(
            id = "lime:bay", provider = "lime", name = "Bay", latitude = centre.latitude, longitude = centre.longitude, mandatory = false,
        )
        val spot = station.copy(id = "lime_zurich:spot", name = "", isVirtual = true, docks = null)
        val atSpot = bike(id = "at-spot").copy(stationID = spot.id)
        val api = StubScooterAPI(
            ScooterResponse(vehicles = listOf(docked, atSpot, free), parking = listOf(bay), stations = listOf(station, spot)),
        )
        val model = makeController(api)
        model.setVehicleKinds(Both)
        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        assertEquals(listOf(bay), model.mapParking)
        assertEquals(listOf(station, spot), model.mapStations)
        assertEquals(setOf("free"), shown(model))
        model.selectParking(bay.id)
        assertEquals(ScooterDockContent.Parking(bay), model.dock)

        model.chooseShowsParking(false)
        assertTrue(model.mapParking.isEmpty())
        assertNull(model.selectedParkingID.value)
        assertEquals(listOf(station), model.mapStations)
        assertEquals(setOf("at-spot", "free"), shown(model))
        assertEquals(listOf(bay), model.parking.value)

        model.chooseShowsParking(true)
        assertEquals(listOf(bay), model.mapParking)
        assertEquals(listOf(station, spot), model.mapStations)
        assertEquals(setOf("free"), shown(model))
        // A spot's card closes as a bay's does; a dock's stays open.
        model.selectStation(spot.id)
        model.chooseShowsParking(false)
        assertNull(model.selectedStationID.value)
        model.chooseShowsParking(true)
        model.selectStation(station.id)
        model.chooseShowsParking(false)
        assertEquals(station.id, model.selectedStationID.value)
    }

    private fun TestScope.loaded(
        kinds: ScooterVehicleKinds,
        parking: List<ScooterParking> = emptyList(),
    ): ScooterMapController {
        val api = StubScooterAPI(ScooterResponse(vehicles = listOf(docked, free), parking = parking, stations = listOf(station)))
        val model = makeController(api)
        model.setVehicleKinds(kinds)
        model.updateViewport(region, zoom = 18, zoomLevel = 18.0)
        assertTrue(waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    private fun shown(model: ScooterMapController): Set<String> = model.mapScooters.value.mapNotNull { it.vehicleID }.toSet()

    private fun bike(id: String): Scooter =
        scooter(id = id, provider = "lime", latitude = centre.latitude, longitude = centre.longitude, battery = 60).copy(vehicleType = "ebike")
}
