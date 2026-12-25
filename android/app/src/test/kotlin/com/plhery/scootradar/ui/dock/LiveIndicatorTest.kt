package com.plhery.scootradar.ui.dock

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.MotionDurationScale
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toPixelMap
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.captureToImage
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.ui.theme.ScootTheme
import com.plhery.scootradar.ui.theme.putFramesOnSurfaces
import kotlin.math.abs
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode

/**
 * The live dot's ring goes round every 1.6 s for as long as the map is open (UI-206), and each step of it has the whole
 * window drawn again, the glass's blur with it: thirty steps a second look the same as one at each frame.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = "w200dp-h200dp-xxhdpi")
class LiveIndicatorTest {
    /** The phone's animation speed, as its settings write it: at 2, animations take twice the time. */
    private var animationScale = 1f

    @get:Rule
    val compose = createComposeRule(effectContext = object : MotionDurationScale {
        override val scaleFactor get() = animationScale
    })

    /** How many times what is around the dot was drawn: the dock's words, on the phone. */
    private var drawnAround = 0

    @Test
    fun theRingStartsOverEverySecondAndSixTenths() {
        assertEquals(0f, livePulse(0), 0f)
        assertEquals(0f, livePulse(1_600_000_000), 0f)
        assertEquals(livePulse(400_000_000), livePulse(2_000_000_000), 0f)
        // Eased out: past the middle when half the time is.
        assertTrue(livePulse(800_000_000) > 0.6f)
        assertEquals(1f, livePulse(1_599_999_999), 0.001f)
    }

    @Test
    fun theRingTakesThirtyStepsASecondAndRedrawsNothingAroundIt() {
        show(reduceMotion = false)
        val around = drawnAround
        val looks = List(FRAMES) {
            compose.mainClock.advanceTimeByFrame()
            compose.waitForIdle()
            look()
        }
        val steps = looks.zipWithNext().count { (a, b) -> a != b }
        assertTrue("$steps steps in $FRAMES frames, one in two at most", steps in FRAMES / 3..FRAMES / 2)
        assertEquals("what is around it drawn again", around, drawnAround)
    }

    @Test
    fun theRingGoesAsFastAsThePhonesAnimations() {
        animationScale = 2f
        show(reduceMotion = false)
        val widths = listOf(320L, 1_600L, 1_600L).map { millis ->
            compose.mainClock.advanceTimeBy(millis)
            compose.waitForIdle()
            width()
        }
        // Half its way on after the 1.6 s it takes at the phone's own speed, and back where it was after 3.2 s.
        assertTrue("$widths", widths[1] > widths[0] + 5)
        assertTrue("$widths", abs(widths[2] - widths[0]) <= 1)
    }

    @Test
    fun theRingIsStillUnderReduceMotion() {
        show(reduceMotion = true)
        val first = look()
        compose.mainClock.advanceTimeBy(700)
        compose.waitForIdle()
        assertEquals(first, look())
    }

    private fun show(reduceMotion: Boolean) {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            ScootTheme(dark = false, reduceMotion = reduceMotion) {
                Box(Modifier.testTag("live").background(Color.White).drawBehind { drawnAround += 1 }.padding(6.dp)) {
                    LiveIndicator()
                }
            }
        }
        compose.mainClock.advanceTimeByFrame()
    }

    /** How wide the ring is, in pixels. */
    private fun width(): Int {
        compose.putFramesOnSurfaces()
        val pixels = compose.onNodeWithTag("live").captureToImage().toPixelMap()
        return (0 until pixels.width).count { x -> pixels[x, pixels.height / 2] != Color.White }
    }

    private fun look(): String {
        compose.putFramesOnSurfaces()
        val pixels = compose.onNodeWithTag("live").captureToImage().toPixelMap()
        return (0 until pixels.height).joinToString("") { y ->
            (0 until pixels.width).joinToString("") { x -> pixels[x, y].hashCode().toString(36) }
        }
    }

    private companion object {
        /** The frames of half a second, at 60 a second. */
        const val FRAMES = 30
    }
}
