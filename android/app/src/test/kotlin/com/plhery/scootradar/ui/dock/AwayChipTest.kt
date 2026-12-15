package com.plhery.scootradar.ui.dock

import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.assertCountEquals
import androidx.compose.ui.test.assertIsDisplayed
import androidx.compose.ui.test.hasClickAction
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import com.plhery.scootradar.RecordingAnalytics
import com.plhery.scootradar.StubScooterAPI
import com.plhery.scootradar.TestControllers
import com.plhery.scootradar.TrackedEvent
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.GeoPoint
import com.plhery.scootradar.core.model.MapRegion
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.ui.ScooterMapScreen
import com.plhery.scootradar.ui.theme.PHONE
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

/**
 * The greyed chips of providers gone from the view's town (meta.departed), as Bird and Spin from Dallas on 1 December
 * 2026, or on a seasonal break there (meta.onBreak): buttons TalkBack names as such, not filters, whose tap says the
 * day it left or when its scooters are back in a dialog that OK closes, counted once shown and at each tap.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = PHONE)
class AwayChipTest {
    @get:Rule
    val compose = createComposeRule()

    private val controllers = TestControllers()
    private val locale = Locale.getDefault()

    /** Dallas, outside the tests' catalog. */
    private val dallas = MapRegion(GeoPoint(32.7767, -96.7970), latitudeDelta = 0.01, longitudeDelta = 0.01)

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

    private fun dallas(
        analytics: RecordingAnalytics,
        departed: List<ScooterProviderAway.Departed> = emptyList(),
        onBreak: List<ScooterProviderAway.OnBreak> = emptyList(),
    ): ScooterMapController {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                meta = ScooterResponseMetadata(partial = false, failedSources = emptyList(), departed = departed, onBreak = onBreak),
            ),
        )
        val model = controllers.make(api, analytics = analytics.analytics)
        model.updateViewport(dallas, zoom = 16)
        assertTrue(controllers.waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    @Test
    fun theGreyChipOfAProviderGoneIsAButtonThatSaysTheDayItLeft() {
        val analytics = RecordingAnalytics()
        val model = dallas(
            analytics,
            departed = listOf(
                ScooterProviderAway.Departed(ScooterProvider.Bird, city = "Dallas", left = "2026-12-01"),
                ScooterProviderAway.Departed(ScooterProvider.Spin, city = "Dallas", left = "2026-12-01"),
            ),
        )
        compose.setContent { ScooterMapScreen(controller = model, map = {}, glassBlurs = false) }
        compose.waitForIdle()

        // The dock says why the map is empty, rather than offering other cities.
        compose.onNodeWithText("Bird and Spin have left this area.").assertIsDisplayed()

        val bird = compose.onNode(hasContentDescription("Bird: left this area") and hasClickAction())
        val spin = compose.onNode(hasContentDescription("Spin: left this area") and hasClickAction())
        // In the answer's order.
        assertTrue(spin.fetchSemanticsNode().boundsInRoot.left > bird.fetchSemanticsNode().boundsInRoot.left)
        val semantics = bird.fetchSemanticsNode().config
        assertEquals(Role.Button, semantics.getOrNull(SemanticsProperties.Role))
        // Not a filter: neither shown nor hidden, nor selected.
        assertNull(semantics.getOrNull(SemanticsProperties.StateDescription))
        assertNull(semantics.getOrNull(SemanticsProperties.Selected))
        assertNull(semantics.getOrNull(SemanticsProperties.ToggleableState))

        bird.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Bird has left Dallas").assertIsDisplayed()
        compose.onNodeWithText(
            "Bird stopped renting scooters in Dallas on December 1. Its scooters are no longer on the streets here.",
        ).assertIsDisplayed()

        compose.onNodeWithText("OK").performClick()
        compose.waitForIdle()
        compose.onAllNodesWithText("Bird has left Dallas").assertCountEquals(0)
        assertNull(model.awayExplanation.value)

        // A second tap opens it again, and is counted again; each chip's view is counted once.
        bird.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Bird has left Dallas").assertIsDisplayed()
        val counted = analytics.events.filter { it.name?.startsWith("departed_") == true }
        assertEquals(
            listOf(
                TrackedEvent("departed_view", provider = "bird"),
                TrackedEvent("departed_view", provider = "spin"),
                TrackedEvent("departed_open", provider = "bird"),
                TrackedEvent("departed_open", provider = "bird"),
            ),
            counted,
        )
        // Tapping it chose nothing.
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
        assertTrue(analytics.events.none { it.name?.startsWith("unsupported_") == true })
    }

    @Test
    fun theGreyChipOfAProviderOnABreakSaysWhenItsScootersAreBack() {
        val analytics = RecordingAnalytics()
        val model = dallas(
            analytics,
            onBreak = listOf(ScooterProviderAway.OnBreak(ScooterProvider.Spin, city = "East Lansing", untilClear = true)),
        )
        compose.setContent { ScooterMapScreen(controller = model, map = {}, glassBlurs = false) }
        compose.waitForIdle()

        // No notice of a departure: the season's speaks of breaks.
        compose.onAllNodesWithText("Spin has left East Lansing.").assertCountEquals(0)
        val spin = compose.onNode(hasContentDescription("Spin: on a seasonal break") and hasClickAction())
        assertEquals(Role.Button, spin.fetchSemanticsNode().config.getOrNull(SemanticsProperties.Role))

        spin.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Spin is on a seasonal break").assertIsDisplayed()
        compose.onNodeWithText(
            "Spin has put its scooters away for the season in East Lansing. They’re back once the streets are clear of snow and ice.",
        ).assertIsDisplayed()
        compose.onNodeWithText("OK").performClick()
        compose.waitForIdle()
        compose.onAllNodesWithText("Spin is on a seasonal break").assertCountEquals(0)

        assertEquals(
            listOf(TrackedEvent("on_break_view", provider = "spin"), TrackedEvent("on_break_open", provider = "spin")),
            analytics.events.filter { it.name?.startsWith("on_break_") == true },
        )
    }
}
