package com.plhery.scootradar.ui.dock

import androidx.compose.animation.SizeTransform
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.foundation.text.modifiers.TextAutoSizeLayoutScope
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.IntrinsicMeasurable
import androidx.compose.ui.layout.IntrinsicMeasureScope
import androidx.compose.ui.layout.Layout
import androidx.compose.ui.layout.Measurable
import androidx.compose.ui.layout.MeasurePolicy
import androidx.compose.ui.layout.MeasureResult
import androidx.compose.ui.layout.MeasureScope
import androidx.compose.ui.layout.Placeable
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.semantics.text
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextLayoutResult
import androidx.compose.ui.text.TextMeasurer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Constraints
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.core.SpringSpec
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.cardContent
import com.plhery.scootradar.core.map.cardStatus
import com.plhery.scootradar.core.map.directionsControl
import com.plhery.scootradar.core.map.hideWalkingRoute
import com.plhery.scootradar.core.map.openWalkInMaps
import com.plhery.scootradar.core.map.showWalkingRoute
import com.plhery.scootradar.core.map.straightLineDistance
import com.plhery.scootradar.core.map.walkNote
import com.plhery.scootradar.core.model.RideEstimateDuration
import com.plhery.scootradar.core.model.RidePriceFormatter
import com.plhery.scootradar.core.model.RidePriceQuote
import com.plhery.scootradar.core.model.Scooter
import com.plhery.scootradar.core.model.ScooterCardContent
import com.plhery.scootradar.core.model.ScooterCardFigure
import com.plhery.scootradar.core.model.ScooterDirectionsControl
import com.plhery.scootradar.core.model.ScooterDockStatus
import com.plhery.scootradar.core.model.ScooterWalkNote
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.ui.LocalAnalytics
import com.plhery.scootradar.ui.rememberControllerChanges
import com.plhery.scootradar.ui.sheet.IosMenu
import com.plhery.scootradar.ui.theme.AppearingContent
import com.plhery.scootradar.ui.theme.CapsuleShape
import com.plhery.scootradar.ui.theme.ChangingContent
import com.plhery.scootradar.ui.theme.LocalReduceMotion
import com.plhery.scootradar.ui.theme.ScootType
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.TextSize
import com.plhery.scootradar.ui.theme.animation
import com.plhery.scootradar.ui.theme.designFont
import com.plhery.scootradar.ui.theme.hairline
import com.plhery.scootradar.ui.theme.oneLineShrinkingTo
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.weight
import kotlinx.coroutines.launch
import kotlin.math.ceil
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

// ScooterCard, CardFigureRow, CardFigureCell, CardStatusLine, DirectionsButton and WalkNoteRow in
// ios/ScootRadar/Views/ScooterControls.swift: the card of a chosen scooter (ui.md UI-050 to UI-059, UI-068, UI-069).

/**
 * A scooter's card: the status of the data while it is failing; the provider's tile, its name and what is known
 * of the scooter, which show it on the map; up to three figures; how the price is made up; the night ban; what
 * became of the walk; and Open in and Directions.
 */
