package com.plhery.scootradar.ui.settings

import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithContentDescription
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.ui.theme.ScootTheme
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith

/** The − and + of a stepper's row: a step a tap, and more of them while one is held, as UIStepper's autorepeat. */
@RunWith(AndroidJUnit4::class)
class FormStepperRowTest {
    @get:Rule
    val compose = createComposeRule()

    private var minutes by mutableStateOf(30)
    private var changes = 0

    @Before
    fun setUp() {
        compose.mainClock.autoAdvance = false
        compose.setContent {
            ScootTheme(dark = false, reduceMotion = true) {
                FormStepperRow("Free minutes", minutes, "$minutes", range = 0..500, step = 5) {
                    minutes = it
                    changes += 1
                }
            }
        }
        compose.mainClock.advanceTimeBy(100)
    }

    /** From the row's end: its padding, and the half's middle, past the other half for the −. */
    private val plus = 39.dp
    private val minus = 86.dp

    private fun press(half: Dp) {
        compose.onNodeWithContentDescription("Free minutes").performTouchInput { down(Offset(width - half.toPx(), centerY)) }
    }

    private fun lift() {
        compose.onNodeWithContentDescription("Free minutes").performTouchInput { up() }
        compose.mainClock.advanceTimeBy(200)
    }

    @Test
    fun aTapIsOneStep() {
        press(plus)
        compose.mainClock.advanceTimeBy(100)
        assertEquals(30, minutes)
        lift()
        assertEquals(35, minutes)
        press(minus)
        compose.mainClock.advanceTimeBy(100)
        lift()
        assertEquals(30, minutes)
        assertEquals(2, changes)
    }

    @Test
    fun aHalfHeldStepsUntilTheFingerLifts() {
        press(plus)
        compose.mainClock.advanceTimeBy(400)
        assertEquals("not before half a second", 30, minutes)
        // Lifted between two steps, which are a tenth of a second apart.
        compose.mainClock.advanceTimeBy(1_250)
        val held = minutes
        assertTrue("$held after 1.65 s", held in 80..95)
        lift()
        assertEquals("lifting the finger is no step of its own", held, minutes)
        compose.mainClock.advanceTimeBy(1_000)
        assertEquals(held, minutes)

        // The next tap is one step again.
        press(minus)
        compose.mainClock.advanceTimeBy(100)
        lift()
        assertEquals(held - 5, minutes)
    }

    @Test
    fun aHalfHeldStopsAtTheEndOfTheRange() {
        minutes = 480
        compose.mainClock.advanceTimeBy(100)
        press(plus)
        compose.mainClock.advanceTimeBy(3_000)
        assertEquals(500, minutes)
        assertEquals(4, changes)
        lift()
        assertEquals(500, minutes)

        press(minus)
        compose.mainClock.advanceTimeBy(100)
        lift()
        assertEquals(495, minutes)
        assertEquals(5, changes)
    }
}
