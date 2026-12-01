package com.plhery.scootradar.ui.dock

import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.FakeLocationManager
import com.plhery.scootradar.RecordingAnalytics
import com.plhery.scootradar.StubScooterAPI
import com.plhery.scootradar.TestControllers
import com.plhery.scootradar.TrackedEvent
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.offset
import com.plhery.scootradar.scooter
import com.plhery.scootradar.ui.ScooterMapScreen
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

// The website's StationCard (src/components/StationCard.tsx, StationCard.test.tsx): a bike station's card in the dock,
// its figures, its notice when closed, and its Open in, which says rental_open for a station (docs/bikes-beta.md,
// "Stations").
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class StationCardTest {
    @get:Rule
    val compose = createComposeRule()

    private val controllers = TestControllers()
    private val analytics = RecordingAnalytics()
    private val locale = Locale.getDefault()
    private val rider = GeoPoint(latitude = 47.3769, longitude = 8.5417)

    /** Lime's station 100 m north of the rider, its three e-bikes docked there. */
    private val station = rider.offset(east = 0, north = 100).let { place ->
        ScooterBikeStation(
            id = "lime_zurich:st1", provider = "lime", name = "Hauptbahnhof", latitude = place.latitude,
            longitude = place.longitude, isVirtual = false, isRenting = true, bikes = 3, ebikes = 3, docks = 5,
        )
    }

    @Before
    fun setUp() {
        Locale.setDefault(Locale.US)
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun tearDown() {
        controllers.close()
        ScooterLanguage.current = ScooterLanguage.atLaunch
        Locale.setDefault(locale)
    }

    @Test
    fun theCardNamesTheStationAndCountsItsBikesAndPlaces() {
        val model = showCard(station)

        compose.onNodeWithText("Lime station").assertExists()
        // Its name and the walk there.
        compose.onAllNodesWithText("Hauptbahnhof · ", substring = true).assertCountEquals(1)
        compose.onNodeWithText("e-bikes to rent").assertExists()
        compose.onNodeWithText("places to return").assertExists()
        compose.onNodeWithContentDescription(localized("Directions")).assertExists()

        // Closed as a bay's card is.
        compose.onNodeWithContentDescription(localized("Close station details (bike station)")).performClick()
        compose.waitForIdle()
        assertNull(model.selectedStationID.value)
    }

    @Test
    fun openInSaysRentalOpenForAStation() {
        showCard(station)

        compose.onNodeWithText(stringFormat(localized("Open in %@"), "Lime")).performClick()
        compose.waitForIdle()

        // Lime links no station: its app is opened, as for a scooter its feed links none.
        assertEquals(
            listOf(TrackedEvent("rental_open", provider = "lime", result = "app", target = "station")),
            analytics.events.filter { it.name == "rental_open" },
        )
    }

    @Test
    fun aClosedStationSaysSoAndOpensNothing() {
        showCard(station.copy(isRenting = false))

        compose.onNodeWithText(localized("Bike station closed notice")).assertExists()
        compose.onAllNodesWithText("e-bikes to rent").assertCountEquals(0)
        compose.onAllNodesWithText(stringFormat(localized("Open in %@"), "Lime")).assertCountEquals(0)
        // Directions alone, then the prominent one.
        compose.onNodeWithContentDescription(localized("Directions")).assertExists()
    }

    /** The screen with the station's card open, close up, the rider located 100 m from it. */
    private fun showCard(target: ScooterBikeStation): ScooterMapController {
        val docked = scooter(id = "b1", provider = "lime", latitude = target.latitude, longitude = target.longitude)
            .copy(vehicleType = "ebike", stationID = target.id)
        val model = controllers.make(
            StubScooterAPI(ScooterResponse(vehicles = listOf(docked), stations = listOf(target))),
            locationManager = FakeLocationManager(),
        )
        model.setVehicleKinds(ScooterVehicleKinds.Both)
        model.setUserLocation(rider)
        model.updateViewport(MapRegion(rider, latitudeDelta = 0.004, longitudeDelta = 0.004), zoom = 18, zoomLevel = 18.0)
        assertTrue(controllers.waitUntil { model.lastUpdated.value != null && !model.isLoading.value })
        model.selectStation(target.id)
        assertEquals(target.id, model.selectedStationID.value)
        compose.setContent { ScooterMapScreen(controller = model, map = {}, analytics = analytics.analytics) }
        compose.waitForIdle()
        return model
    }
}