@Composable
internal fun ScooterCard(controller: ScooterMapController, scooter: Scooter) {
    // Worked out again whenever the controller changes, as the walk, the price and the status do.
    val changes = rememberControllerChanges(controller)
    val content = remember(changes, scooter) { controller.cardContent(scooter) }
    val status = remember(changes) { controller.cardStatus }
    val target = remember(scooter) { ScooterWalkTarget.Scooter(scooter) }
    val colors = scootColors

    Column(Modifier.fillMaxWidth()) {
        if (status != null) {
            CardStatusLine(controller, status, Modifier.padding(bottom = 10.dp))
        }

        // The brand and what is said of it are given to the parts that show them: a brand learned while its card shows
        // (ScooterMapController.brandsRevision) changes them, and the scooter not at all.
        CardHeader(controller, scooter, scooter.providerInfo, content)

        if (content.figures.isNotEmpty()) {
            CardFigures(controller, scooter, content.figures, Modifier.padding(top = 14.dp))
        }

        content.note?.let { note ->
            Text(
                note,
                style = designFont(12f, tabular = true),
                color = colors.dockQuiet,
                modifier = Modifier.padding(horizontal = 2.dp).padding(top = 10.dp),
            )
        }

        content.curfew?.let { curfew ->
            Row(
                Modifier.padding(horizontal = 2.dp).padding(top = 4.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                SymbolIcon(Symbols.moonFill, textSymbolSize(11f), colors.actionText, Modifier.alignBy(SymbolBaseline))
                Text(curfew, style = designFont(12f, tabular = true), color = colors.dockQuiet, modifier = Modifier.alignByBaseline())
            }
        }

        WalkNote(controller.walkNote(target), Modifier.padding(top = 12.dp))

        // A scooter gone from the map can be neither rented nor walked to.
        val directions = controller.directionsControl(target)
        if (directions != ScooterDirectionsControl.None) {
            // "Open in …" is the wider of the two. Where the feed links no scooter, as Lime's and Bird's never do,
            // it opens the operator's app, or else its page. A brand without an app opens its site, and the button
            // says so.
            val opens = scooter.opensRental
            DockActionRow(Modifier.padding(top = 12.dp), weights = if (opens) listOf(1.5f, 1f) else emptyList()) {
                if (opens) OpenInButton(scooter, openInTitle(scooter.operatorSite, scooter.providerName))
                DirectionsButton(controller, target, directions, prominent = false)
            }
        }
    }
}

/**
 * The tile, the name and the facts, which show the scooter on the map; with no distance to it, only the tile does,
 * and the line under the name asks for the rider's location. The close button at the end.
 */
@Composable
private fun CardHeader(controller: ScooterMapController, scooter: Scooter, provider: ScooterProvider?, content: ScooterCardContent) {
    val colors = scootColors
    val isLocating = controller.isLocating.collectAsState().value
    val hint = if (scooter.isBike) localized("center this bike on the map") else localized("center this scooter on the map")
    val focus = { controller.focusOnScooter(scooter) }
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Row(Modifier.weight(1f), horizontalArrangement = Arrangement.spacedBy(11.dp), verticalAlignment = Alignment.CenterVertically) {
            if (controller.straightLineDistance(scooter) != null) {
                Row(
                    Modifier.weight(1f, fill = false).plainButton(hint = hint, onClick = focus),
                    horizontalArrangement = Arrangement.spacedBy(11.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    ProviderTile(provider, Modifier.clearAndSetSemantics {})
                    TitleBlock(scooter.providerName, Modifier.weight(1f, fill = false), kind = scooter.kindTitle) {
                        content.facts?.let { FactsLine(it) }
                    }
                }
            } else {
                ProviderTile(provider, Modifier.plainButton(label = scooter.providerName, hint = hint, onClick = focus))
                if (isLocating) {
                    TitleBlock(
                        scooter.providerName,
                        Modifier.weight(1f, fill = false).semantics(mergeDescendants = true) {},
                        kind = scooter.kindTitle,
                    ) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                            Spinner(SpinnerSize.Mini)
                            Text(localized("Finding your location…"), style = designFont(12.5f), color = colors.dockQuiet)
                        }
                    }
                } else {
                    // Locates without moving the map, so this card stays open.
                    TitleBlock(
                        scooter.providerName,
                        Modifier.weight(1f, fill = false).plainButton(onClick = controller::locateForWalkingTime),
                        kind = scooter.kindTitle,
                    ) {
                        Text(localized("Turn on location to see walking time"), style = designFont(12.5f), color = colors.actionText)
                    }
                }
            }
        }
        // Spacer(minLength: 4), with the stack's 11 on each side of it.
        Spacer(Modifier.width(26.dp))
        DockCloseButton(
            if (scooter.isBike) localized("Close bike details") else localized("Close scooter details"),
            onClick = { controller.selectScooter(null) },
        )
    }
}

/**
 * The battery and the range under the name. At the standard text size and below they keep to one line: they may run
 * on into the gap before the close button, which sits beside the name, and then shrink to 0.85 of their size, as
 * "100 % de batería, 26,8 km de autonomía" needs 243 points and a 360-point phone gives the title 191 (and a 7-inch
 * tablet's panel 231); they wrap whole only where even that is too narrow. With larger text they wrap in their own
 * width, as the iPhone's always do: its titleBlock lets the line wrap, and its Spacer keeps the gap
 * (ScooterControls.swift:1553-1556, 1600, 1623-1634).
 */
@Composable
private fun FactsLine(facts: String) {
    val style = designFont(12.5f, tabular = true)
    val oneLine = !TextSize.isAboveLarge
    Text(
        facts,
        style = style,
        color = scootColors.dockQuiet,
        autoSize = if (oneLine) oneLineShrinkingTo(style, FACTS_MINIMUM_SCALE) else null,
        modifier = Modifier.testTag(CARD_FACTS_TAG).then(if (oneLine) Modifier.reaching(FACTS_REACH) else Modifier),
    )
}

