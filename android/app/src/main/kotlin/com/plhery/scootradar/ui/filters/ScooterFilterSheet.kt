package com.plhery.scootradar.ui.filters

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.dock
import com.plhery.scootradar.core.map.filterGroups
import com.plhery.scootradar.core.map.findingTitle
import com.plhery.scootradar.core.map.hasActiveFilters
import com.plhery.scootradar.core.map.noDataTitle
import com.plhery.scootradar.core.map.showResultsTitle
import com.plhery.scootradar.core.model.ScooterDockContent
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterNotYetExplanation
import com.plhery.scootradar.core.model.ScooterNumberFormat
import com.plhery.scootradar.core.model.ScooterProviderEntry
import com.plhery.scootradar.core.model.ScooterRangeFilter
import com.plhery.scootradar.core.model.ScooterUnsupportedExplanation
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.ui.dock.SYMBOL_FRAME
import com.plhery.scootradar.ui.dock.SymbolIcon
import com.plhery.scootradar.ui.dock.bodyMetric
import com.plhery.scootradar.ui.dock.chipAccessibilityLabel
import com.plhery.scootradar.ui.dock.glassButton
import com.plhery.scootradar.ui.dock.plainButton
import com.plhery.scootradar.ui.dock.scaledMetric
import com.plhery.scootradar.ui.rememberControllerChanges
import com.plhery.scootradar.ui.settings.FormSegmentedRow
import com.plhery.scootradar.ui.settings.FormToggleRow
import com.plhery.scootradar.ui.sheet.SheetBarButton
import com.plhery.scootradar.ui.sheet.SheetTitleBar
import com.plhery.scootradar.ui.theme.CapsuleShape
import com.plhery.scootradar.ui.theme.FocusRing
import com.plhery.scootradar.ui.theme.IosWeight
import com.plhery.scootradar.ui.theme.ScootType
import com.plhery.scootradar.ui.theme.SelectionFeedback
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.TextSize
import com.plhery.scootradar.ui.theme.iosShadow
import com.plhery.scootradar.ui.theme.monospacedDigit
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.shrinking
import com.plhery.scootradar.ui.theme.weight
import kotlin.math.roundToInt

// ScooterFilterSheet in ios/ScootRadar/Views/ScooterControls.swift: the filters a phone opens over the dock
// (ui.md UI-060, UI-062, UI-064 to UI-066, UI-175).

/**
 * Filters: the kinds of vehicle shown, in beta, the minimum range, the filters' only minimum, whether the parking bays
 * are drawn, and the providers shown, which change the map at once, with Reset in the bar and the button that closes
 * the sheet on what the map now shows.
 */
@Composable
fun ScooterFilterSheet(
    controller: ScooterMapController,
    bottomInset: Dp,
    onDone: () -> Unit,
    /** In a popover, which is as tall as the filters, not a sheet's height: ScooterFilterSheet's `inPopover`. */
    inPopover: Boolean = false,
) {
    val changes = rememberControllerChanges(controller)
    val minimumRange by controller.minimumRange.collectAsState()
    val kinds by controller.vehicleKinds.collectAsState()
    val showsParking by controller.showsParking.collectAsState()
    // The range's steps are in the units lengths are written in, on Automatic the phone's region's, which may
    // change while the filters are open.
    val language by controller.language.collectAsState()
    val units by controller.units.collectAsState()
    val locales = LocalConfiguration.current.locales
    val rangeUnit = remember(controller, language, units, locales) { controller.rangeUnit }
    // What the minimum asks of the scooters that report only a battery, from the latest answer's batteryRanges and the
    // apps switched on.
    val rangeHelp = remember(controller, changes, locales) {
        ScooterRangeFilter.help(controller.minimumRange.value, controller.batteryRanges.value, controller.enabledProviders.value)
    }
    val hasActiveFilters = remember(controller, changes) { controller.hasActiveFilters }
    // One list, of the kinds chosen; with Both, the scooters' and the bikes', a group left out where it lists none.
    val groups = remember(controller, changes) { controller.filterGroups }
    val showResults = remember(controller, changes) {
        // While the answer for a new minimum, or new kinds, is on its way there is no count to promise.
        if (controller.dock is ScooterDockContent.Finding) controller.findingTitle else controller.showResultsTitle
    }
    // The dock ticks for the providers shown, which it shows under the sheet; the sheet for the range (UI-217), a tick
    // a step as the slider moves.
    SelectionFeedback(minimumRange)
    FilterSheetContent(
        minimumRange = minimumRange,
        rangeUnit = rangeUnit,
        rangeHelp = rangeHelp,
        entries = groups.firstOrNull { kinds != ScooterVehicleKinds.Both || it.kind == ScooterVehicleKinds.Scooters }?.entries.orEmpty(),
        notYet = groups.firstOrNull { it.kind != ScooterVehicleKinds.Bikes }?.notYet.orEmpty(),
        bikeEntries = groups.takeIf { kinds == ScooterVehicleKinds.Both }?.let { both ->
            both.firstOrNull { it.kind == ScooterVehicleKinds.Bikes }?.entries.orEmpty()
        },
        hasActiveFilters = hasActiveFilters,
        showResults = showResults,
        bottomInset = bottomInset,
        onChooseRange = controller::setMinimumRange,
        onToggle = { controller.toggle(it.provider, if (kinds == ScooterVehicleKinds.Bikes) ScooterVehicleKinds.Bikes else ScooterVehicleKinds.Scooters) },
        onToggleBike = { controller.toggle(it.provider, ScooterVehicleKinds.Bikes) },
        onReset = controller::resetFilters,
        onDone = onDone,
        inPopover = inPopover,
        kinds = kinds,
        onChooseKinds = controller::chooseVehicleKinds,
        showsParking = showsParking,
        onChooseParking = controller::chooseShowsParking,
    )
}

