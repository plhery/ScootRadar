package com.plhery.scootradar.ui.settings

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateDpAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.indication
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.RowScope
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.selection.toggleable
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.addOutline
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.ui.dock.FixedSymbol
import com.plhery.scootradar.ui.dock.SymbolIcon
import com.plhery.scootradar.ui.dock.plainButton
import com.plhery.scootradar.ui.dock.textSymbolSize
import com.plhery.scootradar.ui.theme.CapsuleShape
import com.plhery.scootradar.ui.theme.FocusRing
import com.plhery.scootradar.ui.theme.IosWeight
import com.plhery.scootradar.ui.theme.ScootType
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.clipDrawing
import com.plhery.scootradar.ui.theme.iosShadow
import com.plhery.scootradar.ui.theme.monospacedDigit
import com.plhery.scootradar.ui.theme.motion
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.shrinking
import com.plhery.scootradar.ui.theme.weight
import kotlinx.coroutines.delay
import kotlin.math.roundToInt

// SwiftUI's Form as iOS 26 draws it in a sheet, with its Toggle, Stepper, segmented Picker and Label, and ExternalLinkRow in
// ios/ScootRadar/Views/ScooterControls.swift (ui.md UI-088, UI-404).

/**
 * A section of a form: its [header], what stands on the sheet itself ([bare], the tiles), the rounded group of
 * [rows] with a hairline between them that starts where their text does, [separatorInset] in, and its [footer]. The
 * header and the footer are in the darker grey that reads at 4.5 to 1 on the sheet, as the iPhone's are since
 * 357f0c2c (ScooterPalette.secondaryText).
 */
@Composable
internal fun FormSection(
    header: String? = null,
    footer: String? = null,
    separatorInset: Dp = ROW_PADDING,
    bare: (@Composable ColumnScope.() -> Unit)? = null,
    rows: List<@Composable () -> Unit> = emptyList(),
) {
    val colors = scootColors
    Column(Modifier.fillMaxWidth().padding(horizontal = SECTION_MARGIN).padding(top = SECTION_GAP)) {
        if (header != null) {
            Text(
                header,
                style = ScootType.subheadline.weight(IosWeight.semibold),
                color = colors.secondaryText,
                modifier = Modifier.padding(start = ROW_PADDING, end = ROW_PADDING, bottom = 8.dp).semantics { heading() },
            )
        }
        bare?.invoke(this)
        if (rows.isNotEmpty()) {
            // Under the tiles the rows stand apart, as far as the tiles stand from each other, and round all four
            // corners. On the iPhone a Form's clear row runs into the next one's square top corners, which the
            // rider found had no margin (app-aw).
            if (bare != null) Spacer(Modifier.height(TILE_SPACING))
            val shape = SquircleShape(SECTION_RADIUS)
            Column(Modifier.fillMaxWidth().clipDrawing(shape).background(colors.secondarySystemGroupedBackground)) {
                rows.forEachIndexed { index, row ->
                    val part = SectionRowShape(shape, first = index == 0, last = index == rows.lastIndex)
                    CompositionLocalProvider(LocalRowShape provides part) { row() }
                    if (index < rows.lastIndex) FormSeparator(separatorInset)
                }
            }
        }
        if (footer != null) {
            Text(
                footer,
                style = ScootType.footnote,
                color = colors.secondaryText,
                modifier = Modifier.padding(start = ROW_PADDING, end = ROW_PADDING, top = 8.dp),
            )
        }
    }
}

/** The shape of the row being composed in a section, which its focus ring takes; none outside a section. */
private val LocalRowShape = staticCompositionLocalOf<Shape?> { null }

/**
 * A row's part of its [section]'s shape: the section's corners where the row ends it, square where another row
 * follows, so that its focus ring keeps inside the section's clip.
 */