/**
 * Lays the content out up to [reach] wider than its room, drawn on past its end, while it takes no more than its room
 * in the layout: the gap at the end stays the row's.
 */
private fun Modifier.reaching(reach: Dp): Modifier = layout { measurable, constraints ->
    val wider = if (constraints.hasBoundedWidth) constraints.copy(maxWidth = constraints.maxWidth + reach.roundToPx()) else constraints
    val placeable = measurable.measure(wider)
    layout(minOf(placeable.width, constraints.maxWidth), placeable.height) { placeable.placeRelative(0, 0) }
}

/** How small the facts under the name may get before they wrap, at the standard text size. */
internal const val FACTS_MINIMUM_SCALE = 0.85f

/** How far into the 26 points before the close button the facts may run on one line: 8 stay between them. */
internal val FACTS_REACH = 18.dp

/** The facts' tag, by which the tests find the line. */
internal const val CARD_FACTS_TAG = "cardFacts"

/**
 * The provider's colour with its initials, in the ink that reads on it: 40 points at the standard text size, growing
 * with the text as the body does up to 56, as the close button beside it does, its initials and corners in
 * proportion (ddd8e672). A bike station's card shows it too.
 */
@Composable
internal fun ProviderTile(provider: ScooterProvider?, modifier: Modifier = Modifier) {
    val colors = scootColors
    val side = minOf(bodyMetric(40f), 56.dp)
    // 14 points in the 40-point tile at the standard size.
    val size = with(LocalDensity.current) { (side * 0.35f).toSp() }
    Box(
        modifier.size(side).clip(SquircleShape(side * 0.3f)).background(colors.dot(provider)),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            provider?.shortName ?: "?",
            style = ScootType.style(14f, FontWeight.ExtraBold).copy(fontSize = size),
            color = colors.ink(on = provider),
            maxLines = 1,
        )
    }
}