/** What the filter sheet shows, given what the map's filters are. */
@Composable
internal fun FilterSheetContent(
    entries: List<ScooterProviderEntry>,
    hasActiveFilters: Boolean,
    /** "Show 12 scooters", or "Finding scooters…". */
    showResults: String,
    bottomInset: Dp,
    onToggle: (ScooterProviderEntry) -> Unit,
    onReset: () -> Unit,
    onDone: () -> Unit,
    /** As tall as the filters, up to the room it is given, rather than all of it: the list scrolls only past that. */
    inPopover: Boolean = false,
    /** The minimum range in metres, a whole step of [rangeUnit]; 0 for Any. */
    minimumRange: Int = 0,
    /** The range slider's unit: kilometres, or miles where lengths are written in miles. */
    rangeUnit: ScooterRangeFilter.Unit = ScooterRangeFilter.Unit.Kilometres,
    /**
     * The paragraph under the slider while a minimum is set (ScooterRangeFilter.help): the battery the scooters that
     * report only a battery need, and that those that give neither are hidden. Null for Any.
     */
    rangeHelp: String? = ScooterRangeFilter.help(minimumRange, batteryRanges = emptyMap(), enabledProviders = emptySet()),
    /** A minimum range in metres chosen on the slider. */
    onChooseRange: (Int) -> Unit = {},
    /**
     * The kinds of vehicle shown, Scooters, Bikes or Both, chosen at the top in beta; null for a sheet without the
     * choice, as the filters' pictures from before bikes are.
     */
    kinds: ScooterVehicleKinds? = null,
    onChooseKinds: (ScooterVehicleKinds) -> Unit = {},
    /**
     * Whether the operators' parking bays are drawn, the Parking spots switch; null for a sheet without it, as the
     * filters' pictures from before it are.
     */
    showsParking: Boolean? = null,
    onChooseParking: (Boolean) -> Unit = {},
    /**
     * With Both, the Bikes group: the providers whose bikes the ticks show or hide, [entries] being the Scooters group
     * (Desk [552]); null with one kind, whose list [entries] is.
     */
    bikeEntries: List<ScooterProviderEntry>? = null,
    onToggleBike: (ScooterProviderEntry) -> Unit = {},
    /** After [entries], greyed and without a tick, the brands ScootRadar doesn't show here yet. */
    notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    val colors = scootColors
    Column(if (inPopover) Modifier.fillMaxWidth() else Modifier.fillMaxSize()) {
        SheetTitleBar(
            title = localized("Filters"),
            trailing = { SheetBarButton(localized("Reset"), onClick = onReset, enabled = hasActiveFilters) },
        )
        // The margins are the list's own, inside what scrolls: TalkBack scrolls a page by the part of it in view, and
        // margins between the two would shorten the page, its scroll back stopping short of the top.
        Column(Modifier.weight(1f, fill = !inPopover).verticalScroll(rememberScrollState())) {
            Column(
                Modifier.padding(start = 20.dp, end = 20.dp, top = 8.dp, bottom = 16.dp),
                verticalArrangement = Arrangement.spacedBy(22.dp),
            ) {
                if (kinds != null) VehicleKindsFilter(kinds, onChoose = onChooseKinds)
                // Bikes alone are judged by no range: the slider would filter nothing.
                if (kinds != ScooterVehicleKinds.Bikes) {
                    // With both kinds, a line of its own says whom it judges, after what it asks of them, as on the
                    // iPhone: every bike passes, whatever the minimum.
                    val help = listOfNotNull(
                        rangeHelp,
                        localized("The range applies to scooters only.").takeIf { kinds == ScooterVehicleKinds.Both },
                    )
                    RangeFilter(minimumRange, rangeUnit, help, onChoose = onChooseRange)
                }
                if (showsParking != null) ParkingFilter(showsParking, onChoose = onChooseParking)
                ProviderFilters(
                    entries,
                    kinds ?: ScooterVehicleKinds.Scooters,
                    onToggle = onToggle,
                    bikeEntries = bikeEntries.takeIf { kinds == ScooterVehicleKinds.Both },
                    onToggleBike = onToggleBike,
                    notYet = notYet.takeIf { kinds != ScooterVehicleKinds.Bikes }.orEmpty(),
                )
            }
        }
        // The list ends above the button instead of showing through and under it, and fades out just above it.
        Box(Modifier.zIndex(1f).background(colors.systemGroupedBackground).padding(bottom = bottomInset)) {
            Box(
                Modifier
                    .fillMaxWidth()
                    .height(FADE)
                    .align(Alignment.TopCenter)
                    .layoutAbove(FADE)
                    .background(Brush.verticalGradient(listOf(colors.systemGroupedBackground.copy(alpha = 0f), colors.systemGroupedBackground))),
            )
            ShowResultsButton(showResults, onDone)
        }
    }
}

