package com.plhery.scootradar.ui.dock

import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.unit.Density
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
import com.plhery.scootradar.core.model.ScooterLanguageChoice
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
import org.robolectric.annotation.Config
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

    /**
     * On a 360 dp phone, the smallest Android draws for, a third of the card left "cargo bikes among them" no room on
     * one line even at 0.8 of its size: "cargo bikes am…". In every language each label of the station's three figures
     * now shows whole, on two lines at most, broken between words, and no taller than its cell; one that fits on one
     * line stays on one.
     */
    @Test
    @Config(qualifiers = "w360dp-h640dp-xhdpi")
    fun eachLabelOfThreeFiguresShowsWholeOnTheSmallestPhone() {
        val lines = labelLines(fontScale = 1f)
        // In English the cargo bikes' label takes two lines, the other two one.
        assertEquals(2, lines["en cargo bikes among them"])
        assertEquals(1, lines["en bikes to rent (bike station)"])
        assertEquals(1, lines["en places to return (bike station)"])
    }

    /**
     * With text 1.3 times larger, the largest before the figures go one under the other (TextSize.isAccessibility), two
     * lines left "bicicletas de carga entr…": each label shows whole on three at most.
     */
    @Test
    @Config(qualifiers = "w360dp-h640dp-xhdpi")
    fun eachLabelOfThreeFiguresShowsWholeWithLargerText() {
        labelLines(fontScale = 1.3f)
    }

    /**
     * The lines of each label of a station's three figures, its bikes to rent, its cargo bikes and its places, by
     * language and key, once none in any language is cut short, broken mid-word or taller than its cell.
     */
    private fun labelLines(fontScale: Float): Map<String, Int> {
        val model = showCard(station.copy(ebikes = 0, cargo = 2, docks = 6), fontScale)
        val keys = listOf("bikes to rent (bike station)", "cargo bikes among them", "places to return (bike station)")
        val lines = mutableMapOf<String, Int>()
        val cut = mutableListOf<String>()
        for (language in ScooterLanguage.entries) {
            compose.runOnIdle { model.setLanguageChoice(ScooterLanguageChoice.Language(language)) }
            compose.waitForIdle()
            for (key in keys) {
                val label = localized(key)
                val results = mutableListOf<TextLayoutResult>()
                compose.onNodeWithText(label, useUnmergedTree = true).fetchSemanticsNode()
                    .config[SemanticsActions.GetTextLayoutResult].action?.invoke(results)
                val layout = results.single()
                val text = layout.layoutInput.text.text
                val broken = (0 until layout.lineCount - 1).any { line ->
                    val end = layout.getLineEnd(line)
                    end in 1 until text.length && text[end - 1].isLetterOrDigit() && text[end].isLetterOrDigit()
                }
                val short = layout.multiParagraph.didExceedMaxLines || (0 until layout.lineCount).any { layout.isLineEllipsized(it) }
                val clipped = layout.multiParagraph.height > layout.size.height + 1
                if (short || clipped || broken) {
                    val how = listOfNotNull("with …".takeIf { short }, "at the bottom".takeIf { clipped }, "mid-word".takeIf { broken })
                    cut += "${language.rawValue}: \"$label\" cut ${how.joinToString(" and ")}"
                }
                lines["${language.rawValue} $key"] = layout.lineCount
            }
        }
        assertEquals(emptyList<String>(), cut)
        return lines
    }

    /** The screen with the station's card open, close up, the rider located 100 m from it, its text [fontScale] times larger. */
    private fun showCard(target: ScooterBikeStation, fontScale: Float = 1f): ScooterMapController {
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
        compose.setContent {
            val density = LocalDensity.current
            CompositionLocalProvider(LocalDensity provides Density(density.density, density.fontScale * fontScale)) {
                ScooterMapScreen(controller = model, map = {}, analytics = analytics.analytics)
            }
        }
        compose.waitForIdle()
        return model
    }
}
