package com.plhery.scootradar.map

import android.graphics.Bitmap
import android.graphics.Color
import androidx.test.core.app.ApplicationProvider
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterCluster
import com.plhery.scootradar.core.model.ScooterDotState
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Bikes
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Both
import com.plhery.scootradar.core.model.ScooterVehicleKinds.Scooters
import com.plhery.scootradar.ui.dock.chipAccessibilityLabel
import java.util.Locale
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode

/**
 * Bikes beside scooters, in beta (docs/bikes-beta.md): a bike's marker is a rounded square where a scooter's is
 * round, in the same colour with the same initial, and TalkBack names it as a bike; groups and chips count bikes, or
 * vehicles with both kinds.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class BikeMarkersTest {
    private val launchLocale = ScooterLanguage.launchLocale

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

    private fun art() = ScooterMarkerArt(3f, MarkerFonts.of(ApplicationProvider.getApplicationContext()))

    @Test
    fun aScootersPictureKeepsItsNameAndABikesFillsTheCornersOfItsDisc() {
        val art = art()
        for (diameter in listOf(6.0, 14.0, 30.0)) {
            for (showsInitials in listOf(false, true)) {
                val scooter = ScooterMarkerArt.Key(
                    provider = ScooterProvider.Lime,
                    diameter = diameter,
                    state = ScooterDotState.Plain,
                    showsInitials = showsInitials,
                    isDark = false,
                )
                val bike = scooter.copy(isBike = true)
                // A scooter's picture keeps the name it had before bikes.
                assertTrue(scooter.id, !scooter.id.contains("bike"))
                assertEquals(scooter.id + "/bike", bike.id)

                val round = art.image(scooter)
                val square = art.image(bike)
                assertEquals(round.width, square.width)
                assertEquals(round.height, square.height)
                // The same initial on the same colour in the middle; the square's rings reach further.
                assertEquals(round.getPixel(round.width / 2, round.height / 2), square.getPixel(square.width / 2, square.height / 2))
                assertTrue(opaque(square) > opaque(round))
            }
        }

        // 0.78 of the way to the corner of the square around the coloured disc, on its diagonal: past the circle's
        // edge, a tenth of its radius inside the rounded square's.
        for (diameter in listOf(14.0, 30.0)) {
            val scooter = ScooterMarkerArt.Key(ScooterProvider.Lime, diameter, ScooterDotState.Plain, showsInitials = false, isDark = false)
            val round = art.image(scooter)
            val square = art.image(scooter.copy(isBike = true))
            val fill = round.getPixel(round.width / 2, round.height / 2)
            val corner = (round.width / 2 - diameter * 3 / 2 * 0.78).toInt()
            assertEquals("$diameter: the bike's colour reaches the corner", fill, square.getPixel(corner, corner))
            assertTrue("$diameter: the scooter's ring is there", difference(fill, round.getPixel(corner, corner)) > 100)
        }

        // Rounded by 0.28 of its side, as the website's and the iPhone's: its colour ends 0.836 of the way there.
        val bike = art.image(
            ScooterMarkerArt.Key(ScooterProvider.Lime, 30.0, ScooterDotState.Plain, showsInitials = false, isDark = false, isBike = true),
        )
        val past = (bike.width / 2 - 45 * 0.87).toInt()
        assertTrue("the bike's ring is there", difference(bike.getPixel(bike.width / 2, bike.height / 2), bike.getPixel(past, past)) > 100)
    }

    @Test
    fun talkBackNamesABikeAsOne() {
        val scooter = vehicle(type = null, battery = 80)
        assertEquals(MarkerDescription("Lime scooter", "Battery: 80 percent", "show scooter details"), MarkerDescriptions.of(scooter, metres = null))

        val ebike = MarkerDescriptions.of(vehicle(type = "ebike", battery = 60), metres = null)
        assertEquals("Lime e-bike", ebike.label)
        assertEquals("Battery: 60 percent", ebike.value)
        assertEquals("show bike details", ebike.hint)

        val pedal = MarkerDescriptions.of(vehicle(type = "bike", battery = null), metres = null)
        assertEquals("Lime bike", pedal.label)
        assertEquals("Pedal bike", pedal.value)
        assertEquals("show bike details", pedal.hint)

        assertNull(MarkerDescriptions.of(vehicle(type = "ebike", battery = null), metres = null).value)
    }

    @Test
    fun groupsAndChipsCountWhatIsShown() {
        assertEquals("40 scooters", MarkerDescriptions.clusterLabel(40, city = null))
        assertEquals("40 bikes", MarkerDescriptions.clusterLabel(40, city = null, kinds = Bikes))
        assertEquals("1,200 vehicles", MarkerDescriptions.clusterLabel(1_200, city = null, kinds = Both))
        assertEquals("One scooter", MarkerDescriptions.clusterLabel(1, city = null))
        assertEquals("One bike", MarkerDescriptions.clusterLabel(1, city = null, kinds = Bikes))
        assertEquals("One vehicle", MarkerDescriptions.clusterLabel(1, city = "", kinds = Both))
        assertEquals("Zürich, 40 scooters", MarkerDescriptions.clusterLabel(40, city = "Zürich", kinds = Scooters))
        assertEquals("Zürich, one bike", MarkerDescriptions.clusterLabel(1, city = "Zürich", kinds = Bikes))
        assertEquals("Zürich, 40 vehicles", MarkerDescriptions.clusterLabel(40, city = "Zürich", kinds = Both))

        val cluster = ScooterCluster(id = "z", latitude = 47.377, longitude = 8.542, count = 12, providers = mapOf("lime" to 12))
        assertEquals("zoom in to show individual scooters", MarkerDescriptions.of(cluster).hint)
        assertEquals(MarkerDescription("12 bikes", null, "zoom in to show individual bikes"), MarkerDescriptions.of(cluster, Bikes))
        assertEquals(MarkerDescription("12 vehicles", null, "zoom in to show individual vehicles"), MarkerDescriptions.of(cluster, Both))

        assertEquals("Tier, 7 scooters", chipAccessibilityLabel("Tier", 7, isDown = false))
        assertEquals("Tier, 7 bikes", chipAccessibilityLabel("Tier", 7, isDown = false, kinds = Bikes))
        assertEquals("Tier, one bike", chipAccessibilityLabel("Tier", 1, isDown = false, kinds = Bikes))
        assertEquals("Tier, 7 vehicles", chipAccessibilityLabel("Tier", 7, isDown = false, kinds = Both))
        assertEquals("Tier", chipAccessibilityLabel("Tier", 7, isDown = true, kinds = Both))
    }

    private fun difference(one: Int, other: Int): Int =
        kotlin.math.abs(Color.red(one) - Color.red(other)) +
            kotlin.math.abs(Color.green(one) - Color.green(other)) +
            kotlin.math.abs(Color.blue(one) - Color.blue(other))

    private fun opaque(picture: Bitmap): Int {
        var count = 0
        for (x in 0 until picture.width) for (y in 0 until picture.height) if (Color.alpha(picture.getPixel(x, y)) > 128) count += 1
        return count
    }

    private fun vehicle(type: String?, battery: Int?): Scooter = Scooter(
        provider = "lime",
        latitude = 47.3769,
        longitude = 8.5417,
        battery = battery,
        vehicleID = "one",
        vehicleType = type,
    )
}