/** The room the list fades out in above Show results. */
private val FADE = 14.dp

/**
 * "Vehicles" with a small "Beta" beside it, over Scooters | Bikes | Both, the segmented row of Settings' Units; and
 * with bikes among them, one quiet line under it that not every app's bikes are on the map yet.
 */
@Composable
private fun VehicleKindsFilter(kinds: ScooterVehicleKinds, onChoose: (ScooterVehicleKinds) -> Unit) {
    val colors = scootColors
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        // One heading for TalkBack: "Vehicles, Beta".
        Row(
            Modifier.padding(horizontal = 4.dp).semantics(mergeDescendants = true) { heading() },
            horizontalArrangement = Arrangement.spacedBy(7.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Text(localized("Vehicles"), style = ScootType.subheadline.weight(IosWeight.semibold), color = colors.secondaryText)
            Text(
                localized("Beta"),
                style = ScootType.caption2.weight(IosWeight.semibold),
                color = colors.secondaryText,
                maxLines = 1,
                softWrap = false,
                modifier = Modifier
                    .background(colors.tertiarySystemFill, CapsuleShape)
                    .padding(horizontal = 6.dp, vertical = 1.dp),
            )
        }
        Box(Modifier.fillMaxWidth().background(colors.secondarySystemGroupedBackground, SquircleShape(16.dp))) {
            FormSegmentedRow(
                choices = ScooterVehicleKinds.entries,
                selected = kinds,
                label = { it.title },
                spokenLabel = { it.title },
                onSelect = onChoose,
            )
        }
        if (kinds.includesBikes) {
            Text(
                localized("Bikes are new: not every app’s bikes are on the map yet."),
                style = ScootType.footnote,
                color = colors.secondaryText,
                modifier = Modifier.padding(horizontal = 4.dp),
            )
        }
    }
}

/**
 * Parking spots, a switch on a card of its own as the Vehicles control is, which Settings' toggle rows draw: TalkBack
 * reads the row as one switch, "Parking spots", on or off, and a tap anywhere on it flips it.
 */
@Composable
private fun ParkingFilter(isOn: Boolean, onChoose: (Boolean) -> Unit) {
    val shape = SquircleShape(16.dp)
    Box(Modifier.fillMaxWidth().clip(shape).background(scootColors.secondarySystemGroupedBackground)) {
        FormToggleRow(localized("Parking spots"), isOn, onChoose)
    }
}

