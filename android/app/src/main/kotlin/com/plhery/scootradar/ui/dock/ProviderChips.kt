package com.plhery.scootradar.ui.dock

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.snap
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsHoveredAsState
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyItemScope
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.drawOutline
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.layout
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.offset
import com.plhery.scootradar.core.IosMotion
import com.plhery.scootradar.core.generated.ScooterProvider
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.allProviderCount
import com.plhery.scootradar.core.map.allProvidersSelected
import com.plhery.scootradar.core.model.ScooterFadedCount
import com.plhery.scootradar.core.model.ScooterLanguage
import com.plhery.scootradar.core.model.ScooterMapLook
import com.plhery.scootradar.core.model.ScooterNotYetBrand
import com.plhery.scootradar.core.model.ScooterNumberFormat
import com.plhery.scootradar.core.model.ScooterProviderAway
import com.plhery.scootradar.core.model.ScooterProviderEntry
import com.plhery.scootradar.core.model.ScooterVehicleKinds
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.ui.theme.ChangingContent
import com.plhery.scootradar.ui.theme.FocusRing
import com.plhery.scootradar.ui.theme.LocalReduceMotion
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.animation
import com.plhery.scootradar.ui.theme.designFont
import com.plhery.scootradar.ui.theme.hairline
import com.plhery.scootradar.ui.theme.scootColors

// The dock's provider chips in ios/ScootRadar/Views/ScooterControls.swift: providerChips, providerChip,
// quickProviderHint and QuickProviderFilterChip (ui.md UI-039, UI-040, UI-262, UI-263).

/**
 * "All", then a chip for each provider in view, side by side in a row that scrolls and runs to the edges of the
 * dock, then a grey one for each gone from here or on a break, then one for each that ScootRadar no longer shows here,
 * and last a grey one for each brand of [notYet], which it doesn't show here yet. A chip is 40 points to look at in a row that is 44 to touch. When the order changes
 * the chips slide to their new places.
 */