/** The provider's name, large, with a line under it, at least as tall as the tile. */
@Composable
internal fun TitleBlock(
    name: String,
    modifier: Modifier = Modifier,
    /**
     * A bike's kind beside the name, "E-bike" or "Bike", "Cargo e-bike" or "Cargo bike"; null for a scooter, whose
     * name stands alone.
     */
    kind: String? = null,
    subtitle: @Composable () -> Unit,
) {
    Column(
        modifier.heightIn(min = 40.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
    ) {
        val title = @Composable { titleModifier: Modifier ->
            Text(name, style = designFont(19f, FontWeight.ExtraBold, tracking = -0.38f), color = scootColors.dockText, modifier = titleModifier)
        }
        if (kind == null) {
            title(Modifier)
        } else {
            Row(horizontalArrangement = Arrangement.spacedBy(7.dp), verticalAlignment = Alignment.CenterVertically) {
                title(Modifier.weight(1f, fill = false))
                KindTag(kind)
            }
        }
        subtitle()
    }
}

/** "E-bike", "Bike", "Cargo e-bike" or "Cargo bike" beside a bike's name: small and quiet, in a capsule of the chips' fill. */
@Composable
private fun KindTag(kind: String) {
    val colors = scootColors
    Text(
        kind,
        style = designFont(11.5f, FontWeight.Bold),
        color = colors.dockSecondary,
        maxLines = 1,
        softWrap = false,
        modifier = Modifier
            .background(colors.dockRaised, CapsuleShape)
            .padding(horizontal = 7.dp, vertical = 2.dp),
    )
}

/** Up to three figures in equal cells; with very large text, one a row. The price's cell changes the ride's length. */
@Composable
private fun CardFigures(controller: ScooterMapController, scooter: Scooter, figures: List<ScooterCardFigure>, modifier: Modifier) {
    val cells = @Composable {
        for (figure in figures) {
            val quote = if (figure.kind == ScooterCardFigure.Kind.Price) controller.ridePriceQuote(scooter) else null
            if (quote != null) {
                PriceCell(controller, figure, quote)
            } else {
                CardFigureCell(figure, Modifier.semantics(mergeDescendants = true) {})
            }
        }
    }
    if (TextSize.isAccessibility) {
        Column(modifier, verticalArrangement = Arrangement.spacedBy(CardFigures.spacing)) { cells() }
    } else {
        CardFigureRow(modifier, cells)
    }
}

/** When the card's figures go two over one, or two over two (CardFigureRow.wraps). */
internal object CardFigures {
    val spacing: Dp = 8.dp

    /**
     * Whether three cells across [width] go two over one, or four two over two, as a station's with cargo bikes among
     * its bikes, as on the iPhone. A 375-point phone's card gives them 321; a 440-point one's, about 386.
     */
    fun wraps(count: Int, width: Dp?): Boolean = when {
        width == null -> false
        count == 3 -> width < 300.dp
        count == 4 -> width < 440.dp
        else -> false
    }
}

/**
 * The card's figures side by side in equal cells as tall as the tallest, as on every phone. In a window narrower
 * than any phone's, three would cut what each measures short ("CHF, 10…"), so the third goes under the other two,
 * at their width. Four, as a station's with electric and cargo bikes among its bikes, go two over two on any phone: a
 * quarter of its card leaves "bicis de carga entre ellas" no room.
 */
@Composable
internal fun CardFigureRow(modifier: Modifier = Modifier, content: @Composable () -> Unit) {
    Layout(content, modifier) { measurables, constraints ->
        val spacing = CardFigures.spacing.toPx()
        val gaps = spacing * max(measurables.size - 1, 0)
        val width = if (constraints.hasBoundedWidth) {
            constraints.maxWidth.toFloat()
        } else {
            measurables.sumOf { it.maxIntrinsicWidth(Constraints.Infinity) } + gaps
        }
        val rows = if (CardFigures.wraps(measurables.size, width.toDp())) {
            listOf(0..1, 2..measurables.lastIndex)
        } else {
            listOf(measurables.indices)
        }
        val placed = mutableListOf<Triple<Placeable, Int, Int>>()
        var y = 0
        rows.forEachIndexed { index, cells ->
            val count = cells.count()
            val cellWidth = (width - spacing * max(count - 1, 0)) / max(count, 1)
            val lefts = List(count) { (it * (cellWidth + spacing)).roundToInt() }
            val widths = List(count) { (it * (cellWidth + spacing) + cellWidth).roundToInt() - lefts[it] }
            val height = cells.mapIndexed { column, cell -> measurables[cell].maxIntrinsicHeight(widths[column]) }.maxOrNull() ?: 0
            cells.forEachIndexed { column, cell ->
                placed += Triple(measurables[cell].measure(Constraints.fixed(widths[column], height)), lefts[column], y)
            }
            y += height + if (index < rows.lastIndex) spacing.roundToInt() else 0
        }
        layout(width.roundToInt(), y) {
            for ((placeable, x, top) in placed) placeable.place(x, top)
        }
    }
}

/** One figure: a large number with its unit, and what it measures under it. */
@Composable
internal fun CardFigureCell(
    figure: ScooterCardFigure,
    modifier: Modifier = Modifier,
    /** The number's colour when it is not the text's. */
    tint: Color? = null,
    symbol: ImageVector? = null,
    /** The cell opens a menu: its label says so with a small mark. */
    opensMenu: Boolean = false,
) {
    val colors = scootColors
    val shape = SquircleShape(16.dp)
    val number = designFont(25f, FontWeight.Black, tracking = -1f, tabular = true)
    val label = designFont(11.5f, FontWeight.Medium, tabular = true)
    Column(
        modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.dockTile)
            .hairline(shape, colors.dockHairline)
            .padding(start = 12.dp, top = 12.dp, end = 10.dp, bottom = 11.dp),
        verticalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        Row(horizontalArrangement = Arrangement.spacedBy(2.dp)) {
            if (figure.kind == ScooterCardFigure.Kind.Pedal) {
                // A bike with no motor has no battery to give: a bicycle stands where its figure would, as tall as one.
                Box(contentAlignment = Alignment.CenterStart) {
                    Text("0", style = number, maxLines = 1, modifier = Modifier.alpha(0f).clearAndSetSemantics {})
                    SymbolIcon(Symbols.bicycle, textSymbolSize(22f), tint ?: colors.dockText)
                }
                return@Row
            }
            Text(
                figure.value,
                style = number,
                color = tint ?: colors.dockText,
                maxLines = 1,
                autoSize = shrinking(number, 0.6f),
                modifier = Modifier.alignByBaseline().weight(1f, fill = false),
            )
            figure.unit?.let {
                Text(it, style = designFont(12f, FontWeight.Bold), color = tint ?: colors.dockText, maxLines = 1, modifier = Modifier.alignByBaseline())
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
            symbol?.let { SymbolIcon(it, textSymbolSize(11.5f), tint ?: colors.dockQuiet) }
            FigureLabel(figure.label, label, colors.dockQuiet, Modifier.weight(1f, fill = false))
            if (opensMenu) {
                // `.imageScale(.small)`.
                SymbolIcon(Symbols.unfold, textSymbolSize(11.5f) * 0.8f, colors.dockQuiet)
            }
        }
    }
}

/** `.minimumScaleFactor(_:)`: the style's size, or down to `factor` of it where the line would not fit. */
private fun shrinking(style: TextStyle, factor: Float): TextAutoSize =
    TextAutoSize.StepBased(minFontSize = style.fontSize * factor, maxFontSize = style.fontSize, stepSize = 0.25.sp)

/**
 * What a figure measures, under it. At the standard text size it keeps to one line, a little smaller where it would
 * not fit, as on the iPhone; where even that would cut it short, as "cargo bikes among them" in a third of a 360 dp
 * phone's card ("cargo bikes am…"), it goes on two lines, broken between words. With text larger than standard, up
 * to three lines first rather than "de dista…", then smaller: at 1.3 times the text, Android's largest before the
 * figures go one under the other, two left "bicicletas de carga entr…". Asked ahead how tall it is, as the row asks to
 * make its cells as tall as the tallest, it answers with the lines and size it is drawn at, not those of its full size.
 */
@Composable
private fun FigureLabel(text: String, style: TextStyle, color: Color, modifier: Modifier = Modifier) {
    val larger = TextSize.isAboveLarge
    val sizing = FigureLabelSizing(style.fontSize, oneLineFirst = !larger, lines = if (larger) 3 else 2)
    val measurer = rememberTextMeasurer(cacheSize = 16)
    val measurePolicy = remember(text, style, sizing, measurer) { FigureLabelMeasure(AnnotatedString(text), style, sizing, measurer) }
    Layout(
        content = {
            Text(
                text,
                style = style,
                color = color,
                maxLines = sizing.lines,
                overflow = TextOverflow.Ellipsis,
                autoSize = sizing,
            )
        },
        modifier = modifier,
        measurePolicy = measurePolicy,
    )
}

/**
 * The size a figure's label is drawn at (FigureLabel): its own, or down to 0.8 of it, in steps of a quarter point, the
 * largest at which, in order, it fits on one line (at the standard text size only), on its [lines] broken between
 * words, on them at all; the smallest, cut short, where none does.
 */
private data class FigureLabelSizing(val largest: TextUnit, val oneLineFirst: Boolean, val lines: Int) : TextAutoSize {
    override fun TextAutoSizeLayoutScope.getFontSize(constraints: Constraints, text: AnnotatedString): TextUnit =
        size { performLayout(constraints, text, it) }

    /** The size, [layout] laying the label out at a size given. */
    fun size(layout: (TextUnit) -> TextLayoutResult): TextUnit {
        if (oneLineFirst) largestFitting(layout) { it.lineCount == 1 && it.whole() }?.let { return it }
        largestFitting(layout) { it.whole() && it.betweenWords() }?.let { return it }
        largestFitting(layout) { it.whole() }?.let { return it }
        return largest * SHRINK
    }

    private fun largestFitting(layout: (TextUnit) -> TextLayoutResult, fits: (TextLayoutResult) -> Boolean): TextUnit? {
        val smallest = largest.value * SHRINK
        // The last step is the label's own size.
        val steps = ceil((largest.value - smallest) / STEP).toInt()
        fun at(step: Int): TextUnit = min(smallest + step * STEP, largest.value).sp
        if (fits(layout(at(steps)))) return at(steps)
        if (!fits(layout(at(0)))) return null
        var low = 0
        var high = steps
        while (high - low > 1) {
            val middle = (low + high) / 2
            if (fits(layout(at(middle)))) low = middle else high = middle
        }
        return at(low)
    }

    /** Not cut short with "…". */
    private fun TextLayoutResult.whole(): Boolean = lineCount == 0 || !isLineEllipsized(lineCount - 1)

    /** No word broken across two lines: none ends between two letters or digits. */
    private fun TextLayoutResult.betweenWords(): Boolean {
        val text = layoutInput.text.text
        return (0 until lineCount - 1).none { line ->
            val end = getLineEnd(line)
            end in 1 until text.length && text[end - 1].isLetterOrDigit() && text[end].isLetterOrDigit()
        }
    }

    companion object {
        private const val SHRINK = 0.8f
        private const val STEP = 0.25f
    }
}

/**
 * FigureLabel's measure: its text as laid out, and its height, asked ahead, that of the size and lines FigureLabelSizing
 * gives it at that width. Text's own answers with its full size, so a label that fits on one line only a little smaller
 * would make the row a line taller than what it draws.
 */
private class FigureLabelMeasure(
    private val text: AnnotatedString,
    private val style: TextStyle,
    private val sizing: FigureLabelSizing,
    private val measurer: TextMeasurer,
) : MeasurePolicy {
    override fun MeasureScope.measure(measurables: List<Measurable>, constraints: Constraints): MeasureResult {
        val placeable = measurables.single().measure(constraints)
        return layout(placeable.width, placeable.height) { placeable.place(0, 0) }
    }

    override fun IntrinsicMeasureScope.minIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables.single().minIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.maxIntrinsicWidth(measurables: List<IntrinsicMeasurable>, height: Int): Int =
        measurables.single().maxIntrinsicWidth(height)

    override fun IntrinsicMeasureScope.minIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int = height(width)

    override fun IntrinsicMeasureScope.maxIntrinsicHeight(measurables: List<IntrinsicMeasurable>, width: Int): Int = height(width)

    private fun IntrinsicMeasureScope.height(width: Int): Int {
        val layout = { size: TextUnit ->
            measurer.measure(
                text,
                style.copy(fontSize = size),
                overflow = TextOverflow.Ellipsis,
                maxLines = sizing.lines,
                constraints = Constraints(maxWidth = width),
                layoutDirection = layoutDirection,
                density = this,
            )
        }
        return layout(sizing.size(layout)).size.height
    }
}

/** The price of a ride of the chosen length. The cell is the menu that changes the length. */
@Composable
private fun PriceCell(controller: ScooterMapController, figure: ScooterCardFigure, quote: RidePriceQuote) {
    val colors = scootColors
    val minutes = controller.rideEstimateMinutes.collectAsState().value
    var isOpen by remember { mutableStateOf(false) }
    val label = stringFormat(localized("Ride estimate, %lld minutes"), minutes.toLong())
    // What a double tap does, the iPhone's hint "Changes the ride duration" (ee9874f6, UI-327).
    val hint = localized("change the ride duration")
    val value = priceLabel(quote)
    // The row measures each cell at its tallest neighbour's height: the cell under the menu takes it too.
    Box(propagateMinConstraints = true) {
        CardFigureCell(
            figure,
            Modifier
                .plainButton(hint = hint) { isOpen = true }
                .clearAndSetSemantics {
                    contentDescription = label
                    stateDescription = value
                    // Voice Access answers to what the cell shows, "4.50 CHF, 10 min", as Voice Control does (b55719d0).
                    text = AnnotatedString("${figure.value} ${figure.label}")
                    role = Role.DropdownList
                    onClick(label = hint) { isOpen = true; true }
                },
            tint = if (quote.passApplied) colors.good else null,
            symbol = if (quote.passApplied) Symbols.ticketFill else null,
            opensMenu = true,
        )
        IosMenu(
            expanded = isOpen,
            onDismiss = { isOpen = false },
            choices = RideEstimateDuration.allowedMinutes.map { stringFormat(localized("%lld min"), it.toLong()) },
            chosen = RideEstimateDuration.allowedMinutes.indexOf(minutes),
            onChoose = {
                controller.setRideEstimateMinutes(RideEstimateDuration.allowedMinutes[it])
                isOpen = false
            },
        )
    }
}

/**
 * "≈ CHF 4.50 for 10 min", or "From USD 5.50 for 10 min" where the minute fee is the lowest of a range, followed by
 * "Pass applied" when a pass lowers it.
 */
internal fun priceLabel(quote: RidePriceQuote): String {
    val price = RidePriceFormatter.string(quote.totalMinorUnits, quote.currency)
    val estimate = stringFormat(
        if (quote.minuteFeeFrom) localized("From %1\$@ for %2\$lld min") else localized("≈ %1\$@ for %2\$lld min"),
        if (quote.plusTax) stringFormat(localized("%@ + tax"), price) else price,
        quote.durationMinutes.toLong(),
    )
    if (!quote.passApplied) return estimate
    return stringFormat(localized("%1\$@ · %2\$@"), estimate, localized("Pass applied"))
}

/**
 * Open in the provider's app: the scooter's own link where the feed gives one, or else the operator's app, as also
 * where no link to the scooter opens, as Bolt's bolt:// without its app. A tap that opened nothing, as an operator's own scheme without its app and with no
 * app in the catalog to fall back on, is felt to fail rather than doing nothing.
 */
@Composable
private fun OpenInButton(scooter: Scooter, title: String) {
    val context = LocalContext.current
    val analytics = LocalAnalytics.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    DockActionButton(
        prominent = true,
        onClick = {
            // The tap, whatever opens: rental_open never says whether the operator's app is installed.
            // Of a brand the live catalog added, kind live (docs/live-catalog.md, "Use counter").
            analytics?.track(
                "rental_open",
                provider = scooter.provider,
                result = if (scooter.rentalURL != null) null else if (scooter.operatorSite == null) "app" else "site",
                kind = ScooterAnalytics.providerKind(scooter.provider),
                cargo = scooter.isCargoBike,
            )
            scope.launch {
                val opened = scooter.openRental(
                    openRentalLink = { context.openRentalLink(it) },
                    openLink = { url, appOnly -> context.openLink(url, appOnly) },
                )
                if (opened == null) haptics.performHapticFeedback(HapticFeedbackType.Reject)
            }
        },
    ) {
        DockActionLabel(title, if (scooter.isBike) Symbols.bicycleBold else Symbols.scooterBold)
    }
}

/** What the button of a scooter's or a station's card says: its app opens, or its [site] where it has no app. */
internal fun openInTitle(site: String?, provider: String): String =
    stringFormat(localized(if (site == null) "Open in %@" else "Open %@’s website"), provider)

/**
 * Directions, Hide route or Open in Maps, as the walk stands ([control], which the card reads: given the same
 * controller and target, the button would be skipped as the walk changes); while the rider is located or the way
 * found, a spinner in place of its symbol, and a tap waits as the rider does.
 */
@Composable
internal fun DirectionsButton(
    controller: ScooterMapController,
    target: ScooterWalkTarget,
    control: ScooterDirectionsControl,
    prominent: Boolean,
) {
    val colors = scootColors
    val isFinding = control == ScooterDirectionsControl.Finding
    val spring = IosMotion.snappy(duration = 0.24)
    val reduceMotion = LocalReduceMotion.current
    DockActionButton(
        prominent = prominent,
        onClick = {
            when (control) {
                ScooterDirectionsControl.Directions -> controller.showWalkingRoute(target)
                ScooterDirectionsControl.HideRoute -> controller.hideWalkingRoute()
                ScooterDirectionsControl.OpenInMaps -> controller.openWalkInMaps(target)
                // Busy: the tap waits for the way like the rider does.
                ScooterDirectionsControl.Finding, ScooterDirectionsControl.None -> Unit
            }
        },
        label = if (isFinding) localized("Finding the way…") else directionsTitle(control),
    ) {
        // The label changes with the walk's phase, in its animation: the old one fades out as the new fades in. Its
        // symbol and its title each change by themselves, as a Label's do, so that a title that stays (Directions while
        // the way is being found) is left as it is (UI-198). Under Reduce Motion each is the new one in the frame the walk
        // changes, as the iPhone's nil animation lays it out at once.
        Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
            CrossFaded(directionsSymbol(control) to isFinding, spring, reduceMotion, label = "directions symbol") { (symbol, finding) ->
                Box(contentAlignment = Alignment.Center) {
                    SymbolIcon(symbol, textSymbolSize(14f), LocalContentColor.current, Modifier.alpha(if (finding) 0f else 1f))
                    // In the symbol's overlay: the spinner takes the symbol's place and none of its own.
                    if (finding) {
                        Box(Modifier.matchParentSize().wrapContentSize(unbounded = true)) {
                            Spinner(SpinnerSize.Mini, if (prominent) Color.White else colors.dockText)
                        }
                    }
                }
            }
            CrossFaded(directionsTitle(control), spring, reduceMotion, label = "directions title") { title ->
                DockActionTitle(title)
            }
        }
    }
}