/**
 * "Range" with the minimum beside it, "Any" or "5 km+", over a slider in whole kilometres up to 30, or whole miles up
 * to 20 where lengths are in miles, and under it, while a minimum is set, [help] in the help's style: one paragraph,
 * which TalkBack reads right after the slider, as it describes the choice.
 */
@Composable
private fun RangeFilter(minimum: Int, unit: ScooterRangeFilter.Unit, help: List<String>, onChoose: (Int) -> Unit) {
    val colors = scootColors
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            SectionHeader(localized("Range"), Modifier.alignByBaseline())
            Spacer(Modifier.weight(1f))
            // The slider says it to TalkBack.
            Text(
                ScooterRangeFilter.label(minimum),
                style = ScootType.subheadline.weight(if (minimum > 0) IosWeight.semibold else IosWeight.regular).monospacedDigit(),
                color = if (minimum > 0) colors.label else colors.secondaryText,
                modifier = Modifier.alignByBaseline().padding(horizontal = 4.dp).clearAndSetSemantics { },
            )
        }
        Box(
            Modifier
                .fillMaxWidth()
                .heightIn(min = 52.dp)
                .background(colors.tertiarySystemFill, SquircleShape(16.dp))
                .padding(horizontal = 14.dp, vertical = 2.dp),
            contentAlignment = Alignment.Center,
        ) {
            RangeSlider(minimum, unit, onChoose)
        }
        for (line in help) {
            Text(
                line,
                style = ScootType.footnote,
                color = colors.secondaryText,
                modifier = Modifier.padding(horizontal = 4.dp),
            )
        }
    }
}

/**
 * The iPhone's Slider in the app's blue, a step a whole kilometre or mile: a white capsule of a thumb on a track
 * across the card, blue up to the thumb and grey after it. Material's slider underneath takes the drags, taps and
 * arrow keys, mirrors in a right-to-left language and gives TalkBack its steps: it reads "5 km or more, Range,
 * Slider" in one stop, its state first as it reads every control's, and moves a step a swipe up or down. Its thumb
 * and track of our own are still experimental in Material 1.4.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun RangeSlider(minimum: Int, unit: ScooterRangeFilter.Unit, onChoose: (Int) -> Unit) {
    val interaction = remember { MutableInteractionSource() }
    val label = localized("Range")
    val spoken = ScooterRangeFilter.spokenValue(minimum)
    val steps = ScooterRangeFilter.steps(minimum, unit)
    Slider(
        value = steps.toFloat(),
        onValueChange = { onChoose(ScooterRangeFilter.metres(it.roundToInt(), unit)) },
        valueRange = 0f..unit.maximumSteps.toFloat(),
        steps = unit.maximumSteps - 1,
        interactionSource = interaction,
        thumb = { RangeThumb(interaction) },
        track = { RangeTrack(steps.toFloat() / unit.maximumSteps) },
        modifier = Modifier.fillMaxWidth().semantics {
            contentDescription = label
            stateDescription = spoken
        },
    )
}

/**
 * UISlider's thumb: white by day and by night, with the switch's knob's shadow. It stands in the middle of a box 48
 * high, which makes the slider as high, for touches and on the node TalkBack and Accessibility Scanner are given:
 * Material's slider is as high as its thumb, and it was 24 (ctl-2245's TalkBack pass).
 */
@Composable
private fun RangeThumb(interaction: MutableInteractionSource) {
    Box(Modifier.height(RANGE_TARGET_HEIGHT), contentAlignment = Alignment.Center) {
        Capsule(interaction)
    }
}

@Composable
private fun Capsule(interaction: MutableInteractionSource) {
    Box(
        Modifier
            .size(RANGE_THUMB_WIDTH, RANGE_THUMB_HEIGHT)
            .iosShadow(CapsuleShape, Color.Black.copy(alpha = 0.15f), radius = 8.dp, y = 3.dp)
            .iosShadow(CapsuleShape, Color.Black.copy(alpha = 0.06f), radius = 1.dp, y = 3.dp)
            // Drawn, where background(…, CapsuleShape) would give the thumb the shape's semantics: the slider would
            // then have a child, and Compose would move its "Range" off it to a child of its own, which TalkBack
            // reads apart, "Any, Slider" and then "Range".
            .drawBehind { drawOutline(CapsuleShape.createOutline(size, layoutDirection, this), Color.White) }
            .indication(interaction, FocusRing(CapsuleShape)),
    )
}