private class SectionRowShape(private val section: Shape, private val first: Boolean, private val last: Boolean) : Shape {
    override fun createOutline(size: Size, layoutDirection: LayoutDirection, density: Density): Outline {
        val row = Rect(Offset.Zero, size)
        if (!first && !last) return Outline.Rectangle(row)
        // The section, run on past the row's square ends as far as a corner reaches, and cut back to the row.
        val reach = with(density) { SECTION_RADIUS.toPx() } * 2
        val above = if (first) 0f else reach
        val below = if (last) 0f else reach
        val run = Path().apply {
            addOutline(section.createOutline(Size(size.width, size.height + above + below), layoutDirection, density))
            translate(Offset(0f, -above))
        }
        return Outline.Generic(Path.combine(PathOperation.Intersect, run, Path().apply { addRect(row) }))
    }

    override fun equals(other: Any?) =
        other is SectionRowShape && other.section == section && other.first == first && other.last == last

    override fun hashCode() = (section.hashCode() * 31 + first.hashCode()) * 31 + last.hashCode()
}

@Composable
private fun FormSeparator(inset: Dp) {
    Box(Modifier.padding(start = inset).fillMaxWidth().height(0.5.dp).background(scootColors.separator))
}

/**
 * A row of the list, at least as tall as iOS 26's. A tap acts on [onClick], and the row greys under the finger as
 * a list's cell does, and a little under a mouse's pointer; [selected] makes it one of a group of choices for
 * TalkBack.
 */
@Composable
internal fun FormRow(
    modifier: Modifier = Modifier,
    onClick: (() -> Unit)? = null,
    selected: Boolean? = null,
    content: @Composable RowScope.() -> Unit,
) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val hovered by interaction.collectIsHoveredAsState()
    val highlight = if (scootColors.isDark) CELL_HIGHLIGHT_DARK else CELL_HIGHLIGHT_LIGHT
    val press = when {
        onClick == null -> Modifier
        selected != null -> Modifier.selectable(selected, interaction, FocusRing(LocalRowShape.current), role = Role.RadioButton, onClick = onClick)
        else -> Modifier.clickable(interaction, FocusRing(LocalRowShape.current), role = Role.Button, onClick = onClick)
    }
    Row(
        modifier
            .fillMaxWidth()
            .drawBehind {
                if (pressed) drawRect(highlight) else if (hovered) drawRect(highlight.copy(alpha = highlight.alpha / 2))
            }
            .then(press)
            .heightIn(min = ROW_HEIGHT)
            .padding(horizontal = ROW_PADDING, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        content = content,
    )
}

/** A NavigationLink's row: its label, and the chevron that says it opens a page. */
@Composable
internal fun FormNavigationRow(onClick: () -> Unit, label: @Composable RowScope.() -> Unit) {
    FormRow(onClick = onClick) {
        label()
        FixedSymbol(Symbols.chevronRightSystem, 13f, scootColors.tertiaryLabel, Modifier.clearAndSetSemantics { })
    }
}

/**
 * LabeledContent's row, as UIKit's value cell lays it out: [label] at the start and [value] at the end where both
 * fit on one line whole, else the value under the label, as at the largest text sizes. TalkBack reads the two as
 * one, as VoiceOver does.
 */
@Composable
internal fun FormValueRow(label: @Composable () -> Unit, modifier: Modifier = Modifier, value: @Composable () -> Unit) {
    FormRow(modifier.semantics(mergeDescendants = true) { }) {
        Layout(content = { Box { label() }; Box { value() } }, modifier = Modifier.weight(1f)) { (start, end), constraints ->
            val width = constraints.maxWidth
            val gap = 8.dp.roundToPx()
            val loose = constraints.copy(minWidth = 0, minHeight = 0)
            val inLine = start.maxIntrinsicWidth(Constraints.Infinity) + gap + end.maxIntrinsicWidth(Constraints.Infinity) <= width
            if (inLine) {
                val valuePlaceable = end.measure(loose)
                val labelPlaceable = start.measure(loose.copy(maxWidth = width - gap - valuePlaceable.width))
                val height = maxOf(labelPlaceable.height, valuePlaceable.height)
                layout(width, height) {
                    labelPlaceable.place(0, (height - labelPlaceable.height) / 2)
                    valuePlaceable.place(width - valuePlaceable.width, (height - valuePlaceable.height) / 2)
                }
            } else {
                val labelPlaceable = start.measure(loose)
                val valuePlaceable = end.measure(loose)
                val below = labelPlaceable.height + 4.dp.roundToPx()
                layout(width, below + valuePlaceable.height) {
                    labelPlaceable.place(0, 0)
                    valuePlaceable.place(0, below)
                }
            }
        }
    }
}