/**
 * [content] for [state]: as it changes, the old one fades out as the new fades in on [spring], and the size eases on it.
 * [atOnce] (Reduce Motion), the new one in the frame [state] changes (ChangingContent).
 */
@Composable
private fun <S> CrossFaded(state: S, spring: SpringSpec, atOnce: Boolean, label: String, content: @Composable (S) -> Unit) {
    ChangingContent(
        targetState = state,
        atOnce = atOnce,
        transitionSpec = {
            fadeIn(spring.animation()) togetherWith fadeOut(spring.animation()) using
                SizeTransform(clip = false) { _, _ -> spring.animation() }
        },
        contentAlignment = Alignment.Center,
        label = label,
    ) { content(it) }
}

private fun directionsTitle(control: ScooterDirectionsControl): String = when (control) {
    ScooterDirectionsControl.Directions, ScooterDirectionsControl.Finding, ScooterDirectionsControl.None -> localized("Directions")
    ScooterDirectionsControl.HideRoute -> localized("Hide route")
    ScooterDirectionsControl.OpenInMaps -> localized("Open in Maps (Google Maps)")
}

/** The button's symbol, in a dock action's bold (`.dockActionStyle`, UI-364). */
internal fun directionsSymbol(control: ScooterDirectionsControl): ImageVector = when (control) {
    ScooterDirectionsControl.Directions, ScooterDirectionsControl.Finding, ScooterDirectionsControl.None -> Symbols.walk
    ScooterDirectionsControl.HideRoute -> Symbols.close
    ScooterDirectionsControl.OpenInMaps -> Symbols.mapBold
}