/**
 * The track: blue from its start to the thumb's middle, [fraction] of the way the thumb goes, and grey on. Material
 * lays it out from the thumb's middle at one end to its middle at the other; the iPhone's runs on under the thumb to
 * the slider's ends, as this one is drawn.
 */
@Composable
private fun RangeTrack(fraction: Float) {
    val colors = scootColors
    val rtl = LocalLayoutDirection.current == LayoutDirection.Rtl
    val rest = if (colors.isDark) RANGE_TRACK_DARK else RANGE_TRACK_LIGHT
    Canvas(Modifier.fillMaxWidth().height(RANGE_TRACK_HEIGHT)) {
        val radius = CornerRadius(size.height / 2)
        val half = RANGE_THUMB_WIDTH.toPx() / 2
        drawRoundRect(rest, Offset(-half, 0f), Size(size.width + 2 * half, size.height), radius)
        // Under the thumb at Any.
        val filled = half + size.width * fraction.coerceIn(0f, 1f)
        val start = if (rtl) size.width + half - filled else -half
        drawRoundRect(colors.actionFill, Offset(start, 0f), Size(filled, size.height), radius)
    }
}

/** iOS 26's slider, measured on an iPhone 17 Pro Max: a thumb 36 by 24, a track 6 high. */
private val RANGE_THUMB_WIDTH = 36.dp
private val RANGE_THUMB_HEIGHT = 24.dp
private val RANGE_TRACK_HEIGHT = 6.dp

/** The slider's height, Android's touch target: its card's 52 less 2 above and under it. */
private val RANGE_TARGET_HEIGHT = 48.dp

/** UIKit's systemFill, the grey of a slider's track past its thumb. */
private val RANGE_TRACK_LIGHT = Color(0x33787880)
private val RANGE_TRACK_DARK = Color(0x5C787880)

/**
 * Providers: one list, of the kinds chosen; with Both and [bikeEntries], two, SCOOTERS and BIKES, each under its glyph
 * and with its own ticks, one without a provider left out, heading and all (Desk [552], design A). The brands of
 * [notYet] end the scooters' list.
 */
@Composable
private fun ProviderFilters(
    entries: List<ScooterProviderEntry>,
    kinds: ScooterVehicleKinds,
    onToggle: (ScooterProviderEntry) -> Unit,
    bikeEntries: List<ScooterProviderEntry>? = null,
    onToggleBike: (ScooterProviderEntry) -> Unit = {},
    notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
        SectionHeader(localized("Providers"))
        val noScooters = entries.isEmpty() && notYet.isEmpty()
        if (bikeEntries == null || (noScooters && bikeEntries.isEmpty())) {
            ProviderList(entries, kinds, onToggle, notYet)
        } else {
            Column(verticalArrangement = Arrangement.spacedBy(18.dp)) {
                if (!noScooters) ProviderGroup(ScooterVehicleKinds.Scooters, entries, onToggle, notYet)
                if (bikeEntries.isNotEmpty()) ProviderGroup(ScooterVehicleKinds.Bikes, bikeEntries, onToggleBike)
            }
        }
    }
}

/** A group of Both's providers: "SCOOTERS" or "BIKES" with the glyph of the Vehicles control, then its list. */
@Composable
private fun ProviderGroup(
    kind: ScooterVehicleKinds,
    entries: List<ScooterProviderEntry>,
    onToggle: (ScooterProviderEntry) -> Unit,
    notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    val colors = scootColors
    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        val title = kind.title
        val style = ScootType.footnote.weight(IosWeight.semibold)
        Row(
            // TalkBack reads the word, not its capitals one by one, as a heading.
            Modifier.padding(horizontal = 4.dp).clearAndSetSemantics {
                contentDescription = title
                heading()
            },
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            SymbolIcon(
                if (kind == ScooterVehicleKinds.Bikes) Symbols.bicycle else Symbols.scooter,
                scaledMetric(15f, 13f),
                colors.secondaryText,
            )
            Text(
                title.uppercase(ScooterLanguage.current.locale),
                style = style.copy(letterSpacing = 0.5.sp),
                color = colors.secondaryText,
            )
        }
        ProviderList(entries, kind, onToggle, notYet)
    }
}

