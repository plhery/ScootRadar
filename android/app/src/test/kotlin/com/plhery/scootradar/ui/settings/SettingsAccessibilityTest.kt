package com.plhery.scootradar.ui.settings

import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import androidx.activity.ComponentActivity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.semantics.SemanticsNode
import androidx.compose.ui.semantics.SemanticsProperties
import androidx.compose.ui.semantics.getOrNull
import androidx.compose.ui.test.SemanticsMatcher
import androidx.compose.ui.test.assert
import androidx.compose.ui.test.hasAnySibling
import androidx.compose.ui.test.hasContentDescription
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.isSelectable
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.text.intl.LocaleList
import androidx.compose.ui.unit.dp
import androidx.test.ext.junit.runners.AndroidJUnit4
import com.plhery.scootradar.EmptyScooterAPI
import com.plhery.scootradar.TestClock
import com.plhery.scootradar.TestControllers
import com.plhery.scootradar.app.PlayListing
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.AppleMapStyle
import com.plhery.scootradar.core.model.ScooterAppearance
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterLanguageChoice
import com.plhery.scootradar.core.model.ScooterLinks
import com.plhery.scootradar.core.model.ScooterUnits
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.ui.theme.ScootTheme
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.annotation.Config

// Settings' VoiceOver in ios/ScootRadar/Views/ScooterControls.swift:2408-2433, 2500-2525 and 2662 (ui.md UI-293,
// UI-294), as TalkBack is given it.

/** What TalkBack is given of the languages' names and of the rows that leave the app. */
@RunWith(AndroidJUnit4::class)
@Config(qualifiers = "w390dp-h844dp-xhdpi")
class SettingsAccessibilityTest {
    @get:Rule
    val compose = createAndroidComposeRule<ComponentActivity>()

    private val controllers = TestControllers()
    private val model = controllers.make(EmptyScooterAPI, TestClock())
    private val version = ScooterLinks.appVersion
    private val listed = PlayListing.listed

    /** The sheet's view, which hands TalkBack its nodes. */
    private lateinit var view: View

    @Before
    fun setUp() {
        ScooterLanguage.current = ScooterLanguage.En
        ScooterLinks.appVersion = "1.0.1"
        // The build for Google Play's Settings, with "Rate ScootRadar", whichever build the tests run in.
        PlayListing.listed = true
    }

    @After
    fun tearDown() {
        controllers.close()
        ScooterLanguage.current = ScooterLanguage.atLaunch
        ScooterLinks.appVersion = version
        ScooterUnits.current = ScooterUnits.Automatic
        PlayListing.listed = listed
    }

    private fun show(pages: List<SettingsPage>) {
        compose.setContent {
            view = LocalView.current
            ScootTheme(dark = false, reduceMotion = true) {
                ScooterSettingsSheet(
                    controller = model,
                    bottomInset = 0.dp,
                    defaults = null,
                    onDone = {},
                    passProviders = listOf(ScooterProvider.Lime),
                    sources = emptyList(),
                    pages = pages,
                )
            }
        }
        compose.waitForIdle()
    }

    /** The row TalkBack stops on that reads `text`, merged as TalkBack is given it. */
    private fun row(text: String): SemanticsNode = compose.onNode(hasText(text)).fetchSemanticsNode()