/** `Label(title, systemImage:)` in a list: the symbol in the tint as `Color.accentColor` draws it, in a column of its own, then the text. */
@Composable
internal fun RowScope.FormLabel(title: String, symbol: ImageVector, detail: String? = null) {
    Box(Modifier.width(LABEL_ICON), contentAlignment = Alignment.Center) {
        SymbolIcon(symbol, textSymbolSize(17f), scootColors.accentColor, Modifier.clearAndSetSemantics { })
    }
    FormText(title, Modifier.padding(start = LABEL_GAP - 8.dp).weight(1f), detail)
}

/** A row's text, with a smaller grey line under it. */
@Composable
internal fun FormText(title: String, modifier: Modifier = Modifier, detail: String? = null) {
    FormText(AnnotatedString(title), modifier, detail)
}

@Composable
internal fun FormText(
    title: AnnotatedString,
    modifier: Modifier = Modifier,
    detail: String? = null,
    detailStyle: Detail = Detail.Footnote,
) {
    Column(modifier, verticalArrangement = Arrangement.spacedBy(2.dp)) {
        Text(title, style = ScootType.body, color = scootColors.label)
        if (detail != null) {
            Text(
                detail,
                style = if (detailStyle == Detail.Footnote) ScootType.footnote else ScootType.subheadline,
                // Under a choice in the darker grey, as the iPhone's since 357f0c2c; under a link the system's grey,
                // as its ExternalLinkRow keeps.
                color = if (detailStyle == Detail.Footnote) scootColors.secondaryLabel else scootColors.secondaryText,
            )
        }
    }
}

/** The size and grey of the line under a row's text: footnote under a link, subheadline under a choice. */
internal enum class Detail { Footnote, Subheadline }

/** ExternalLinkRow: a row that leaves the app, its text and an arrow that says so. */
@Composable
internal fun ExternalLinkRow(title: String, onOpen: () -> Unit, detail: String? = null, symbol: ImageVector? = null) {
    FormRow(onClick = onOpen) {
        if (symbol != null) FormLabel(title, symbol, detail) else FormText(title, Modifier.weight(1f), detail)
        // `.footnote.semibold`, which grows with the text.
        SymbolIcon(Symbols.arrowUpRight, textSymbolSize(13f), scootColors.tertiaryLabel, Modifier.clearAndSetSemantics { })
    }
}

/** A Toggle's row: its title, and the switch at the end; TalkBack reads the two as one switch. */
@Composable
internal fun FormToggleRow(title: String, isOn: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier
            .fillMaxWidth()
            .toggleable(value = isOn, interactionSource = null, indication = FocusRing(LocalRowShape.current), role = Role.Switch, onValueChange = onChange)
            .heightIn(min = ROW_HEIGHT)
            .padding(horizontal = ROW_PADDING, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Text(title, style = ScootType.body, color = scootColors.label, modifier = Modifier.weight(1f))
        IosSwitch(isOn)
    }
}

/** UISwitch, 51 by 31 points, in the app's blue when on (UI-404). The row it is in takes the taps. */
@Composable
internal fun IosSwitch(isOn: Boolean, modifier: Modifier = Modifier) {
    val colors = scootColors
    val spring = IosMotion.snappy(duration = 0.3)
    val track by animateColorAsState(if (isOn) colors.accent else switchOff(colors.isDark), motion(spring), label = "track")
    val knob by animateDpAsState(if (isOn) SWITCH_WIDTH - SWITCH_KNOB - 2.dp else 2.dp, motion(spring), label = "knob")
    Box(
        modifier
            .size(SWITCH_WIDTH, SWITCH_HEIGHT)
            .background(track, CapsuleShape)
            .clearAndSetSemantics { },
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            Modifier
                .offset { IntOffset(knob.roundToPx(), 0) }
                .size(SWITCH_KNOB)
                .iosShadow(CapsuleShape, Color.Black.copy(alpha = 0.15f), radius = 8.dp, y = 3.dp)
                .iosShadow(CapsuleShape, Color.Black.copy(alpha = 0.06f), radius = 1.dp, y = 3.dp)
                .background(Color.White, CapsuleShape),
        )
    }
}

