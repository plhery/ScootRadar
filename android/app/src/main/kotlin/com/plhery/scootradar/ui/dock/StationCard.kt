package com.plhery.scootradar.ui.dock

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.plhery.scootradar.core.api.ScooterAnalytics
import com.plhery.scootradar.core.map.ScooterMapController
import com.plhery.scootradar.core.map.cardStatus
import com.plhery.scootradar.core.map.directionsControl
import com.plhery.scootradar.core.map.stationSubtitle
import com.plhery.scootradar.core.map.walkNote
import com.plhery.scootradar.core.model.ScooterBikeStation
import com.plhery.scootradar.core.model.ScooterDirectionsControl
import com.plhery.scootradar.core.model.ScooterWalkTarget
import com.plhery.scootradar.core.model.localized
import com.plhery.scootradar.core.model.stringFormat
import com.plhery.scootradar.ui.LocalAnalytics
import com.plhery.scootradar.ui.rememberControllerChanges
import com.plhery.scootradar.ui.theme.SquircleShape
import com.plhery.scootradar.ui.theme.Symbols
import com.plhery.scootradar.ui.theme.TextSize
import com.plhery.scootradar.ui.theme.designFont
import com.plhery.scootradar.ui.theme.scootColors
import com.plhery.scootradar.ui.theme.weight
import kotlinx.coroutines.launch

// The website's StationCard (src/components/StationCard.tsx): the card of a chosen bike station (docs/bikes-beta.md,
// "Stations").

/**
 * A bike station's card: the status of the data while it is failing; its app's tile, "Beryl station" or "Lime parking
 * spot", and its name with the walk to it; the bikes to rent there, how many of them are electric and the places to
 * return one, or that it is closed; what became of the walk; and Open in and Directions.
 */
@Composable
internal fun StationCard(controller: ScooterMapController, station: ScooterBikeStation) {
    val changes = rememberControllerChanges(controller)
    val status = remember(changes) { controller.cardStatus }
    val subtitle = remember(changes, station) { controller.stationSubtitle(station) }
    val target = remember(station) { ScooterWalkTarget.Station(station) }
    // Read here, so that the action row is drawn again as the walk changes.
    val directions = controller.directionsControl(target)
    val colors = scootColors

    Column(Modifier.fillMaxWidth()) {
        if (status != null) CardStatusLine(controller, status, Modifier.padding(bottom = 10.dp))

        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Row(
                Modifier.weight(1f).semantics(mergeDescendants = true) {},
                horizontalArrangement = Arrangement.spacedBy(11.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ProviderTile(station.providerInfo, Modifier.clearAndSetSemantics {})
                TitleBlock(station.title, Modifier.weight(1f, fill = false)) {
                    if (subtitle.isNotEmpty()) {
                        Text(subtitle, style = designFont(12.5f, tabular = true), color = colors.dockQuiet)
                    }
                }
            }
            // Spacer(minLength: 4), with the stack's 11 on each side of it, as the scooter card's.
            Spacer(Modifier.width(26.dp))
            DockCloseButton(localized("Close station details (bike station)"), onClick = { controller.selectStation(null) })
        }

        val figures = station.figures
        if (station.isClosed) {
            StationClosedNotice(Modifier.padding(top = 14.dp))
        } else if (figures.isNotEmpty()) {
            val cells = @Composable {
                for (figure in figures) CardFigureCell(figure, Modifier.semantics(mergeDescendants = true) {})
            }
            if (TextSize.isAccessibility) {
                Column(Modifier.padding(top = 14.dp), verticalArrangement = Arrangement.spacedBy(CardFigures.spacing)) { cells() }
            } else {
                CardFigureRow(Modifier.padding(top = 14.dp), cells)
            }
        }

        WalkNote(controller.walkNote(target), Modifier.padding(top = 12.dp))

        // "Open in …" is the wider of the two, and Directions the prominent one where there is nothing to open or the
        // station is closed.
        val opens = station.opens
        val walks = directions != ScooterDirectionsControl.None
        if (opens || walks) {
            DockActionRow(Modifier.padding(top = 12.dp), weights = if (opens && walks) listOf(1.5f, 1f) else emptyList()) {
                if (opens) StationOpenInButton(station)
                if (walks) DirectionsButton(controller, target, directions, prominent = !opens)
            }
        }
    }
}

/** "Closed: no bike can be taken or returned here now.", in the warning of a bay where parking is a must. */
@Composable
private fun StationClosedNotice(modifier: Modifier = Modifier) {
    val colors = scootColors
    val shape = SquircleShape(14.dp)
    Row(
        modifier
            .fillMaxWidth()
            .clip(shape)
            .background(colors.warning.copy(alpha = 0.14f))
            .padding(horizontal = 12.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        SymbolIcon(Symbols.info, textSymbolSize(13f), colors.warning, Modifier.alignBy(SymbolBaseline))
        Text(
            localized("Bike station closed notice"),
            style = designFont(13f, FontWeight.SemiBold),
            color = colors.warning,
            modifier = Modifier.alignByBaseline().weight(1f),
        )
    }
}

/**
 * Open in the station's app: the station's own link for Android where the feed gives one, else its web one, else the
 * operator's app, as a scooter's card falls back to it, or its site where it has no app, which the button says. A tap that opened nothing is felt to fail.
 */
@Composable
private fun StationOpenInButton(station: ScooterBikeStation) {
    val context = LocalContext.current
    val analytics = LocalAnalytics.current
    val haptics = LocalHapticFeedback.current
    val scope = rememberCoroutineScope()
    DockActionButton(
        prominent = true,
        onClick = {
            analytics?.track(
                "rental_open",
                provider = station.provider,
                result = if (station.rentalURLs.isNotEmpty()) null else if (station.operatorSite == null) "app" else "site",
                target = "station",
                kind = ScooterAnalytics.providerKind(station.provider),
                cargo = station.cargo > 0,
            )
            scope.launch {
                val opened = station.openRental(
                    openRentalLink = { context.openRentalLink(it) },
                    openLink = { url, appOnly -> context.openLink(url, appOnly) },
                )
                if (opened == null) haptics.performHapticFeedback(HapticFeedbackType.Reject)
            }
        },
    ) {
        DockActionLabel(
            stringFormat(localized(if (station.operatorSite == null) "Open in %@" else "Open %@’s website"), station.providerName),
            Symbols.bicycleBold,
        )
    }
}
