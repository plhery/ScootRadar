package com.plhery.scootradar.map

import android.graphics.Color
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScreenPoint
import com.plhery.scootradar.core.model.ScreenRect
import com.plhery.scootradar.core.model.localized
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode
import java.util.Locale
import kotlin.math.abs
import kotlin.math.roundToInt

// The website's createStationIcon and its station markers (src/components/MapComponent.tsx): a bike station's sign on
// the map, what a tap on it does and what TalkBack reads of it (docs/bikes-beta.md, "Stations").
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class BikeStationSignsTest {
    private val density = 3f
    private val art = ScooterMarkerArt(density, MarkerFonts.of(ApplicationProvider.getApplicationContext()))
    private val locale = Locale.getDefault()
    private val language = ScooterLanguage.current
    private val centre = GeoPoint(47.3769, 8.5417)
    private val station = ScooterBikeStation(
        id = "lime_zurich:st1", provider = "lime", name = "Hauptbahnhof", latitude = centre.latitude,
        longitude = centre.longitude, isVirtual = false, isRenting = true, bikes = 4, ebikes = 4, docks = 2,
    )

    @Before
    fun setUp() {
        Locale.setDefault(Locale.US)
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun tearDown() {
        Locale.setDefault(locale)
        ScooterLanguage.current = language
    }

    private fun scene(
        selections: MutableList<String?> = mutableListOf(),
        stationSelections: MutableList<String?> = mutableListOf(),
        parkingSelections: MutableList<String?> = mutableListOf(),
        events: MutableList<Pair<String, String?>> = mutableListOf(),
        cargo: MutableList<Boolean> = mutableListOf(),
    ) = ScooterMarkerScene(
        art,
        onSelectionChange = { selections += it },
        onParkingSelectionChange = { parkingSelections += it },
        onStationSelectionChange = { stationSelections += it },
        track = { name, provider, holdsCargo ->
            events += name to provider
            cargo += holdsCargo
        },
        now = { 100.0 },
        animates = { true },
    )

    // The sign

    @Test
    fun aSignSaysWhatItsStationHolds() {
        fun key(of: ScooterBikeStation) = ScooterMarkerArt.StationKey.of(of, isSelected = false, isDark = false)
        assertEquals(ScooterMarkerArt.StationKey.State.Bikes, key(station).state)
        assertEquals("4", key(station).count)
        assertEquals(ScooterMarkerArt.StationKey.State.Empty, key(station.copy(bikes = 0, ebikes = 0)).state)
        assertEquals(ScooterMarkerArt.StationKey.State.Closed, key(station.copy(isRenting = false)).state)
        assertEquals("–", key(station.copy(isRenting = false)).count)
        assertEquals("99+", key(station.copy(bikes = 250)).count)
        assertTrue(key(station.copy(isVirtual = true)).isVirtual)
        // Each look is a picture of its own.
        val ids = listOf(
            key(station), key(station.copy(bikes = 0)), key(station.copy(isRenting = false)), key(station.copy(isVirtual = true)),
            ScooterMarkerArt.StationKey.of(station, isSelected = true, isDark = false),
            ScooterMarkerArt.StationKey.of(station, isSelected = false, isDark = true),
        ).map { it.id }
        assertEquals(ids.size, ids.toSet().size)
    }

    @Test
    fun aSignStandsOnItsFootAndIsAtLeastATargetWide() {
        val key = ScooterMarkerArt.StationKey.of(station, isSelected = false, isDark = false)
        val plate = art.stationPlateFrame(key)
        // A plate 26 points high, at least 28 wide, 10 above the station: its stem and half its foot.
        assertEquals(26.0, plate.height, 0.0)
        assertTrue(plate.width >= 28.0)
        assertEquals(-10.0, plate.maxY, 1e-9)
        assertEquals(0.0, plate.midX, 1e-9)
        val frame = art.stationFrame(key)
        assertTrue(frame.width >= 44.0)
        assertTrue(frame.height >= 44.0)
        assertTrue(frame.contains(ScreenPoint(0.0, 0.0)))

        // The picture's middle is moved by the layer's offset so that the foot's middle is on the station: seen on an
        // empty one's, which casts no light over its foot.
        val empty = ScooterMarkerArt.StationKey.of(station.copy(bikes = 0, ebikes = 0), isSelected = false, isDark = false)
        val image = art.stationImage(empty)
        val offset = art.stationOffset(empty)
        val footX = image.width / 2
        val footY = (image.height / 2.0 - offset.y * density).roundToInt()
        assertClose(ScooterMapLook.dotColor(ScooterProvider.Lime, isDark = false), image.getPixel(footX, footY))

        // Selected, it is larger.
        val selected = ScooterMarkerArt.StationKey.of(station, isSelected = true, isDark = false)
        assertEquals(30.0, art.stationPlateFrame(selected).height, 0.0)
        assertEquals(-10.0, art.stationPlateFrame(selected).maxY, 1e-9)
    }

    @Test
    fun aSignIsFilledWithItsAppsColourHollowWhenEmptyAndGreyWhenClosed() {
        val lime = ScooterMapLook.dotColor(ScooterProvider.Lime, isDark = false)
        // Inside the plate, in its padding at the end, clear of its inner ring and its count.
        fun inside(of: ScooterBikeStation): Int {
            val key = ScooterMarkerArt.StationKey.of(of, isSelected = false, isDark = false)
            val image = art.stationImage(key)
            val plate = art.stationPlateFrame(key).inPicture(key)
            return image.getPixel(((plate.maxX - 4.5) * density).roundToInt(), (plate.midY * density).roundToInt())
        }
        assertClose(lime, inside(station))
        assertClose(ScooterMapLook.white, inside(station.copy(bikes = 0, ebikes = 0)))
        // Closed: the ground's white at 0.7.
        val closed = inside(station.copy(isRenting = false))
        assertEquals(0.7 * 255, Color.alpha(closed).toDouble(), 3.0)
        assertTrue(Color.red(closed) >= 252 && Color.green(closed) >= 252 && Color.blue(closed) >= 252)
    }

    @Test
    fun aParkingSpotsEdgeIsDashedInItsAppsColour() {
        val lime = ScooterMapLook.dotColor(ScooterProvider.Lime, isDark = false)
        // A row 3 points above the plate, along its top: on the dashed edge, or in the shadow's faint light.
        fun edge(of: ScooterBikeStation): Int {
            val key = ScooterMarkerArt.StationKey.of(of, isSelected = false, isDark = false)
            val image = art.stationImage(key)
            val plate = art.stationPlateFrame(key).inPicture(key)
            val y = ((plate.minY - 3) * density).roundToInt()
            return (((plate.minX + 8) * density).roundToInt() until ((plate.maxX - 8) * density).roundToInt())
                .count { x -> image.getPixel(x, y).let { Color.alpha(it) > 200 && isClose(lime, it) } }
        }
        assertTrue(edge(station.copy(isVirtual = true)) > 0)
        assertEquals(0, edge(station))
    }

    // On the map

    @Test
    fun aTapOnASignOpensItsCardAndCountsIt() {
        val stations = mutableListOf<String?>()
        val events = mutableListOf<Pair<String, String?>>()
        val scene = scene(stationSelections = stations, events = events)
        val map = FlatMarkerMap(centre = centre)
        scene.reconcileStations(listOf(station))

        val sign = scene.stationFrame(station, map)
        scene.tap(ScreenPoint(sign.midX, sign.midY), map)

        assertEquals(listOf<String?>(station.id), stations)
        assertEquals(listOf("station_select" to "lime"), events)
        assertEquals(station.id, scene.appliedStationID)
    }

    /** A station holding cargo bikes is counted as one, for the use counter (docs/analytics.md, "Feature use"). */
    @Test
    fun aTapOnAStationWithCargoBikesSaysSo() {
        for ((held, expected) in listOf(2 to true, 0 to false)) {
            val events = mutableListOf<Pair<String, String?>>()
            val cargo = mutableListOf<Boolean>()
            val scene = scene(events = events, cargo = cargo)
            val map = FlatMarkerMap(centre = centre)
            val holding = station.copy(cargo = held)
            scene.reconcileStations(listOf(holding))
            val sign = scene.stationFrame(holding, map)
            scene.tap(ScreenPoint(sign.midX, sign.midY), map)
            assertEquals(listOf("station_select" to "lime"), events)
            assertEquals(listOf(expected), cargo)
        }
    }

    @Test
    fun aSignIsDrawnAboveTheDotsAndItsPlateTakesATapOverADot() {
        val selections = mutableListOf<String?>()
        val stations = mutableListOf<String?>()
        val scene = scene(selections = selections, stationSelections = stations)
        val map = FlatMarkerMap(centre = centre)
        // A free bike just above the station, under the sign's plate.
        val plate = art.stationPlateFrame(scene.stationKey(station))
        val under = map.point(centre).let { map.at(it.x, it.y + plate.midY) }
        val bike = scooter("free", "lime", at = under)
        scene.reconcile(listOf(bike), revision = 1)
        scene.updateLook(map)
        scene.reconcileStations(listOf(station))

        val features = MarkerFeatures.markers(scene, art)
        val sign = features.single { it.id == "s:${station.id}" }
        val dot = features.single { it.id == "v:${bike.id}" }
        assertTrue(sign.sortKey > dot.sortKey)

        // On the plate, over the dot, the sign is meant.
        val point = map.point(centre)
        scene.tap(ScreenPoint(point.x, point.y + plate.midY), map)
        assertEquals(listOf<String?>(station.id), stations)
        assertTrue(selections.isEmpty())
    }

    /** The review of 23 December 2026: the unseen margin of the sign above took a tap on the plate under it. */
    @Test
    fun aTapOnAPlateOpensItsOwnStationWhateverMarginIsOverIt() {
        val map = FlatMarkerMap(centre = centre)
        val foot = map.point(centre)
        val place = map.at(foot.x, foot.y - 28)
        val above = station.copy(id = "lime_zurich:above", latitude = place.latitude, longitude = place.longitude)
        val plate = art.stationPlateFrame(ScooterMarkerArt.StationKey.of(station, isSelected = false, isDark = false))
        // The cards a tap at y from the lower station opens, with one of the signs selected or none.
        fun opened(listed: List<ScooterBikeStation>, y: Double, selected: String? = null): List<String?> {
            val stations = mutableListOf<String?>()
            val scene = scene(stationSelections = stations)
            scene.reconcileStations(listed)
            scene.applyStationSelection(selected)
            scene.tap(ScreenPoint(foot.x, foot.y + y), map)
            return stations
        }
        for (listed in listOf(listOf(above, station), listOf(station, above))) {
            // Near the top of the lower plate, 4 points over the foot of the sign above.
            assertEquals(listOf<String?>(station.id), opened(listed, plate.minY + 4))
            // The same, the sign above selected.
            assertEquals(listOf<String?>(station.id), opened(listed, plate.minY + 4, selected = above.id))
            // Near the bottom of the upper plate, in the margin over the lower one.
            assertEquals(listOf<String?>(above.id), opened(listed, plate.maxY - 28 - 2))
        }
    }

    @Test
    fun theSelectedSignIsRaisedWithItsNameAndWalkBesideIt() {
        val stations = mutableListOf<String?>()
        val scene = scene(stationSelections = stations)
        val map = FlatMarkerMap(centre = centre)
        scene.reconcileStations(listOf(station))

        // Selected by the controller: not told back to it.
        scene.applyStationSelection(station.id, walk = "3 min")
        assertTrue(stations.isEmpty())
        val features = MarkerFeatures.markers(scene, art)
        val sign = features.single { it.id == "s:${station.id}" }
        assertTrue(sign.isRaised)
        val name = features.single { it.id == "sn:${station.id}" }
        assertTrue(name.isRaised)
        val pill = checkNotNull(scene.stationPill(station))
        assertTrue("its dot is square, as a bike's", pill.isBike)
        assertEquals("Hauptbahnhof", pill.name)
        assertEquals("3 min", pill.time)
        // 9 points right of the plate, level with it.
        val plate = art.stationPlateFrame(scene.stationKey(station))
        assertEquals(plate.maxX + ScooterMarkerScene.STATION_NAME_GAP, name.offset.x - art.pillWidth(pill) / 2, 1e-9)
        assertEquals(plate.midY, name.offset.y, 1e-9)
        // A parking spot of its app's, unnamed, is named by its app.
        val spot = station.copy(id = "lime_zurich:spot", name = "", isVirtual = true)
        scene.reconcileStations(listOf(spot))
        scene.applyStationSelection(spot.id)
        assertEquals("Lime", scene.stationPill(spot)?.name)
        assertNull(scene.stationPill(spot)?.time)

        scene.clearSelection(map)
        scene.clearSelection(map)
        assertEquals(listOf<String?>(null), stations)
        assertTrue(MarkerFeatures.markers(scene, art).none { it.isRaised || it.id.startsWith("sn:") })
    }

    @Test
    fun aTapOnTheMapClosesAStationsCardAsABays() {
        val stations = mutableListOf<String?>()
        val bays = mutableListOf<String?>()
        val scene = scene(stationSelections = stations, parkingSelections = bays)
        val map = FlatMarkerMap(centre = centre)
        scene.reconcileStations(listOf(station))
        scene.applyStationSelection(station.id)
        // A tap on the empty map closes the station's card, as a bay's.
        scene.tap(ScreenPoint(10.0, 400.0), map)
        assertEquals(listOf<String?>(null), stations)
        assertNull(scene.appliedStationID)
        assertTrue(bays.isEmpty())
    }

    // TalkBack

    @Test
    fun talkBackReadsASignAndOpensItsCard() {
        val stations = mutableListOf<String?>()
        val scene = scene(stationSelections = stations)
        val map = FlatMarkerMap(centre = centre)
        scene.reconcileStations(listOf(station))

        val element = MarkerElements.of(scene, map).single { it.key == "s:${station.id}" }
        assertEquals("Lime station · Hauptbahnhof: 4 bikes to rent", element.description.label)
        assertNull(element.description.value)
        assertEquals(localized("show station details (bike station)"), element.description.hint)
        assertEquals(scene.stationFrame(station, map), element.frame)
        assertFalse(MarkerElements.isSelected(element, scene))
        val frame = element.frame
        assertEquals(element.key, MarkerElements.at(ScreenPoint(frame.midX, frame.midY), MarkerElements.of(scene, map), scene, map)?.key)

        MarkerElements.activate(element, scene, map)
        assertEquals(listOf<String?>(station.id), stations)
        assertTrue(MarkerElements.isSelected(MarkerElements.of(scene, map).single { it.key == element.key }, scene))
        assertNotEquals("", MarkerDescriptions.of(station.copy(isRenting = false)).label)
    }

    /** The plate's frame from the station, in its picture's points. */
    private fun ScreenRect.inPicture(key: ScooterMarkerArt.StationKey): ScreenRect {
        val image = art.stationImage(key)
        val offset = art.stationOffset(key)
        val x = image.width / density / 2.0
        val y = image.height / density / 2.0 - offset.y
        return offsetBy(x, y)
    }

    private fun isClose(expected: Long, actual: Int): Boolean =
        abs(((expected shr 16) and 0xFF).toInt() - Color.red(actual)) <= 6 &&
            abs(((expected shr 8) and 0xFF).toInt() - Color.green(actual)) <= 6 &&
            abs((expected and 0xFF).toInt() - Color.blue(actual)) <= 6

    private fun assertClose(expected: Long, actual: Int) {
        assertTrue("#${java.lang.Long.toHexString(expected)} ≠ #${Integer.toHexString(actual)}", isClose(expected, actual) && Color.alpha(actual) > 240)
    }
}