/**
 * The status of the data at the top of a card while it is failing, with Try again after a failed refresh. The
 * button keeps its 44-point target and the line stays compact; with very large text the status has the whole width.
 */
@Composable
internal fun CardStatusLine(controller: ScooterMapController, status: ScooterDockStatus, modifier: Modifier = Modifier) {
    val colors = scootColors
    val isLoading = controller.isLoading.collectAsState().value
    val tryAgain = @Composable {
        Box(
            Modifier.plainButton(enabled = !isLoading, onClick = controller::retryLoad).heightIn(min = 44.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            Text(localized("Try again"), style = ScootType.caption.weight(FontWeight.SemiBold), color = colors.actionText, maxLines = 1)
        }
    }
    if (TextSize.isAccessibility) {
        Column(modifier.fillMaxWidth()) {
            DockStatusLabel(status)
            if (status.isWarning) tryAgain()
        }
    } else {
        Row(
            modifier
                .fillMaxWidth()
                .then(if (status.isWarning) Modifier.overhang(8.dp) else Modifier),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            DockStatusLabel(status, Modifier.weight(1f))
            if (status.isWarning) {
                // Spacer(minLength: 4), with the stack's 8 on each side of it.
                Spacer(Modifier.width(20.dp))
                tryAgain()
            }
        }
    }
}

/** `.padding(.vertical, -by)`: the content laid out `by` shorter at the top and at the bottom, and drawn whole. */
private fun Modifier.overhang(by: Dp): Modifier = layout { measurable, constraints ->
    val reach = by.roundToPx()
    val placeable = measurable.measure(constraints.copy(maxHeight = if (constraints.hasBoundedHeight) constraints.maxHeight + 2 * reach else Constraints.Infinity))
    layout(placeable.width, max(0, placeable.height - 2 * reach)) { placeable.place(0, -reach) }
}

/**
 * What became of a walk, on its card, fading in and out as the walk goes: no location or no route in the colour of
 * a warning; there, in green; or the scooter gone from the map.
 */
@Composable
internal fun WalkNote(note: ScooterWalkNote?, modifier: Modifier = Modifier) {
    val spring = IosMotion.snappy(duration = 0.24)
    val reduceMotion = LocalReduceMotion.current
    // The note stays as it was while it fades.
    val shown = remember { mutableStateOf(note) }
    if (note != null) shown.value = note
    // Under Reduce Motion there or gone in the frame the walk changes (UI-184).
    AppearingContent(
        visible = note != null,
        atOnce = reduceMotion,
        enter = fadeIn(spring.animation()) + expandVertically(spring.animation()),
        exit = fadeOut(spring.animation()) + shrinkVertically(spring.animation()),
    ) {
        shown.value?.let { WalkNoteRow(it, modifier) }
    }
}

@Composable
private fun WalkNoteRow(note: ScooterWalkNote, modifier: Modifier = Modifier) {
    val colors = scootColors
    val color = when (note) {
        ScooterWalkNote.NoLocation, ScooterWalkNote.NoRoute -> colors.warning
        ScooterWalkNote.Arrived -> colors.good
        ScooterWalkNote.Gone -> colors.secondaryText
    }
    Row(
        modifier.fillMaxWidth().padding(horizontal = 2.dp).semantics(mergeDescendants = true) {},
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        SymbolIcon(Symbols.named(note.systemImage) ?: Symbols.warning, textSymbolSize(12f), color, Modifier.alignBy(SymbolBaseline))
        Text(
            note.text,
            style = ScootType.footnote.weight(FontWeight.SemiBold),
            color = color,
            modifier = Modifier.alignByBaseline().weight(1f),
        )
    }
}
