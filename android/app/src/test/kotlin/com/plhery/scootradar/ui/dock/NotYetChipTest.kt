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
import com.plhery.scootradar.core.model.ScooterNotYetBrand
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
 * The grey chip of a brand ScootRadar doesn't show yet (meta.notYet), made up as Trott, in Umeå: after Ryde's, no
 * longer shown there; a button TalkBack names as such, not a filter, whose tap says where its scooters are in a dialog
 * that OK closes, counted once shown and at each tap.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = PHONE)
class NotYetChipTest {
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
                    notYet = listOf(ScooterNotYetBrand(id = "trott", name = "Trott")),
                ),
            ),
        )
        val model = controllers.make(api, analytics = analytics.analytics)
        model.updateViewport(umeaRegion, zoom = 16)
        assertTrue(controllers.waitUntil { api.calls == 1 && model.lastUpdated.value != null && !model.isLoading.value })
        return model
    }

    @Test
    fun theGreyChipIsAButtonThatSaysWhereTheBrandsScootersAre() {
        val analytics = RecordingAnalytics()
        val model = umea(analytics)
        compose.setContent { ScooterMapScreen(controller = model, map = {}, glassBlurs = false) }
        compose.waitForIdle()

        // The dock says why the map is empty, rather than offering other cities: Ryde first, then the brand.
        compose.onNodeWithText("ScootRadar no longer shows Ryde here.").assertIsDisplayed()
        compose.onNodeWithText("ScootRadar doesn’t show Trott here yet.").assertIsDisplayed()

        val ryde = compose.onNode(hasContentDescription("Ryde: no longer shown here") and hasClickAction())
        val chip = compose.onNode(hasContentDescription("Trott: not on ScootRadar yet") and hasClickAction())
        // Last, after the provider no longer shown.
        assertTrue(chip.fetchSemanticsNode().boundsInRoot.left > ryde.fetchSemanticsNode().boundsInRoot.left)
        val semantics = chip.fetchSemanticsNode().config
        assertEquals(Role.Button, semantics.getOrNull(SemanticsProperties.Role))
        // Not a filter: neither shown nor hidden, nor selected.
        assertNull(semantics.getOrNull(SemanticsProperties.StateDescription))
        assertNull(semantics.getOrNull(SemanticsProperties.Selected))
        assertNull(semantics.getOrNull(SemanticsProperties.ToggleableState))

        chip.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Trott isn’t on ScootRadar yet").assertIsDisplayed()
        compose.onNodeWithText(
            "Trott rents scooters in this area, but ScootRadar can’t show them yet. You can find them in the Trott app.",
        ).assertIsDisplayed()

        compose.onNodeWithText("OK").performClick()
        compose.waitForIdle()
        compose.onAllNodesWithText("Trott isn’t on ScootRadar yet").assertCountEquals(0)
        assertNull(model.notYetExplanation.value)

        // A second tap opens it again, and is counted again; the chip's view is counted once.
        chip.performClick()
        compose.waitForIdle()
        compose.onNodeWithText("Trott isn’t on ScootRadar yet").assertIsDisplayed()
        val counted = analytics.events.filter { it.name?.startsWith("not_yet_") == true }
        assertEquals(
            listOf(
                TrackedEvent("not_yet_view", provider = "trott"),
                TrackedEvent("not_yet_open", provider = "trott"),
                TrackedEvent("not_yet_open", provider = "trott"),
            ),
            counted,
        )
        // Tapping it chose nothing, nor opened Ryde's explanation.
        assertTrue(analytics.events.none { it.name == "provider_filter" || it.name == "providers_all" })
        assertTrue(analytics.events.none { it.name == "unsupported_open" })
        assertNull(model.unsupportedExplanation.value)
    }
}