    /**
     * UI-293: each language is read by its own name in its own language, with its name in the language shown; the
     * chosen one is selected, and its check is not read.
     */
    @Test
    fun aLanguageIsReadByItsOwnNameInItsOwnLanguageAndTheChosenOneIsSelected() {
        model.setLanguageChoice(ScooterLanguageChoice.Language(ScooterLanguage.En))
        show(listOf(SettingsPage.Root))
        // On the first page, the language shown is read in its own language too.
        val shown = row("English").config[SemanticsProperties.Text].first { it.text == "English" }
        assertEquals(listOf(LocaleList("en")), shown.spanStyles.map { it.item.localeList })
        compose.onNode(hasText("English")).performClick()
        compose.waitForIdle()

        for (language in ScooterLanguage.entries) {
            val row = row(language.displayName)
            val texts = row.config[SemanticsProperties.Text]
            val name = texts.first()
            assertEquals(language.displayName, name.text)
            assertEquals(
                language.rawValue,
                listOf(LocaleList(language.rawValue)),
                name.spanStyles.filter { it.start == 0 && it.end == name.length }.map { it.item.localeList },
            )
            // The name, then its name in English; nothing else, the check least of all.
            assertEquals(language.rawValue, listOfNotNull(language.displayName, language.nameIn(ScooterLanguage.En)), texts.map { it.text })
            assertTrue(language.rawValue, SemanticsProperties.ContentDescription !in row.config)
            assertEquals(language.rawValue, Role.RadioButton, row.config[SemanticsProperties.Role])
            assertEquals(language.rawValue, language == ScooterLanguage.En, row.config[SemanticsProperties.Selected])
        }
        // Automatic is a choice too, not chosen.
        assertEquals(false, row(localized("Automatic (language)")).config[SemanticsProperties.Selected])
    }

    /**
     * UI-292: the appearances and the map's looks are choices, read by their names, the chosen one selected (PLAN §10,
     * review-app-ai R3); Auto as the whole word, "Automatic", its "Auto" left to Voice Access (review choice 16).
     */
    @Test
    fun anAppearanceAndAMapLookAreChoicesTheChosenOneSelected() {
        show(listOf(SettingsPage.Root))
        // The tile, not the Language row's "Automatic", nor the units' segment that shows "Auto" too.
        fun tile(name: String) = compose.onNode(hasText(name) and isSelectable() and !hasAnySibling(hasText("km"))).fetchSemanticsNode()
        for (choice in ScooterAppearance.entries) {
            val tile = tile(choice.label)
            assertEquals(choice.rawValue, Role.RadioButton, tile.config[SemanticsProperties.Role])
            assertEquals(choice.rawValue, choice == model.appearance.value, tile.config[SemanticsProperties.Selected])
            assertEquals(choice.rawValue, listOf(choice.label), tile.config[SemanticsProperties.Text].map { it.text })
            val spoken = tile.config.getOrNull(SemanticsProperties.ContentDescription)
            assertEquals(choice.rawValue, if (choice == ScooterAppearance.Sun) listOf("Automatic") else null, spoken)
        }
        assertEquals("Auto", ScooterAppearance.Sun.label)
        for (style in AppleMapStyle.entries - AppleMapStyle.Satellite) {
            val tile = tile(style.label)
            assertEquals(style.rawValue, Role.RadioButton, tile.config[SemanticsProperties.Role])
            assertEquals(style.rawValue, style == model.mapStyle.value, tile.config[SemanticsProperties.Selected])
        }
    }

    /**
     * Issue #14: the units are a group of three choices under the "Units" heading, shown "Auto", "km" and "mi" and
     * read "Automatic", "Kilometres" and "Miles", the chosen one selected (Auto in full since review choice 16). What
     * they show is their text, which Voice Access answers to.
     */
    @Test
    fun theUnitsAreAGroupOfChoicesReadInFullTheChosenOneSelected() {
        model.setUnits(ScooterUnits.Metric)
        show(listOf(SettingsPage.Root))
        compose.onNode(hasText("Units"), useUnmergedTree = true).assert(SemanticsMatcher.keyIsDefined(SemanticsProperties.Heading))
        // The segments, not Appearance's tile, which TalkBack reads "Automatic" too.
        val units = hasAnySibling(hasContentDescription("Kilometres") or hasContentDescription("Miles"))
        // Automatic says what it measures in on the test phone, in the US: miles.
        val segments = listOf("Automatic (Miles)", "Kilometres", "Miles").map { label ->
            compose.onNode(hasContentDescription(label) and isSelectable() and units).fetchSemanticsNode()
        }
        assertEquals(List(3) { Role.RadioButton }, segments.map { it.config[SemanticsProperties.Role] })
        assertEquals(listOf(false, true, false), segments.map { it.config[SemanticsProperties.Selected] })
        assertEquals(
            listOf("Auto (mi)", "km", "mi"),
            segments.map { segment -> segment.config.getOrNull(SemanticsProperties.Text)?.joinToString { it.text } },
        )
        assertTrue(segments.all { it.children.isEmpty() })
        // Their group, with no stop of its own.
        val groups = segments.map { segment ->
            generateSequence(segment.parent) { it.parent }.first { SemanticsProperties.SelectableGroup in it.config }
        }
        assertEquals(1, groups.map { it.id }.distinct().size)
        assertTrue(SemanticsProperties.ContentDescription !in groups.first().config)
    }

