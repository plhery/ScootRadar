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
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterResponse
import com.plhery.scootradar.core.model.ScooterResponseMetadata
import com.plhery.scootradar.ui.ScooterMapScreen
import com.plhery.scootradar.ui.theme.PHONE
import com.plhery.scootradar.umeaRegion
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
 * Ryde's grey chip in Umeå, where ScootRadar no longer shows it (meta.unsupported): a button TalkBack names as such,
 * not a filter, whose tap explains why in a dialog that OK closes, counted once shown and at each tap.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = PHONE)
class UnsupportedChipTest {
    @get:Rule
    val compose = createComposeRule()

    private val controllers = TestControllers()
    private val locale = Locale.getDefault()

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

    private fun umea(analytics: RecordingAnalytics): ScooterMapController {
        val api = StubScooterAPI(
            ScooterResponse(
                vehicles = emptyList(),
                meta = ScooterResponseMetadata(
                    partial = true,
                    failedSources = listOf("unsupported:ryde_app_se_umea"),
                    unsupported = listOf("ryde"),
                ),
            ),
        )
        val model = controllers.make(api, analytics = analytics.analytics)
        model.updateViewport(umeaRegion, zoom = 16)
        assertTrue(controllers.waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    @Test
    fun theGreyChipIsAButtonThatExplainsWhyItsProviderIsNotShown() {
        val analytics = RecordingAnalytics()
        val model = umea(analytics)
        compose.setContent { ScooterMapScreen(controller = model, map = {}, glassBlurs = false) }
        compose.waitForIdle()

        // The dock says why the map is empty, rather than offering other cities.
        compose.onNodeWithText("ScootRadar no longer shows Ryde here.").assertIsDisplayed()

        val chip = compose.onNode(hasContentDescription("Ryde: no longer shown here") and hasClickAction())
        val semantics = chip.fetchSemanticsNode().config
        assertEquals(Role.Button, semantics.getOrNull(SemanticsProperties.Role))
        // Not a filter: neither shown nor hidden, nor selected.
        assertNull(semantics.getOrNull(SemanticsProperties.StateDescription))
        assertNull(semantics.getOrNull(SemanticsProperties.Selected))
        assertNull(semantics.getOrNull(SemanticsProperties.ToggleableState))

        chip.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Ryde isn’t shown here").assertIsDisplayed()
        compose.onNodeWithText(
            "Unfortunately, ScootRadar can no longer show Ryde’s scooters in this area. You can still find them in the Ryde app.",
        ).assertIsDisplayed()

        compose.onNodeWithText("OK").performClick()
        compose.waitForIdle()
        compose.onAllNodesWithText("Ryde isn’t shown here").assertCountEquals(0)
        assertNull(model.unsupportedExplanation.value)

        // A second tap opens it again, and is counted again; the chip's view is counted once.
        chip.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Ryde isn’t shown here").assertIsDisplayed()
        val counted = analytics.events.filter { it.name?.startsWith("unsupported_") == true }
        assertEquals(
            listOf(
                TrackedEvent("unsupported_view", provider = "ryde"),
                TrackedEvent("unsupported_open", provider = "ryde"),
                TrackedEvent("unsupported_open", provider = "ryde"),
            ),
            counted,
        )
        // Tapping it chose nothing.
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
    }
}