/** The rows of [entries], then those of the brands of [notYet], with a line between two. */
@Composable
private fun ProviderList(
    entries: List<ScooterProviderEntry>,
    kinds: ScooterVehicleKinds,
    onToggle: (ScooterProviderEntry) -> Unit,
    notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    val colors = scootColors
    Column(Modifier.fillMaxWidth().background(colors.secondarySystemGroupedBackground, SquircleShape(16.dp))) {
        if (entries.isEmpty() && notYet.isEmpty()) {
            // No provider operates in this part of the map.
            Box(Modifier.fillMaxWidth().heightIn(min = 56.dp).padding(horizontal = 14.dp), contentAlignment = Alignment.CenterStart) {
                Text(noDataTitle(kinds), style = ScootType.subheadline, color = colors.secondaryText)
            }
        }
        val last = entries.size + notYet.size - 1
        entries.forEachIndexed { index, entry ->
            val away = entry.away
            if (away != null) {
                UnshownProviderRow(entry.provider.displayName, entry.provider.shortName, away.note, emoji = away.emoji)
            } else if (entry.isUnsupported) {
                UnshownProviderRow(entry.provider.displayName, entry.provider.shortName, ScooterUnsupportedExplanation.note)
            } else {
                ProviderRow(entry, kinds, onClick = { onToggle(entry) })
            }
            if (index < last) RowSeparator()
        }
        notYet.forEachIndexed { index, brand ->
            UnshownProviderRow(brand.name, brand.initial, ScooterNotYetExplanation.note)
            if (entries.size + index < last) RowSeparator()
        }
    }
}

/** The line between two providers' rows, from under their names to the list's edge. */
@Composable
private fun RowSeparator() {
    Box(Modifier.padding(start = 62.dp).fillMaxWidth().height(0.5.dp).background(scootColors.separator))
}

@Composable
private fun ProviderRow(entry: ScooterProviderEntry, kinds: ScooterVehicleKinds, onClick: () -> Unit) {
    val colors = scootColors
    val title = entry.provider.displayName
    val label = chipAccessibilityLabel(if (entry.isDown) entry.downLabel else title, entry.count, entry.isDown, kinds = kinds)
    val state = if (entry.isEnabled) localized("Shown") else localized("Hidden")
    Row(
        Modifier
            .fillMaxWidth()
            .plainButton(onClick = onClick)
            .clearAndSetSemantics {
                contentDescription = label
                stateDescription = state
                role = Role.Button
                onClick { onClick(); true }
            }
            .heightIn(min = 56.dp)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // Dark initials on a tint of the provider's colour, never white on the colour itself.
        val initials = ScootType.footnote.weight(IosWeight.bold)
        Box(
            Modifier
                .size(36.dp)
                .background(
                    if (entry.isDown) colors.secondaryLabel.copy(alpha = 0.14f) else colors.providerAccent(entry.provider).copy(alpha = 0.2f),
                    SquircleShape(10.dp),
                ),
            contentAlignment = Alignment.Center,
        ) {
            // The tile keeps its size, so with very large text the initials shrink to fit.
            Text(
                entry.provider.shortName,
                style = initials,
                color = if (entry.isDown) colors.secondaryText else colors.label,
                maxLines = 1,
                softWrap = false,
                autoSize = shrinking(initials, 0.4f),
            )
        }
        // With very large text the count goes under the provider's name, which then has the row's width: beside it
        // "PubliBike / Velospot" broke inside "Velospot" (f80a9728).
        val countUnderName = TextSize.isAccessibility
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
            Text(title, style = ScootType.body.weight(IosWeight.medium), color = if (entry.isDown) colors.secondaryText else colors.label)
            if (entry.isDown) {
                Text(localized("No data right now"), style = ScootType.caption, color = colors.warning)
            } else if (countUnderName) {
                ProviderCount(entry)
            }
        }
        // Spacer(minLength: 8), between the row's own spacing.
        Spacer(Modifier.width(8.dp))
        if (!entry.isDown && !countUnderName) ProviderCount(entry)
        ProviderCheck(entry)
    }
}

/**
 * A provider ScootRadar no longer shows here, after the others, or a brand it doesn't show here yet, after those: its
 * initials and name greyed, "No longer shown here" or "Not on ScootRadar yet" under the name, and no count or check,
 * as there is nothing to choose. TalkBack reads it as text. So is one gone from here or on a break, before those, with
 * "Left this area" or "On a seasonal break" and its [emoji], a waving hand or a snowman, where the others' count is.
 */