/** The track of a switch that is off: UIKit's grey, which the sheet shows a little through. */
private fun switchOff(dark: Boolean): Color = if (dark) Color(0x52787880) else Color(0x29787880)

/**
 * A Stepper's row: [title] and [valueText] on one side, the − and + buttons on the other, moving [value] in steps
 * of [step] within [range]. TalkBack reads it as one control that swipes up and down move.
 */
@Composable
internal fun FormStepperRow(title: String, value: Int, valueText: String, range: IntRange, step: Int, onChange: (Int) -> Unit) {
    val colors = scootColors
    FormRow(
        Modifier.semantics(mergeDescendants = true) {
            contentDescription = title
            stateDescription = valueText
            progressBarRangeInfo = ProgressBarRangeInfo(
                value.toFloat(),
                range.first.toFloat()..range.last.toFloat(),
                steps = (range.last - range.first) / step - 1,
            )
            setProgress { target ->
                val next = ((target / step).roundToInt() * step).coerceIn(range.first, range.last)
                if (next != value) onChange(next)
                true
            }
        },
    ) {
        Text(title, style = ScootType.body, color = colors.label, modifier = Modifier.weight(1f).clearAndSetSemantics { })
        Text(valueText, style = ScootType.body.monospacedDigit(), color = colors.secondaryText, modifier = Modifier.clearAndSetSemantics { })
        Row(
            Modifier
                .padding(start = 8.dp)
                .height(32.dp)
                .background(colors.tertiarySystemFill, CapsuleShape)
                .clearAndSetSemantics { },
            verticalAlignment = Alignment.CenterVertically,
        ) {
            StepperHalf(Symbols.minus, enabled = value > range.first) { onChange((value - step).coerceAtLeast(range.first)) }
            Box(Modifier.width(1.dp).height(18.dp).background(colors.separator))
            StepperHalf(Symbols.plus, enabled = value < range.last) { onChange((value + step).coerceAtMost(range.last)) }
        }
    }
}

/**
 * A segmented Picker's row, as iOS 26 draws one in a Form: a capsule of a fill across the row, 32 high, with the
 * chosen segment raised in it, white, or grey by night, and no line between the others. Each segment is a radio
 * button for TalkBack, which reads [spokenLabel] where it shows [label], and takes taps the row's whole height.
 */
@Composable
internal fun <T> FormSegmentedRow(
    choices: List<T>,
    selected: T,
    label: (T) -> String,
    spokenLabel: (T) -> String,
    onSelect: (T) -> Unit,
) {
    val colors = scootColors
    val fill = colors.tertiarySystemFill
    val raised = if (colors.isDark) colors.systemGray2 else Color.White
    Row(
        Modifier
            .fillMaxWidth()
            .heightIn(min = ROW_HEIGHT)
            .padding(horizontal = ROW_PADDING)
            .drawBehind {
                val inset = SEGMENTED_MARGIN.toPx()
                val height = size.height - 2 * inset
                drawRoundRect(fill, Offset(0f, inset), Size(size.width, height), CornerRadius(height / 2))
            }
            .padding(horizontal = SEGMENT_INSET)
            .selectableGroup(),
    ) {
        choices.forEach { choice ->
            val isSelected = choice == selected
            val interaction = remember { MutableInteractionSource() }
            val shown = label(choice)
            val spoken = spokenLabel(choice)
            Box(
                Modifier
                    .weight(1f)
                    .selectable(isSelected, interaction, indication = null, role = Role.RadioButton) { onSelect(choice) }
                    // Nothing under it read: the chosen one's capsule has its shape's semantics, and Compose hands
                    // TalkBack the description of a segment with children as a child of its own, so TalkBack was
                    // given both, "km" and "Kilometres" (ctl-2245's TalkBack pass).
                    .clearAndSetSemantics {
                        contentDescription = spoken
                        // Voice Access answers to "km" as shown; TalkBack reads "Kilometres".
                        if (shown != spoken) text = AnnotatedString(shown)
                    }
                    .padding(vertical = SEGMENTED_MARGIN + SEGMENT_INSET),
            ) {
                Box(
                    Modifier
                        .fillMaxWidth()
                        .heightIn(min = SEGMENT_HEIGHT)
                        .then(if (isSelected) Modifier.background(raised, CapsuleShape) else Modifier)
                        .indication(interaction, FocusRing(CapsuleShape))
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    val style = ScootType.footnote.weight(if (isSelected) IosWeight.medium else IosWeight.regular)
                    Text(
                        shown,
                        style = style,
                        color = colors.label,
                        maxLines = 1,
                        softWrap = false,
                        textAlign = TextAlign.Center,
                        autoSize = shrinking(style, 0.7f),
                        modifier = Modifier.clearAndSetSemantics { },
                    )
                }
            }
        }
    }
}

