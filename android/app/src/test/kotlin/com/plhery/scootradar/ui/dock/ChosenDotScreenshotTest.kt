package com.plhery.scootradar.ui.dock

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.unit.dp
import com.github.takahirom.roborazzi.captureRoboImage
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.ui.theme.PHONE
import com.plhery.scootradar.ui.theme.ScootTheme
import com.plhery.scootradar.ui.theme.drawWindowAgain
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.screenshotOptions
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.RobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

/**
 * Check's chip chosen, whose dot is the chip's own colour, by day and by night: a thin ring keeps it there. Voi's, chosen
 * beside it, has none, nor has Check's while it is not chosen.
 */
@RunWith(RobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = PHONE)
class ChosenDotScreenshotTest {
    @get:Rule
    val compose = createComposeRule()

    private val locale = Locale.getDefault()

    @Before
    fun setUp() {
        Locale.setDefault(Locale.US)
        ScooterLanguage.current = ScooterLanguage.En
    }

    @After
    fun tearDown() {
        ScooterLanguage.current = ScooterLanguage.atLaunch
        Locale.setDefault(locale)
    }

    @Test
    fun byDay() = chips(dark = false)

    @Test
    fun byNight() = chips(dark = true)

    private fun chips(dark: Boolean) {
        compose.setContent {
            ScootTheme(dark = dark, reduceMotion = true) {
                val colors = scootColors
                Row(
                    Modifier.testTag("chips").background(colors.dockGround).padding(12.dp),
                    horizontalArrangement = Arrangement.spacedBy(7.dp),
                ) {
                    for ((provider, chosen) in listOf(
                        ScooterProvider.Check to true, ScooterProvider.Voi to true, ScooterProvider.Check to false,
                    )) {
                        QuickProviderFilterChip(
                            title = provider.displayName,
                            accessibilityTitle = provider.displayName,
                            count = 12,
                            color = colors.providerAccent(provider),
                            isSelected = chosen,
                            accessibilityIsShown = chosen,
                            onClick = {},
                        )
                    }
                }
            }
        }
        compose.waitForIdle()
        compose.drawWindowAgain()
        compose.onNodeWithTag("chips").captureRoboImage(
            "src/test/screenshots/dock/chosenDots_${if (dark) "dark" else "light"}.png",
            roborazziOptions = screenshotOptions,
        )
    }
}
