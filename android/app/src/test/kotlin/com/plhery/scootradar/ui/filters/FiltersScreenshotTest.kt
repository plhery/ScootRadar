package com.plhery.scootradar.ui.filters

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.test.junit4.createComposeRule
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.model.ScooterFiltering
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterProviderEntry
import com.plhery.scootradar.core.model.ScooterRangeFilter
import com.plhery.scootradar.core.model.ScooterUnits
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.ui.sheet.IosSheet
import com.plhery.scootradar.ui.sheet.SheetDetent
import com.plhery.scootradar.ui.theme.Look
import com.plhery.scootradar.ui.theme.PHONE
import com.plhery.scootradar.ui.theme.ScootTheme
import com.plhery.scootradar.ui.theme.resetFontScale
import com.plhery.scootradar.ui.theme.screenshot
import com.plhery.scootradar.ui.theme.useFontScale
import org.junit.After
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.robolectric.ParameterizedRobolectricTestRunner
import org.robolectric.annotation.Config
import org.robolectric.annotation.GraphicsMode
import java.util.Locale

/**
 * The filters sheet in each of its states (ui.md UI-060 to UI-066), light and dark, at font scale 1.0 and 2.0, over
 * a plain stand-in for the map. The providers and their counts are the test's own, so that nothing in data/ changes
 * them.
 */
@RunWith(ParameterizedRobolectricTestRunner::class)
@GraphicsMode(GraphicsMode.Mode.NATIVE)
@Config(qualifiers = PHONE)
class FiltersScreenshotTest(private val state: FiltersState, private val look: Look) {
    @get:Rule
    val compose = createComposeRule()

    private val locale = Locale.getDefault()

    @Before
    fun setUp() {
        Locale.setDefault(Locale.forLanguageTag("en-CH"))
        ScooterLanguage.current = ScooterLanguage.En
        ScooterUnits.current = state.units
    }

    @After
    fun tearDown() {
        resetFontScale()
        ScooterLanguage.current = ScooterLanguage.atLaunch
        ScooterUnits.current = ScooterUnits.Automatic
        Locale.setDefault(locale)
    }

    @Test
    fun filters() {
        useFontScale(look.fontScale)
        compose.setContent {
            ScootTheme(dark = look.dark, reduceMotion = true) {
                Box(Modifier.fillMaxSize().background(if (look.dark) Color(0xFF2B2D30) else Color(0xFFF1EFEA)))
                IosSheet(isPresented = true, onDismiss = {}, detents = state.detents, title = "Filters") { bottomInset ->
                    FilterSheetContent(
                        entries = state.entries,
                        hasActiveFilters = state.minimumRange > 0 ||
                            state.entries.any { !it.isEnabled && !it.isUnsupported } ||
                            state.showsParking == false,
                        showResults = state.showResults(),
                        bottomInset = bottomInset,
                        onToggle = {},
                        onReset = {},
                        onDone = {},
                        minimumRange = state.minimumRange,
                        rangeUnit = ScooterRangeFilter.Unit.of(ScooterLanguage.current.locale),
                        rangeHelp = state.rangeHelp(),
                        showsParking = state.showsParking,
                        notYet = state.notYet,
                    )
                }
            }
        }
        compose.waitForIdle()
        compose.screenshot("filters/${state.fileName}_${look.suffix}")
    }

    companion object {
        @JvmStatic
        @ParameterizedRobolectricTestRunner.Parameters(name = "{0} {1}")
        fun parameters(): List<Array<Any>> = FiltersState.entries.flatMap { state -> Look.entries.map { arrayOf(state, it) } }
    }
}

/**
 * The sheet's states: at the medium height a phone opens it at, at the large one a short phone does, with filters
 * chosen, with a provider not sharing data, with one no longer shown here, and a brand not shown here yet, with ones gone from here or on a break, where no provider operates, while the scooters are being found, and with
 * a minimum range in kilometres and in miles (issue #12), where every app in view gives a range, where three
 * have scooters that only report their battery, and with the parking bays switched off.
 */