@Composable
internal fun ProviderChips(
    controller: ScooterMapController,
    chips: List<ScooterProviderEntry>,
    notYet: List<ScooterNotYetBrand> = emptyList(),
) {
    val colors = scootColors
    val motion = if (LocalReduceMotion.current) null else IosMotion.snappy(duration = 0.25)
    // "All" and the hints read these through the controller.
    controller.enabledProviders.collectAsState().value
    controller.enabledBikeProviders.collectAsState().value
    controller.visibleProviderCounts.collectAsState().value
    val kinds = controller.vehicleKinds.collectAsState().value
    val explain = rememberUnsupportedExplainer(controller)
    val explainNotYet = rememberNotYetExplainer(controller)
    val explainAway = rememberAwayExplainer(controller)
    // The counts roll only in the animation of a new order, as `.numericText()` inside `.animation(value: order)`.
    val order = chips.map { it.provider }
    val lastOrder = remember { arrayOf(order) }
    val rolls = motion != null && order != lastOrder[0]
    SideEffect { lastOrder[0] = order }
    fun LazyItemScope.placement(): Modifier = if (motion == null) {
        Modifier.animateItem(fadeInSpec = null, placementSpec = null, fadeOutSpec = null)
    } else {
        Modifier.animateItem(fadeInSpec = motion.animation(), placementSpec = motion.animation(), fadeOutSpec = motion.animation())
    }
    LazyRow(
        Modifier.layout { measurable, constraints ->
            // padding(.horizontal, -16) and padding(.vertical, -2).
            val side = 16.dp.roundToPx()
            val top = 2.dp.roundToPx()
            val placeable = measurable.measure(constraints.offset(horizontal = 2 * side))
            layout(placeable.width - 2 * side, placeable.height - 2 * top) { placeable.place(-side, -top) }
        },
        contentPadding = PaddingValues(horizontal = 16.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
    ) {
        item(key = "all") {
            QuickProviderFilterChip(
                title = localized("All"),
                accessibilityTitle = localized("All providers"),
                count = controller.allProviderCount,
                color = null,
                isSelected = controller.allProvidersSelected,
                accessibilityIsShown = controller.allProvidersSelected,
                onClick = controller::showAllProviders,
                countRolls = rolls,
                kinds = kinds,
            )
        }
        items(chips, key = { it.provider.id }) { entry ->
            val placement = placement()
            val away = entry.away
            if (away != null) {
                UnsupportedProviderChip(
                    title = entry.provider.displayName,
                    accessibilityLabel = away.label,
                    onClick = { explainAway(away) },
                    modifier = placement,
                    emoji = away.emoji,
                )
            } else if (entry.isUnsupported) {
                UnsupportedProviderChip(
                    title = entry.provider.displayName,
                    accessibilityLabel = entry.unsupportedLabel,
                    onClick = { explain(entry.provider) },
                    modifier = placement,
                )
            } else {
                QuickProviderFilterChip(
                    title = entry.provider.displayName,
                    accessibilityTitle = if (entry.isDown) entry.downLabel else entry.provider.displayName,
                    count = entry.count,
                    color = colors.providerAccent(entry.provider),
                    isSelected = entry.isSelected,
                    isDown = entry.isDown,
                    faded = entry.faded,
                    accessibilityIsShown = entry.isEnabled,
                    hint = quickProviderHint(controller, entry.provider),
                    onClick = { controller.toggleQuickProvider(entry.provider) },
                    countRolls = rolls,
                    kinds = kinds,
                    modifier = placement,
                )
            }
        }
        // Keys of their own: a brand's id can be a provider's, as "lime" where ScootRadar shows Lime elsewhere.
        items(notYet, key = { "notYet:${it.id}" }) { brand ->
            UnsupportedProviderChip(
                title = brand.name,
                accessibilityLabel = brand.label,
                onClick = { explainNotYet(brand) },
                modifier = placement(),
            )
        }
    }
}

/** What a chip does when tapped, said after its name: of the kinds shown, with Both on where either kind is. */
internal fun quickProviderHint(controller: ScooterMapController, provider: ScooterProvider): String {
    val enabled = controller.shownProviders
    return when {
        controller.allProvidersSelected -> localized("show only this provider")
        enabled == setOf(provider) -> localized("show all providers")
        provider in enabled -> localized("hide this provider")
        else -> localized("add this provider")
    }
}

/**
 * A tap on a provider ScootRadar no longer shows here: the chips' tick, then why, in a dialog. Nothing is chosen, so
 * the tick that follows the shown providers doesn't come.
 */
@Composable
internal fun rememberUnsupportedExplainer(controller: ScooterMapController): (ScooterProvider) -> Unit {
    val haptics = LocalHapticFeedback.current
    return remember(controller, haptics) {
        { provider ->
            haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
            controller.explainUnsupported(provider)
        }
    }
}

/**
 * A tap on a brand ScootRadar doesn't show here yet: the chips' tick, then where its scooters are, in a dialog, as for a
 * provider no longer shown here.
 */
@Composable
internal fun rememberNotYetExplainer(controller: ScooterMapController): (ScooterNotYetBrand) -> Unit {
    val haptics = LocalHapticFeedback.current
    return remember(controller, haptics) {
        { brand ->
            haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
            controller.explainNotYet(brand)
        }
    }
}

/**
 * A tap on a provider gone from here or on a seasonal break: the chips' tick, then when it left or when its scooters
 * are back, in a dialog, as for a provider no longer shown here.
 */
@Composable
internal fun rememberAwayExplainer(controller: ScooterMapController): (ScooterProviderAway) -> Unit {
    val haptics = LocalHapticFeedback.current
    return remember(controller, haptics) {
        { away ->
            haptics.performHapticFeedback(HapticFeedbackType.SegmentTick)
            controller.explainAway(away)
        }
    }
}

/**
 * The chip of a provider ScootRadar no longer shows here, after the others, or of a brand it doesn't show here yet,
 * after those: its dot and name grey, an info symbol in place of its count, in a quiet fill with a plain line around
 * it where a provider not sharing data has a dashed one. Never chosen and not a filter: a tap says why it isn't shown.
 * So is that of a provider gone from here or on a break, before those, with its [emoji], a waving hand or a snowman,
 * in place of the symbol.
 */
@Composable
internal fun UnsupportedProviderChip(
    title: String,
    accessibilityLabel: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    emoji: String? = null,
) {
    val colors = scootColors
    val shape = SquircleShape(14.dp)
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val hovered by interaction.collectIsHoveredAsState()
    Row(
        modifier
            .graphicsLayer { alpha = if (pressed) 0.4f else if (hovered) hoveredAlpha(0.4f) else 1f }
            .clickable(interaction, FocusRing(shape), role = Role.Button, onClick = onClick)
            .clearAndSetSemantics {
                contentDescription = accessibilityLabel
                role = Role.Button
                onClick { onClick(); true }
            }
            .padding(vertical = 2.dp)
            .clip(shape)
            .background(colors.dockQuietFill)
            .hairline(shape, colors.dockHairline)
            .heightIn(min = 40.dp)
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        androidx.compose.foundation.layout.Box(Modifier.size(8.dp).clip(CircleShape).background(colors.dockQuiet))
        Text(title, style = designFont(13f, FontWeight.SemiBold), color = colors.dockQuiet, maxLines = 1)
        if (emoji != null) {
            Text(emoji, style = designFont(12f, FontWeight.Normal), maxLines = 1)
        } else {
            SymbolIcon(Symbols.info, textSymbolSize(12f), colors.dockQuiet)
        }
    }
}

/**
 * A provider's chip, or "All": its dot, its name and its count. A chosen chip is filled with the text colour and
 * written in the ground's; a provider not sharing data is dashed, with a warning in place of its count. With none
 * counted but some drawn faded where they were last seen, the count is of those, greyed, after a spinner while new
 * positions are on their way. It dims under the finger, and a little under a mouse's pointer.
 */
@Composable
internal fun QuickProviderFilterChip(
    title: String,
    accessibilityTitle: String,
    count: Int,
    /** The provider's colour; none for "All". */
    color: Color?,
    isSelected: Boolean,
    accessibilityIsShown: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    isDown: Boolean = false,
    /** Its scooters drawn faded in view where they were last seen. */
    faded: ScooterFadedCount? = null,
    hint: String? = null,
    /** A new count rolls to its place rather than taking the old one's. */
    countRolls: Boolean = false,
    /** The kinds of vehicle counted, which TalkBack names: scooters, bikes, or vehicles for both. */
    kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
) {
    val colors = scootColors
    val shape = SquircleShape(14.dp)
    val foreground = when {
        isDown -> colors.dockQuiet
        isSelected -> colors.dockGround
        else -> colors.dockText
    }
    val background = when {
        isDown -> Color.Transparent
        isSelected -> colors.dockText
        else -> colors.dockRaised
    }
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val hovered by interaction.collectIsHoveredAsState()
    val label = chipAccessibilityLabel(accessibilityTitle, count, isDown, faded, kinds)
    val shown = if (accessibilityIsShown) localized("Shown") else localized("Hidden")
    Row(
        modifier
            .graphicsLayer { alpha = if (pressed) 0.4f else if (hovered) hoveredAlpha(0.4f) else 1f }
            .clickable(interaction, FocusRing(shape), role = Role.Button, onClick = onClick)
            .clearAndSetSemantics {
                contentDescription = label
                stateDescription = shown
                role = Role.Button
                onClick(label = hint) { onClick(); true }
            }
            .padding(vertical = 2.dp)
            .clip(shape)
            .background(background)
            .then(
                when {
                    isDown -> Modifier.drawBehind {
                        val outline = shape.createOutline(size, layoutDirection, this)
                        val width = 1.dp.toPx()
                        drawOutline(
                            outline,
                            colors.dockQuiet.copy(alpha = 0.7f),
                            style = Stroke(width, pathEffect = PathEffect.dashPathEffect(floatArrayOf(4.dp.toPx(), 3.dp.toPx()))),
                        )
                    }
                    !isSelected -> Modifier.hairline(shape, colors.dockHairline)
                    else -> Modifier
                },
            )
            .heightIn(min = 40.dp)
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(7.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (color != null) {
            // The dot is the colour of the chosen chip under it, as Check's by day and by night: a ring keeps it.
            val isLost = isSelected && !isDown && ScooterMapLook.isLost(color.argb, on = background.argb)
            androidx.compose.foundation.layout.Box(
                Modifier
                    .size(8.dp)
                    .then(if (isLost) Modifier.drawBehind { ring(foreground.copy(alpha = 0.55f)) } else Modifier)
                    .clip(CircleShape)
                    .background(if (isDown) colors.dockQuiet else color),
            )
        }
        Text(title, style = designFont(13f, FontWeight.SemiBold), color = foreground, maxLines = 1)
        if (isDown) {
            SymbolIcon(Symbols.warning, textSymbolSize(12f), colors.warning)
        } else {
            val countColor = if (isSelected) foreground.copy(alpha = 0.6f) else colors.dockQuiet
            FadedCount(count, faded, countColor) { shown, color ->
                RollingCount(
                    shown,
                    rolls = countRolls,
                    style = designFont(11.5f, FontWeight.Bold, tabular = true),
                    color = color,
                )
            }
        }
    }
}

/** A ring of 1.5 points around a dot. */
private fun DrawScope.ring(color: Color) {
    val width = 1.5.dp.toPx()
    drawCircle(color, radius = (size.minDimension + width) / 2, style = Stroke(width))
}

private val Color.argb: Long get() = toArgb().toLong() and 0xFFFFFFFF

/**
 * A provider's count, or with none counted but some faded where they were last seen, how many of those, greyed
 * (60%), after a 9-point spinner while new positions of the provider's are on their way.
 */
@Composable
internal fun FadedCount(count: Int, faded: ScooterFadedCount?, color: Color, number: @Composable (Int, Color) -> Unit) {
    val inPlace = if (count == 0) faded else null
    val shownColor = if (inPlace != null) color.copy(alpha = color.alpha * FADED_COUNT_ALPHA) else color
    if (faded?.updating != true) {
        number(inPlace?.count ?: count, shownColor)
        return
    }
    Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
        Spinner(SpinnerSize.Count, color = shownColor)
        number(inPlace?.count ?: count, shownColor)
    }
}

/** How much of its colour the number of faded ones keeps, as the web's chip-count-faded. */
internal const val FADED_COUNT_ALPHA = 0.6f

/**
 * "Lime, 12 scooters", bikes or vehicles as [kinds] names them, or what is said of a provider that isn't sharing data;
 * then of its faded ones, how many, since when, and whether they are being updated: "Lime, 0 scooters, 44 faded, last
 * seen at 14:02, updating."
 */
internal fun chipAccessibilityLabel(
    title: String,
    count: Int,
    isDown: Boolean,
    faded: ScooterFadedCount? = null,
    kinds: ScooterVehicleKinds = ScooterVehicleKinds.Scooters,
): String {
    val label = if (isDown) title else kinds.namedCount(title, count)
    if (faded == null || isDown) return label
    return "$label, ${faded.accessibilityLabel()}"
}

/**
 * A count as `.contentTransition(.numericText())` draws it: when [rolls], the new number comes up from below as
 * the old goes up and out when it grows, and the other way when it shrinks; otherwise it takes the old one's
 * place, under Reduce Motion in the frame it changes (UI-184). The whole number rolls, where the iPhone rolls only
 * the digits that change.
 */
@Composable
internal fun RollingCount(count: Int, rolls: Boolean, style: TextStyle, color: Color) {
    val spring = IosMotion.snappy(duration = 0.25)
    ChangingContent(
        targetState = count,
        // Not `!rolls`: the dock's [rolls] is true only in the composition of a new order, and a change of atOnce
        // would draw the count afresh at the new number instead of rolling it.
        atOnce = LocalReduceMotion.current,
        transitionSpec = {
            if (!rolls) {
                EnterTransition.None togetherWith ExitTransition.None using SizeTransform { _, _ -> snap() }
            } else {
                val direction = if (targetState > initialState) 1 else -1
                (slideInVertically(spring.animation()) { it * direction } + fadeIn(spring.animation())) togetherWith
                    (slideOutVertically(spring.animation()) { -it * direction } + fadeOut(spring.animation())) using
                    SizeTransform(clip = true) { _, _ -> spring.animation() }
            }
        },
        label = "count",
    ) { shown ->
        Text(ScooterNumberFormat.integer(shown.toLong(), ScooterLanguage.current.locale), style = style, color = color, maxLines = 1)
    }
}