@Composable
private fun UnshownProviderRow(title: String, initials: String, note: String, emoji: String? = null) {
    val colors = scootColors
    Row(
        Modifier
            .fillMaxWidth()
            .clearAndSetSemantics { contentDescription = "$title, $note" }
            .heightIn(min = 56.dp)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        val initialsStyle = ScootType.footnote.weight(IosWeight.bold)
        Box(
            Modifier.size(36.dp).background(colors.secondaryLabel.copy(alpha = 0.14f), SquircleShape(10.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Text(
                initials,
                style = initialsStyle,
                color = colors.secondaryText,
                maxLines = 1,
                softWrap = false,
                autoSize = shrinking(initialsStyle, 0.4f),
            )
        }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(1.dp)) {
            Text(title, style = ScootType.body.weight(IosWeight.medium), color = colors.secondaryText)
            Text(note, style = ScootType.caption, color = colors.secondaryText)
        }
        if (emoji != null) Text(emoji, style = ScootType.subheadline, maxLines = 1)
    }
}

/** How many of the provider's scooters the map shows, in grey digits of one width. */
@Composable
private fun ProviderCount(entry: ScooterProviderEntry) {
    // `.contentTransition(.numericText())` rolls a number only when it changes inside an animation, and nothing in the
    // iPhone's sheet animates the counts: they change in place there, as here.
    Text(
        ScooterNumberFormat.integer(entry.count.toLong(), ScooterLanguage.current.locale),
        style = ScootType.subheadline.monospacedDigit(),
        color = scootColors.secondaryText,
        maxLines = 1,
    )
}

/**
 * A check for a provider that is shown, an empty circle for one that is hidden, a dashed circle for one chosen that
 * shares no data: 26 points at the standard text size, growing with the text up to 44, the glyph 22 in 26 (9d12300b).
 */
@Composable
private fun ProviderCheck(entry: ScooterProviderEntry) {
    val colors = scootColors
    val frame = minOf(bodyMetric(26f), 44.dp)
    val glyph = frame * (22f / 26f) * SYMBOL_FRAME
    Box(Modifier.size(frame), contentAlignment = Alignment.Center) {
        when {
            !entry.isEnabled -> SymbolIcon(Symbols.circleRegular, glyph, colors.secondaryText)
            entry.isDown -> Box(
                Modifier
                    .fillMaxSize()
                    .padding(2.dp)
                    .drawBehind {
                        val width = 1.5.dp.toPx()
                        drawCircle(
                            colors.secondaryText,
                            radius = (size.minDimension - width) / 2,
                            style = Stroke(width, pathEffect = PathEffect.dashPathEffect(floatArrayOf(3.5.dp.toPx(), 3.dp.toPx()))),
                        )
                    },
            )
            else -> SymbolIcon(Symbols.checkCircleFillRegular, glyph, colors.actionFill)
        }
    }
}

@Composable
private fun ShowResultsButton(title: String, onClick: () -> Unit) {
    // The button stays over the list. The iPhone's text grows through the third accessibility size and stops there,
    // 40 points against 17 (9d12300b), which Android's largest font scale, 2.0, stays under: it grows all the way.
    Box(
        Modifier
            .padding(horizontal = 20.dp, vertical = 8.dp)
            .fillMaxWidth()
            .heightIn(min = 50.dp)
            .glassButton(
                CapsuleShape,
                glass = Modifier.background(scootColors.actionFill, CapsuleShape),
                focusRing = FocusRing(CapsuleShape, onTint = true),
                onClick = onClick,
            )
            .padding(horizontal = 20.dp, vertical = 14.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(title, style = ScootType.headline, color = Color.White, textAlign = TextAlign.Center)
    }
}

@Composable
private fun SectionHeader(title: String, modifier: Modifier = Modifier) {
    Text(
        title,
        style = ScootType.subheadline.weight(IosWeight.semibold),
        color = scootColors.secondaryText,
        modifier = modifier.padding(horizontal = 4.dp).semantics { heading() },
    )
}

/** Draws the element [height] above where it is laid out, taking no room: the fade over the list's end. */
private fun Modifier.layoutAbove(height: Dp): Modifier = layout { measurable, constraints ->
    val placeable = measurable.measure(constraints)
    layout(placeable.width, 0) { placeable.place(0, -height.roundToPx()) }
}
