package com.plhery.scootradar.ui.settings

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.test.junit4.createComposeRule
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.ui.theme.ScootTheme
import org.junit.Assert.assertEquals
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.GraphicsMode

/**
 * A row takes a tap however far down its section it is. Map & data credits has some two hundred in one section, over
 * 16,000 px tall, and Compose finds no touch inside a clip's curved outline that far down it. With Android's own
 * graphics, as Robolectric's stand-ins cross no paths.
 */
@RunWith(AndroidJUnit4::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
class FormSectionTest {
    @get:Rule
    val compose = createComposeRule()

    @Test
    fun everyRowOfALongSectionTakesATap() {
        val tapped = mutableListOf<Int>()
        compose.setContent {
            ScootTheme(dark = false, reduceMotion = true) {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    FormSection(rows = List(ROWS) { index -> @Composable { FormRow(onClick = { tapped += index }) { Text("Row $index") } } })
                }
            }
        }
        val asked = (0 until ROWS step 50) + (ROWS - 1)
        asked.forEach { compose.onNodeWithText("Row $it").performScrollTo().performClick() }
        assertEquals(asked, tapped)
    }

    private companion object {
        const val ROWS = 500
    }
}