    /** UI-294: a row that leaves the app is one button, read by its title and its detail; its arrow is not read. */
    @Test
    fun aRowThatLeavesTheAppIsReadByItsTitleAndDetailAlone() {
        show(listOf(SettingsPage.Root))
        for ((title, detail) in listOf("Rate ScootRadar" to null, "Send feedback" to "Version 1.0.1", "Source code on GitHub" to null)) {
            val row = row(title)
            assertEquals(title, listOfNotNull(title, detail), row.config[SemanticsProperties.Text].map { it.text })
            assertTrue(title, SemanticsProperties.ContentDescription !in row.config)
            assertEquals(title, Role.Button, row.config[SemanticsProperties.Role])
            assertTrue(title, SemanticsActions.OnClick in row.config)
            assertTrue(title, row.children.isEmpty())
        }

        compose.onNode(hasText("Privacy")).performScrollTo().performClick()
        compose.waitForIdle()
        val notice = row("Read the privacy notice")
        assertEquals(listOf("Read the privacy notice"), notice.config[SemanticsProperties.Text].map { it.text })
        assertEquals(Role.Button, notice.config[SemanticsProperties.Role])
    }

    /**
     * The Auto tile and the units' segments are read by their names in full alone, "Automatic", "Kilometres" and
     * "Miles", what they show their text: nothing under them is read. Compose hands TalkBack the description of a
     * node with children of its own as a child of its own, and the chosen segment's capsule and the tile's name are
     * children, so TalkBack was given both, "Automatic" and "Auto" (ctl-2245's TalkBack pass).
     */
    @Test
    fun autoAndTheUnitsAreReadByTheirNamesInFullAlone() {
        show(listOf(SettingsPage.Root))
        val units = hasAnySibling(hasContentDescription("Kilometres") or hasContentDescription("Miles"))
        val tile = compose.onNode(hasContentDescription("Automatic") and isSelectable() and !units).fetchSemanticsNode()
        val segments = listOf("Automatic (Miles)", "Kilometres", "Miles").map { label ->
            compose.onNode(hasContentDescription(label) and isSelectable() and units).fetchSemanticsNode()
        }
        for ((node, spoken, shown) in listOf(Triple(tile, "Automatic", "Auto")) +
            segments.zip(listOf("Automatic (Miles)" to "Auto (mi)", "Kilometres" to "km", "Miles" to "mi")) { node, (spoken, shown) -> Triple(node, spoken, shown) }
        ) {
            val info = view.accessibilityNodeProvider.createAccessibilityNodeInfo(node.id)!!
            assertEquals(shown, spoken, info.contentDescription?.toString())
            assertEquals(spoken, shown, info.text?.toString())
            val under = descendants(info).mapNotNull { (it.contentDescription ?: it.text)?.toString() }
            assertEquals(spoken, emptyList<String>(), under)
        }
    }

    /** The nodes TalkBack is given under [info], its children's ids read as AccessibilityNodeInfo keeps them. */
    private fun descendants(info: AccessibilityNodeInfo): List<AccessibilityNodeInfo> {
        val childId = AccessibilityNodeInfo::class.java.getDeclaredMethod("getChildId", Int::class.javaPrimitiveType)
        val virtualId = AccessibilityNodeInfo::class.java.getDeclaredMethod("getVirtualDescendantId", Long::class.javaPrimitiveType)
        return (0 until info.childCount).flatMap { index ->
            val id = virtualId.invoke(null, childId.invoke(info, index) as Long) as Int
            val child = view.accessibilityNodeProvider.createAccessibilityNodeInfo(id) ?: return@flatMap emptyList()
            listOf(child) + descendants(child)
        }
    }
}