enum class FiltersState(
    val detents: List<SheetDetent> = listOf(SheetDetent.Medium, SheetDetent.Large),
    /** In metres, a whole step of the [units]' slider. */
    val minimumRange: Int = 0,
    val units: ScooterUnits = ScooterUnits.Automatic,
    val entries: List<ScooterProviderEntry> = zurich,
    /** The latest answer's ranges of a full battery, in metres, of the apps whose scooters may only report a battery. */
    private val batteryRanges: Map<String, Int> = emptyMap(),
    /** How many scooters the map shows; null while it is finding them. */
    private val shown: Int? = 32,
    /** The Parking spots switch; null for the sheet without it, as these pictures were taken before it. */
    val showsParking: Boolean? = null,
    /** The brands ScootRadar doesn't show here yet, after the providers. */
    val notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    Medium,
    Large(detents = listOf(SheetDetent.Large)),
    Chosen(
        detents = listOf(SheetDetent.Large),
        minimumRange = 10_000,
        units = ScooterUnits.Metric,
        entries = zurich.map { if (it.provider == ScooterProvider.Bird) it.copy(isEnabled = false) else it.copy(isSelected = true) },
        shown = 12,
    ),
    ProviderDown(
        detents = listOf(SheetDetent.Large),
        entries = listOf(entry(ScooterProvider.Voi, 0, isDown = true)) + zurich.filter { it.provider != ScooterProvider.Voi },
        shown = 29,
    ),

    /** Umeå's Voi, and after it Ryde, which ScootRadar no longer shows there: greyed, with no count or check. */
    Unsupported(
        detents = listOf(SheetDetent.Large),
        entries = listOf(entry(ScooterProvider.Voi, 3), ScooterProviderEntry.unsupported(ScooterProvider.Ryde)),
        shown = 3,
    ),

    /** As [Unsupported], and last a brand ScootRadar doesn't show there yet, made up: greyed, with no count or check. */
    NotYet(
        detents = listOf(SheetDetent.Large),
        entries = listOf(entry(ScooterProvider.Voi, 3), ScooterProviderEntry.unsupported(ScooterProvider.Ryde)),
        shown = 3,
        notYet = listOf(ScooterNotYetBrand(id = "trott", name = "Trott")),
    ),

    /**
     * As [Unsupported], with before Ryde a provider gone from here and one on a break, made up: greyed, with a waving
     * hand or a snowman and no count or check.
     */
    Away(
        detents = listOf(SheetDetent.Large),
        entries = listOf(
            entry(ScooterProvider.Voi, 3),
            ScooterProviderEntry.away(ScooterProviderAway.Departed(ScooterProvider.Bird, city = "Umeå", left = "2026-12-07")),
            ScooterProviderEntry.away(ScooterProviderAway.OnBreak(ScooterProvider.Spin, city = "Umeå", untilClear = true)),
            ScooterProviderEntry.unsupported(ScooterProvider.Ryde),
        ),
        shown = 3,
    ),
    NoProviders(entries = emptyList(), shown = 0),
    Finding(shown = null),
    Range(detents = listOf(SheetDetent.Large), minimumRange = 5_000, units = ScooterUnits.Metric, shown = 14),
    RangeInMiles(detents = listOf(SheetDetent.Large), minimumRange = 4_828, units = ScooterUnits.Imperial, shown = 14),
    BatteryOnly(
        detents = listOf(SheetDetent.Large),
        minimumRange = 6_000,
        units = ScooterUnits.Metric,
        batteryRanges = mapOf("lime" to 11_500, "bolt" to 29_400, "voi" to 72_800),
        shown = 11,
    ),
    ParkingOff(detents = listOf(SheetDetent.Large), showsParking = false),
    ;

    val fileName: String get() = name.replaceFirstChar { it.lowercase() }

    /** The paragraph under the slider, of the apps not switched off. */
    fun rangeHelp(): String? = ScooterRangeFilter.help(
        minimumRange,
        batteryRanges,
        ScooterProvider.entries.toSet() - entries.filter { !it.isEnabled }.map { it.provider }.toSet(),
    )

    fun showResults(): String = shown?.let { ScooterFiltering.showResultsTitle(it) } ?: localized("Finding scooters…")
}

/** Zürich's providers in the catalogue's order, as the sheet lists them. */
private val zurich = listOf(
    entry(ScooterProvider.Bolt, 9),
    entry(ScooterProvider.Bird, 6),
    entry(ScooterProvider.Lime, 14),
    entry(ScooterProvider.Voi, 3),
)

private fun entry(provider: ScooterProvider, count: Int, isDown: Boolean = false) =
    ScooterProviderEntry(provider = provider, count = count, isEnabled = true, isSelected = false, isDown = isDown)