/**
 * The − or the + of a stepper: a step for a tap, and held down, as on the iPhone's (UIStepper's autorepeat), more of
 * them after half a second, until the finger lifts or the end of the range is reached.
 */
@Composable
private fun StepperHalf(symbol: ImageVector, enabled: Boolean, onStep: () -> Unit) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val step by rememberUpdatedState(onStep)
    val canStep by rememberUpdatedState(enabled)
    // Whether this press has stepped by itself: lifting the finger is then no tap.
    var repeats by remember { mutableStateOf(false) }
    LaunchedEffect(pressed) {
        repeats = false
        if (!pressed) return@LaunchedEffect
        delay(STEPPER_HOLD_MS)
        repeats = true
        while (canStep) {
            step()
            delay(STEPPER_REPEAT_MS)
        }
    }
    Box(
        Modifier
            .widthIn(min = 46.dp)
            .height(32.dp)
            .plainButton(enabled = enabled, interaction = interaction) { if (!repeats) step() },
        contentAlignment = Alignment.Center,
    ) {
        FixedSymbol(symbol, 15f, if (enabled) scootColors.label else scootColors.tertiaryLabel)
    }
}

/** How long a stepper's button is held before it steps by itself, and the time between two of those steps. */
private const val STEPPER_HOLD_MS = 500L
private const val STEPPER_REPEAT_MS = 100L

/** How far a section stands in from the sheet's edges. */
internal val SECTION_MARGIN = 16.dp

/** The room above a section, and its header. */
private val SECTION_GAP = 20.dp

private val SECTION_RADIUS = 26.dp

/** The text of a row from the edge of its group. */
internal val ROW_PADDING = 16.dp

private val ROW_HEIGHT = 52.dp

/** The column a label's symbol stands in, and the room after it. */
private val LABEL_ICON = 28.dp
private val LABEL_GAP = 14.dp

/** Where the text of a row with a label's symbol starts, for the hairline under it. */
internal val LABEL_TEXT_INSET = ROW_PADDING + LABEL_ICON + LABEL_GAP

/** A cell of a list under the finger: systemGray4. */
private val CELL_HIGHLIGHT_LIGHT = Color(0xFFD1D1D6)
private val CELL_HIGHLIGHT_DARK = Color(0xFF3A3A3C)

/**
 * A segmented control's room above and below it in its row, which makes the row 61 high as the iPhone's, and its
 * segments': 32 high in all, a segment 28 (iOS 26 on an iPhone 17 Pro Max, issue #14).
 */
private val SEGMENTED_MARGIN = 14.5.dp
private val SEGMENT_INSET = 2.dp
private val SEGMENT_HEIGHT = 28.dp

private val SWITCH_WIDTH = 51.dp
private val SWITCH_HEIGHT = 31.dp
private val SWITCH_KNOB = 27.dp
